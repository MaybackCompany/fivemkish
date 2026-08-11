import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { db } from "@/lib/db";
import { classroomStorageConfigured, deleteClassroomObject, headClassroomObject } from "@/lib/r2";
import {
  CLASSROOM_MEDIA_MIMES,
  isValidMediaKey,
  maxBytesForKind,
} from "@/lib/classroom-forge/media-storage";

// POST /api/classroom/media/confirm — admin-only. Called after a direct-to-R2
// PUT (see /presign) to HEAD-verify the object landed with the expected
// content-type, then record the MediaAsset row.
const bodySchema = z.object({
  key: z.string().min(1).max(512),
  kind: z.enum(["video", "pdf", "image"]),
  mimeType: z.string().min(1).max(128),
  sizeBytes: z.number().int().positive(),
  originalName: z.string().max(255).optional(),
  sha256: z.string().max(128).optional(),
  ownerLessonId: z.string().min(1).max(191).optional(),
});

export async function POST(req: NextRequest) {
  const session = await requireClassroomAdmin();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkRateLimit(`classroom-media:confirm:${session.user.id}`, 60, 10 * 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later.", retryAfter: rate.retryAfter },
      { status: 429 },
    );
  }

  if (!classroomStorageConfigured()) {
    return NextResponse.json({ error: "Media storage is not configured." }, { status: 503 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const { key, kind, mimeType, originalName, sha256, ownerLessonId } = parsed.data;

  if (ownerLessonId) {
    const lesson = await db.lesson.findUnique({ where: { id: ownerLessonId }, select: { id: true } });
    if (!lesson) return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  // MIME/kind must be a known pair, and the key must EXACTLY match the
  // `classroom/<kind>/<uuid>.<ext>` shape we mint — never register an arbitrary
  // bucket path (a prefix match is not enough) as a classroom asset.
  const spec = CLASSROOM_MEDIA_MIMES[mimeType];
  if (!spec || spec.kind !== kind) {
    return NextResponse.json(
      { error: `Unsupported media type ${mimeType} for kind ${kind}.` },
      { status: 400 },
    );
  }
  if (!isValidMediaKey(key, kind)) {
    return NextResponse.json({ error: "Invalid object key." }, { status: 400 });
  }

  // A fileKey may be registered exactly once. Reject a duplicate confirm rather
  // than trusting a re-submitted key (prevents re-pointing/overwriting an asset
  // row via a replayed request).
  const existing = await db.mediaAsset.findUnique({ where: { fileKey: key } });
  if (existing) {
    return NextResponse.json({ error: "Asset already registered." }, { status: 409 });
  }

  // HEAD-verify against the PRIVATE bucket: the object must exist and carry a
  // content-type that is PRESENT and EXACTLY the expected MIME (an absent or
  // mismatched type is rejected, not silently recorded).
  const head = await headClassroomObject(key);
  if (!head) {
    return NextResponse.json({ error: "Uploaded object not found in storage." }, { status: 409 });
  }
  if (!head.contentType || head.contentType.toLowerCase() !== mimeType.toLowerCase()) {
    return NextResponse.json({ error: "Stored content-type does not match." }, { status: 409 });
  }

  // Enforce the size cap against the AUTHORITATIVE storage-reported length. An
  // absent or over-cap length fails closed (the client `sizeBytes` is advisory).
  if (typeof head.contentLength !== "number" || head.contentLength > maxBytesForKind(kind)) {
    return NextResponse.json({ error: "File too large." }, { status: 400 });
  }
  const storedSize = head.contentLength;

  let asset;
  try {
    asset = await db.mediaAsset.create({
      data: {
        kind,
        fileKey: key,
        // Private media: no public URL is ever persisted; served only via the
        // access-gated media route + presigned GET.
        publicUrl: "",
        isPublic: false,
        mimeType,
        sizeBytes: storedSize,
        sha256: sha256 ?? null,
        originalName: originalName ?? null,
        uploadedById: session.user.id,
        ownerLessonId: ownerLessonId ?? null,
      },
    });
  } catch {
    await deleteClassroomObject(key).catch(() => undefined);
    return NextResponse.json({ error: "Upload registration failed." }, { status: 500 });
  }

  return NextResponse.json({ asset }, { status: 201 });
}

