import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/permissions";
import { canAccessCourse } from "@/lib/access-control";
import { checkRateLimit } from "@/lib/rate-limit";
import { db } from "@/lib/db";
import { classroomStorageConfigured, getClassroomObject, presignClassroomGet } from "@/lib/r2";
import { isClassroomAdmin } from "@/lib/classroom-forge/admin";

type RouteContext = { params: Promise<{ assetId: string }> };

// GET /api/classroom/media/[assetId] — serve a PRIVATE classroom media asset.
//
// Fail closed at every step:
//   1. Private storage must be configured (503 otherwise).
//   2. Login required (401).
//   3. Rate-limited per user id to throttle id-enumeration.
//   4. Asset must exist (404).
//   5. Resolve EVERY lesson that references the asset by EXACT match only
//      (videoAssetId === id OR pdfUrl === the canonical media-route ref) and
//      require canAccessCourse for ALL of them — most-restrictive wins.
//   6. Zero referencing lessons + not isPublic → 404 (DENY). Only an explicit
//      isPublic asset serves without a course gate.
//   7. Videos redirect to a short-lived private URL for efficient seeking;
//      PDFs and attachments stream through this same-origin authenticated route.
function contentDisposition(kind: string, originalName: string | null): string {
  const safeName = (originalName || "classroom-file").replace(/[\r\n"\\]/g, "_");
  const encoded = encodeURIComponent(originalName || "classroom-file");
  const mode = kind === "pdf" || kind === "image" ? "inline" : "attachment";
  return `${mode}; filename="${safeName}"; filename*=UTF-8''${encoded}`;
}

export async function GET(req: NextRequest, { params }: RouteContext) {
  if (!classroomStorageConfigured()) {
    return NextResponse.json({ error: "Media storage is not configured." }, { status: 503 });
  }

  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Generous per-user throttle so a compromised/curious session cannot walk the
  // id space to probe which assets exist.
  const rate = checkRateLimit(`classroom-media:serve:${session.user.id}`, 120, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later.", retryAfter: rate.retryAfter },
      { status: 429 },
    );
  }

  const { assetId } = await params;
  const asset = await db.mediaAsset.findUnique({ where: { id: assetId } });
  if (!asset) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const canAuthor = await isClassroomAdmin(session);

  // The ONLY canonical way a lesson references this private asset: the media
  // route path. EXACT equality only — a `contains`/substring match let an
  // unrelated lesson (or a crafted pdfUrl) open the gate.
  const canonicalRef = `/api/classroom/media/${asset.id}`;
  const candidates = await db.lesson.findMany({
    where: {
      OR: [
        { videoAssetId: asset.id },
        { pdfUrl: canonicalRef },
        { thumbnail: canonicalRef },
        { attachmentsJson: { contains: canonicalRef } },
      ],
    },
    select: {
      published: true,
      videoAssetId: true,
      pdfUrl: true,
      thumbnail: true,
      attachmentsJson: true,
      module: {
        select: {
          course: { select: { id: true, permissionLevel: true, published: true } },
        },
      },
    },
  });

  const lessons = candidates.filter((lesson) => {
    if (
      lesson.videoAssetId === asset.id ||
      lesson.pdfUrl === canonicalRef ||
      lesson.thumbnail === canonicalRef
    ) return true;
    try {
      const attachments: unknown = JSON.parse(lesson.attachmentsJson || "[]");
      return Array.isArray(attachments) && attachments.some((item) => {
        if (!item || typeof item !== "object") return false;
        return (item as { url?: unknown }).url === canonicalRef;
      });
    } catch {
      return false;
    }
  });

  if (lessons.length === 0) {
    // No course references it. Serve ONLY if the asset is explicitly public;
    // otherwise DENY (404 — do not reveal existence, do not serve).
    if (!asset.isPublic && !(canAuthor && asset.uploadedById === session.user.id)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  } else if (!canAuthor) {
    // Must pass the canonical course gate for EVERY referencing course.
    for (const lesson of lessons) {
      if (!lesson.published) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const allowed = await canAccessCourse(session, lesson.module.course);
      if (!allowed) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }
  }

  // Large videos stay on R2 so seeking does not proxy hundreds of MB through
  // the app. PDFs and small attachments are streamed from this authenticated,
  // same-origin route so iframe/new-tab viewers never receive a reusable R2 URL.
  if (asset.kind === "video") {
    const url = await presignClassroomGet(asset.fileKey, 21_600);
    return NextResponse.redirect(url, 302);
  }

  const requestedRange = req.headers.get("range");
  const range = requestedRange && /^bytes=\d*-\d*$/.test(requestedRange) ? requestedRange : undefined;
  try {
    const object = await getClassroomObject(asset.fileKey, range);
    if (!object.Body) {
      return NextResponse.json({ error: "Media unavailable" }, { status: 502 });
    }
    const headers = new Headers({
      "Accept-Ranges": object.AcceptRanges || "bytes",
      "Cache-Control": "private, no-store",
      "Content-Disposition": contentDisposition(asset.kind, asset.originalName),
      "Content-Type": object.ContentType || asset.mimeType || "application/octet-stream",
      "Content-Security-Policy": "frame-ancestors 'self'",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
    });
    if (object.ContentLength !== undefined) headers.set("Content-Length", String(object.ContentLength));
    if (object.ContentRange) headers.set("Content-Range", object.ContentRange);
    if (object.ETag) headers.set("ETag", object.ETag);

    return new NextResponse(object.Body.transformToWebStream() as ReadableStream, {
      status: object.ContentRange ? 206 : 200,
      headers,
    });
  } catch {
    return NextResponse.json({ error: "Media unavailable" }, { status: 502 });
  }
}

