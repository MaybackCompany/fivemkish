import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireClassroomAdmin } from "@/lib/classroom-forge/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { classroomStorageConfigured, presignClassroomUpload } from "@/lib/r2";
import {
  CLASSROOM_MEDIA_MIMES,
  BLOCKED_EXTENSIONS,
  buildMediaKey,
  maxBytesForKind,
} from "@/lib/classroom-forge/media-storage";

// POST /api/classroom/media/presign — admin-only. Mints a presigned direct-to-R2
// PUT URL for large media (video especially). The browser PUTs the bytes; the
// app never buffers them. Follow with POST /confirm to record the MediaAsset.
const bodySchema = z.object({
  kind: z.enum(["video", "pdf", "image"]),
  mimeType: z.string().min(1).max(128),
  sizeBytes: z.number().int().positive(),
  originalName: z.string().max(255).optional(),
});

export async function POST(req: NextRequest) {
  const session = await requireClassroomAdmin();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkRateLimit(`classroom-media:presign:${session.user.id}`, 60, 10 * 60_000);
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
  const { kind, mimeType, sizeBytes, originalName } = parsed.data;

  const spec = CLASSROOM_MEDIA_MIMES[mimeType];
  if (!spec || spec.kind !== kind) {
    return NextResponse.json(
      { error: `Unsupported media type ${mimeType} for kind ${kind}.` },
      { status: 400 },
    );
  }

  // Defense-in-depth: reject a dangerous extension on the declared filename even
  // though the stored key's extension is derived from the allowlisted MIME.
  const declaredExt = originalName?.split(".").pop()?.toLowerCase() ?? "";
  if (declaredExt && BLOCKED_EXTENSIONS.has(declaredExt)) {
    return NextResponse.json({ error: "File type not allowed." }, { status: 400 });
  }

  if (sizeBytes > maxBytesForKind(kind)) {
    return NextResponse.json({ error: "File too large." }, { status: 400 });
  }

  // Private bucket, ContentType pinned to the allowlisted MIME (the browser PUT
  // must send the same header or R2 rejects the signature). No public URL is
  // returned — private media is only ever served via the access-gated route.
  const key = buildMediaKey(kind, spec.ext[0]);
  const uploadUrl = await presignClassroomUpload(key, mimeType);

  return NextResponse.json({ uploadUrl, key });
}

