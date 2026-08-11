// classroom-forge/media-storage.ts — server-side media helpers over `@/lib/r2`.
//
// Phase 4 media pipeline. Validates classroom uploads (MIME allowlist, blocked
// extensions, magic-byte sniffing) and builds R2 object keys. The private-bucket
// presigned GET (`presignClassroomGet`) is re-exported from `@/lib/r2` (that
// module owns the S3 client + private bucket); this file adds no second client.

import { randomUUID } from "crypto";
import { presignClassroomGet } from "@/lib/r2";

// Classroom media lives in the PRIVATE bucket; only the private presigned GET is
// re-exported here. The public-bucket `presignGet` must never serve classroom
// media, so it is intentionally NOT surfaced from this module.
export { presignClassroomGet };

/** Upload kinds that have a MIME mapping (a subset of the UI `MediaKind`). */
export type ClassroomMediaKind = "video" | "pdf" | "image" | "file";

/** One MIME entry: the extensions it may use plus the asset kind it maps to. */
export interface MediaMimeSpec {
  ext: readonly string[];
  kind: ClassroomMediaKind;
}

/**
 * Allowlist of MIME types accepted by the classroom media pipeline. Extends the
 * approach in `src/app/api/upload/route.ts` with the classroom video/pdf/image
 * set. Any MIME outside this map is rejected before an object key is minted.
 */
export const CLASSROOM_MEDIA_MIMES: Record<string, MediaMimeSpec> = {
  "video/mp4": { ext: ["mp4"], kind: "video" },
  "video/webm": { ext: ["webm"], kind: "video" },
  "application/pdf": { ext: ["pdf"], kind: "pdf" },
  "image/png": { ext: ["png"], kind: "image" },
  "image/jpeg": { ext: ["jpg", "jpeg"], kind: "image" },
  "image/webp": { ext: ["webp"], kind: "image" },
  "text/plain": { ext: ["txt", "md", "lua"], kind: "file" },
  "application/json": { ext: ["json"], kind: "file" },
};

/**
 * Extensions that must never be stored (defense-in-depth). Mirrors the set in
 * `src/app/api/upload/route.ts`. Kept here so the classroom media lib is
 * self-contained (routes should not import values from other route modules).
 */
export const BLOCKED_EXTENSIONS: ReadonlySet<string> = new Set([
  "exe", "bat", "cmd", "com", "msi", "scr", "pif", "vbs", "js", "wsh", "wsf",
  "ps1", "sh", "cgi", "pl", "jar", "app", "action", "command", "inf", "reg",
  // Script-capable file types (stored XSS prevention)
  "html", "htm", "svg", "xml", "xhtml", "xsl", "shtml", "mhtml",
]);

/** Size caps in bytes: video streams from R2, so it is allowed to be large. */
export const VIDEO_MAX_BYTES = 500 * 1024 * 1024; // 500MB
export const OTHER_MAX_BYTES = 50 * 1024 * 1024; // 50MB (image/pdf)

/** Max bytes allowed for a given kind. */
export function maxBytesForKind(kind: ClassroomMediaKind): number {
  return kind === "video" ? VIDEO_MAX_BYTES : OTHER_MAX_BYTES;
}

/**
 * Verify the leading bytes of `buf` match the file signature expected for the
 * declared `mime`. Prevents a benign MIME string from cloaking a different
 * (possibly executable) payload. Returns false on any mismatch or short buffer.
 *
 * Signatures:
 *   video/mp4        "ftyp" (66 74 79 70) at offset 4  (ISO-BMFF box type)
 *   video/webm       1A 45 DF A3 at offset 0           (EBML header)
 *   application/pdf  "%PDF" (25 50 44 46) at offset 0
 *   image/png        89 50 4E 47 at offset 0
 *   image/jpeg       FF D8 FF at offset 0
 *   image/webp       "RIFF" at 0 and "WEBP" at 8
 */
export function sniffMagicBytes(buf: Buffer, mime: string): boolean {
  switch (mime) {
    case "video/mp4":
      return buf.length >= 8 && buf.toString("latin1", 4, 8) === "ftyp";
    case "video/webm":
      return (
        buf.length >= 4 &&
        buf[0] === 0x1a &&
        buf[1] === 0x45 &&
        buf[2] === 0xdf &&
        buf[3] === 0xa3
      );
    case "application/pdf":
      return buf.length >= 4 && buf.toString("latin1", 0, 4) === "%PDF";
    case "image/png":
      return (
        buf.length >= 4 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
      );
    case "image/jpeg":
      return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case "image/webp":
      return (
        buf.length >= 12 &&
        buf.toString("latin1", 0, 4) === "RIFF" &&
        buf.toString("latin1", 8, 12) === "WEBP"
      );
    case "text/plain":
      return buf.length > 0 && !buf.includes(0) && !buf.toString("utf8").includes("\uFFFD");
    case "application/json":
      try {
        JSON.parse(buf.toString("utf8"));
        return true;
      } catch {
        return false;
      }
    default:
      return false;
  }
}

/**
 * Build an R2 object key: `classroom/<kind>/<uuid>.<ext>`. The extension is
 * sanitized to alphanumerics so a crafted value can never inject path segments.
 */
export function buildMediaKey(kind: ClassroomMediaKind, ext: string): string {
  const safeExt = ext.replace(/[^a-z0-9]/gi, "").slice(0, 10).toLowerCase() || "bin";
  return `classroom/${kind}/${randomUUID()}.${safeExt}`;
}

/**
 * Strict validator: `key` must be EXACTLY `classroom/<kind>/<uuid>.<ext>` (the
 * shape `buildMediaKey` mints) for the given kind — a v4-style UUID plus a short
 * alphanumeric extension, nothing else. A prefix/startsWith check is NOT enough:
 * confirm() trusts this to reject arbitrary bucket paths before recording an
 * asset. `kind` is a fixed union so interpolating it into the regex is safe.
 */
export function isValidMediaKey(key: string, kind: ClassroomMediaKind): boolean {
  const pattern = new RegExp(
    `^classroom/${kind}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.[a-z0-9]{1,10}$`,
  );
  return pattern.test(key);
}

