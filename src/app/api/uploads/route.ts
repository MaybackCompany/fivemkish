import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { presignUpload, r2Configured } from "@/lib/r2";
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
  const size = Number(body?.size ?? 0);
  const rand = randomBytes(8).toString("hex");

  if (kind === "avatar") {
    const ext = IMAGE_TYPES[contentType];
    if (!ext) return NextResponse.json({ error: "Avatar must be an image (jpg, png, webp, gif)." }, { status: 400 });
    if (!size || size > MAX_AVATAR) return NextResponse.json({ error: "Avatar must be under 5MB." }, { status: 400 });
    const key = `avatars/${session.user.id}-${rand}.${ext}`;
    const signed = await presignUpload(key, contentType);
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
    // The key must be one we signed for THIS user.
    if (!key.startsWith(`avatars/${session.user.id}-`)) {
      return NextResponse.json({ error: "Invalid key." }, { status: 400 });
    }
    await db.user.update({ where: { id: session.user.id }, data: { avatar: publicUrl } });
    await logActivity({ userId: session.user.id, actorUserId: session.user.id, type: "profile_update", title: "Updated avatar" });
    return NextResponse.json({ ok: true, url: publicUrl });
  }

  return NextResponse.json({ error: "Unknown upload kind." }, { status: 400 });
}

