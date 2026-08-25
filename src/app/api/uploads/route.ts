import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import {
  deleteObject,
  getObjectPrefix,
  headObject,
  presignUpload,
  r2Configured,
} from "@/lib/r2";
import { logActivity } from "@/lib/activity-log";

export const dynamic = "force-dynamic";

// Customer uploads to R2 via presigned PUT, then confirm. One kind:
//   avatar -> avatars/{userId}-{rand}.{ext}; confirm sets user.avatar
// Ownership checked on both sign and confirm; the app never proxies bytes.

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
const MAX_AVATAR = 5 * 1024 * 1024; // 5MB
const AVATAR_KEY_RE = /^avatars\/([^/]+)-[a-f0-9]{16}\.(jpg|png|webp|gif)$/;
const TYPE_BY_EXTENSION: Record<string, string> = Object.fromEntries(
  Object.entries(IMAGE_TYPES).map(([type, extension]) => [extension, type]),
);

function matchesImageSignature(contentType: string, bytes: Uint8Array | null): boolean {
  if (!bytes) return false;
  const startsWith = (signature: readonly number[]) =>
    bytes.length >= signature.length &&
    signature.every((value, index) => bytes[index] === value);

  switch (contentType) {
    case "image/jpeg":
      return startsWith([0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/gif":
      return (
        startsWith([0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
        startsWith([0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
      );
    case "image/webp":
      return (
        startsWith([0x52, 0x49, 0x46, 0x46]) &&
        bytes.length >= 12 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
      );
    default:
      return false;
  }
}

// POST /api/uploads — get a presigned PUT URL.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!r2Configured()) {
    return NextResponse.json({ error: "File storage is not configured." }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const kind = String(body?.kind ?? "");
  const contentType = String(body?.contentType ?? "");
  const size = body?.size;
  const rand = randomBytes(8).toString("hex");

  if (kind === "avatar") {
    const ext = IMAGE_TYPES[contentType];
    if (!ext) return NextResponse.json({ error: "Avatar must be an image (jpg, png, webp, gif)." }, { status: 400 });
    if (typeof size !== "number" || !Number.isSafeInteger(size) || size <= 0 || size > MAX_AVATAR) {
      return NextResponse.json({ error: "Avatar must be under 5MB." }, { status: 400 });
    }
    const key = `avatars/${session.user.id}-${rand}.${ext}`;
    // ContentLength joins ContentType in the SigV4 signed headers, so the direct
    // PUT cannot quietly exceed the size the authenticated caller declared.
    const signed = await presignUpload(key, contentType, size);
    return NextResponse.json({ ...signed, key });
  }

  return NextResponse.json({ error: "Unknown upload kind." }, { status: 400 });
}

// PUT /api/uploads — confirm a finished upload (records it).
export async function PUT(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!r2Configured()) {
    return NextResponse.json({ error: "File storage is not configured." }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const kind = String(body?.kind ?? "");
  const key = String(body?.key ?? "");
  const publicUrl = `${(process.env.R2_PUBLIC_URL ?? "").replace(/\/$/, "")}/${key}`;

  if (kind === "avatar") {
    // The key must have the exact shape minted by POST for THIS user. A prefix
    // check alone accepted arbitrary extensions and nested suffixes.
    const keyMatch = AVATAR_KEY_RE.exec(key);
    if (!keyMatch || keyMatch[1] !== session.user.id) {
      return NextResponse.json({ error: "Invalid key." }, { status: 400 });
    }
    const expectedType = TYPE_BY_EXTENSION[keyMatch[2]];
    const stored = await headObject(key);
    const prefix = stored ? await getObjectPrefix(key) : null;
    if (
      !stored ||
      stored.contentType?.toLowerCase() !== expectedType ||
      typeof stored.contentLength !== "number" ||
      stored.contentLength <= 0 ||
      stored.contentLength > MAX_AVATAR ||
      !matchesImageSignature(expectedType, prefix)
    ) {
      // Best effort cleanup. Confirmation must still fail if R2 deletion has a
      // transient error, since publishing the object is the dangerous action.
      await deleteObject(key).catch((error) => {
        console.error("[uploads] failed to delete invalid avatar:", error);
      });
      return NextResponse.json({ error: "Uploaded avatar is invalid." }, { status: 400 });
    }
    await db.user.update({ where: { id: session.user.id }, data: { avatar: publicUrl } });
    await logActivity({ userId: session.user.id, actorUserId: session.user.id, type: "profile_update", title: "Updated avatar" });
    return NextResponse.json({ ok: true, url: publicUrl });
  }

  return NextResponse.json({ error: "Unknown upload kind." }, { status: 400 });
}
