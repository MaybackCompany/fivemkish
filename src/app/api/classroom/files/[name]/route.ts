import { NextResponse, type NextRequest } from "next/server";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

import { getSession } from "@/lib/permissions";
import { canAccessCourse } from "@/lib/access-control";
import { checkRateLimit } from "@/lib/rate-limit";
import { db } from "@/lib/db";
import { isClassroomAdmin } from "@/lib/classroom-forge/admin";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ name: string }> };

// GET /api/classroom/files/[name] — serve a PRIVATE classroom attachment
// (legacy filesystem files migrated out of public/uploads/classroom, which was
// world-readable and leaked paid PDFs/scripts). Mirrors the fail-closed gate of
// /api/classroom/media/[assetId], but for a filesystem-backed file referenced
// from a lesson's attachmentsJson:
//   1. Login required (the proxy also 401s anon on this non-public /api path).
//   2. Rate-limited per user id to throttle name enumeration.
//   3. Filename sanitized to a single path segment inside the storage dir.
//   4. Resolve EVERY lesson referencing the canonical route URL (EXACT url
//      match in attachmentsJson) and require canAccessCourse for ALL of them —
//      most-restrictive wins; an unpublished referencing course denies.
//   5. Zero referencing lessons + not an author → 404 (deny, don't reveal).

// Files live OUTSIDE public/ so Next's static handler never serves them raw.
const STORAGE_DIR = path.join(process.cwd(), "storage", "classroom-files");

const CONTENT_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".lua": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".zip": "application/zip",
};

function contentDisposition(name: string, contentType: string): string {
  const safeName = name.replace(/[\r\n"\\]/g, "_");
  const encoded = encodeURIComponent(name);
  const mode = contentType === "application/pdf" ? "inline" : "attachment";
  return `${mode}; filename="${safeName}"; filename*=UTF-8''${encoded}`;
}

export async function GET(_req: NextRequest, { params }: RouteContext) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkRateLimit(`classroom-files:serve:${session.user.id}`, 120, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later.", retryAfter: rate.retryAfter },
      { status: 429 },
    );
  }

  const { name: rawName } = await params;
  const name = decodeURIComponent(rawName);
  // Single path segment only — reject traversal and nested paths.
  if (!name || name !== path.basename(name) || name.includes("..") || name.includes("/") || name.includes("\\")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const filePath = path.join(STORAGE_DIR, name);
  // Defense in depth: the resolved path must stay inside STORAGE_DIR.
  if (!filePath.startsWith(STORAGE_DIR + path.sep)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const canAuthor = await isClassroomAdmin(session);

  // Only canonical reference: the exact route URL inside a lesson's attachments.
  const canonicalRef = `/api/classroom/files/${name}`;
  const candidates = await db.lesson.findMany({
    where: { attachmentsJson: { contains: canonicalRef } },
    select: {
      published: true,
      attachmentsJson: true,
      module: {
        select: { course: { select: { id: true, permissionLevel: true, published: true } } },
      },
    },
  });

  const lessons = candidates.filter((lesson) => {
    try {
      const attachments: unknown = JSON.parse(lesson.attachmentsJson || "[]");
      return (
        Array.isArray(attachments) &&
        attachments.some((item) =>
          Boolean(item && typeof item === "object" && (item as { url?: unknown }).url === canonicalRef),
        )
      );
    } catch {
      return false;
    }
  });

  if (lessons.length === 0) {
    // Nothing references it — serve only for an author; otherwise deny.
    if (!canAuthor) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
  } else if (!canAuthor) {
    for (const lesson of lessons) {
      if (!lesson.published) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      if (!(await canAccessCourse(session, lesson.module.course))) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }
  }

  let body: Buffer;
  try {
    const info = await stat(filePath);
    if (!info.isFile()) throw new Error("not a file");
    body = await readFile(filePath);
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const ext = path.extname(name).toLowerCase();
  const contentType = CONTENT_TYPES[ext] ?? "application/octet-stream";

  return new NextResponse(new Uint8Array(body), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(body.byteLength),
      "Content-Disposition": contentDisposition(name, contentType),
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "frame-ancestors 'self'",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "SAMEORIGIN",
    },
  });
}

