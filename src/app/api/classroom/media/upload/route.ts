import { NextResponse, type NextRequest } from "next/server";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { db } from "@/lib/db";
import { classroomStorageConfigured, deleteClassroomObject, putClassroomObject } from "@/lib/r2";
import {
  CLASSROOM_MEDIA_MIMES,
  BLOCKED_EXTENSIONS,
  buildMediaKey,
  sniffMagicBytes,
  OTHER_MAX_BYTES,
  type ClassroomMediaKind,
} from "@/lib/classroom-forge/media-storage";
import { z } from "zod";

const ownerLessonIdSchema = z.string().min(1).max(191);

// POST /api/classroom/media/upload — admin-only, SMALL image/pdf only. Proxies
// the bytes so we can magic-byte + MIME validate server-side before storing.
// NEVER use this for video — large media goes through /presign (direct-to-R2).
export async function POST(req: NextRequest) {
  const session = await requireClassroomAdmin();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkRateLimit(`classroom-media:upload:${session.user.id}`, 30, 10 * 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later.", retryAfter: rate.retryAfter },
      { status: 429 },
    );
  }

  if (!classroomStorageConfigured()) {
    return NextResponse.json({ error: "Media storage is not configured." }, { status: 503 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const rawOwnerLessonId = formData.get("ownerLessonId");
  const ownerLessonId = typeof rawOwnerLessonId === "string" && rawOwnerLessonId
    ? ownerLessonIdSchema.safeParse(rawOwnerLessonId)
    : null;
  if (ownerLessonId && !ownerLessonId.success) {
    return NextResponse.json({ error: "Invalid lesson owner." }, { status: 400 });
  }
  if (ownerLessonId?.success) {
    const lesson = await db.lesson.findUnique({ where: { id: ownerLessonId.data }, select: { id: true } });
    if (!lesson) return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  const spec = CLASSROOM_MEDIA_MIMES[file.type];
  // This route is for small proxied files only — video must use /presign.
  if (!spec || spec.kind === "video") {
    return NextResponse.json(
      { error: `File type ${file.type} is not allowed here.` },
      { status: 400 },
    );
  }
  const kind: ClassroomMediaKind = spec.kind;

  const declaredExt = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (declaredExt && BLOCKED_EXTENSIONS.has(declaredExt)) {
    return NextResponse.json({ error: "File type not allowed." }, { status: 400 });
  }

  if (file.size > OTHER_MAX_BYTES) {
    return NextResponse.json({ error: "File too large. Max 50MB." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  // Magic-byte sniff: the declared MIME must match the real file signature.
  if (!sniffMagicBytes(buffer, file.type)) {
    return NextResponse.json(
      { error: "File contents do not match the declared type." },
      { status: 400 },
    );
  }

  const key = buildMediaKey(kind, spec.ext[0]);

  // Server-side PUT into the PRIVATE classroom bucket. Fail closed on any error.
  try {
    await putClassroomObject(key, buffer, file.type);
  } catch {
    return NextResponse.json({ error: "Upload to storage failed." }, { status: 502 });
  }

  let asset;
  try {
    asset = await db.mediaAsset.create({
      data: {
        kind,
        fileKey: key,
        // No direct R2 URL is persisted. Images are member-visible through the
        // authenticated route; other assets require a lesson/course reference.
        publicUrl: "",
        isPublic: kind === "image",
        mimeType: file.type,
        sizeBytes: file.size,
        originalName: file.name.slice(0, 255),
        uploadedById: session.user.id,
        ownerLessonId: ownerLessonId?.success ? ownerLessonId.data : null,
      },
    });
  } catch {
    await deleteClassroomObject(key).catch(() => undefined);
    return NextResponse.json({ error: "Upload registration failed." }, { status: 500 });
  }

  return NextResponse.json({ asset }, { status: 201 });
}

