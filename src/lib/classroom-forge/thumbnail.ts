import { db } from "@/lib/db";
import {
  getPlayableVideo,
  normalizeImageUrl,
  normalizePdfUrl,
  normalizeWebsiteEmbedUrl,
} from "@/lib/classroom-forge/media";

/**
 * Classroom Forge publish thumbnail gate (Phase 5).
 *
 * A course cannot be published without a USABLE thumbnail. This mirrors the
 * media resolve order (custom upload -> local video frame -> provider thumb ->
 * embed preview -> PDF first page): the presence of any of those sources means
 * a thumbnail is resolvable, so publish is allowed. Otherwise publish is
 * rejected (400) upstream.
 *
 * Pure regex resolution is re-implemented here (not imported from the client
 * course-viewer helpers) so this stays a server-safe, dependency-light module.
 */

const YT_RE = /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;
const LOOM_RE = /loom\.com\/(?:share|embed)\/([a-zA-Z0-9]+)/;

/** True when an external video URL yields a provider thumbnail. */
function hasProviderThumb(url: string | null | undefined): boolean {
  if (!url) return false;
  return YT_RE.test(url) || LOOM_RE.test(url);
}

/** True when any video block inside a lesson's blocksJson has a provider thumb. */
function hasBlockVideoThumb(blocksJson: string): boolean {
  try {
    const blocks: unknown = JSON.parse(blocksJson || "[]");
    if (!Array.isArray(blocks)) return false;
    for (const block of blocks) {
      if (
        block &&
        typeof block === "object" &&
        (block as { type?: unknown }).type === "video"
      ) {
        const url = (block as { data?: { url?: unknown } }).data?.url;
        if (typeof url === "string" && hasProviderThumb(url)) return true;
      }
    }
  } catch {
    // Malformed blocks contribute no thumbnail — ignore.
  }
  return false;
}

function privateMediaId(value: string | null | undefined): string | null {
  if (!value) return null;
  const match = value.match(/^\/api\/classroom\/media\/([^/?#]+)$/);
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

/**
 * Whether the course has a resolvable thumbnail. Order:
 *   1. custom course cover upload (`coverImage`)
 *   2. custom OG image (`ogImage`)
 *   3. per-lesson custom thumbnail
 *   4. local video frame (`videoAssetId` — frame derivable)
 *   5. provider thumb / embed preview (`videoUrl` / block video / `embedUrl`)
 *   6. PDF first page (`pdfUrl` — derivable)
 * Returns false when the course is missing or has none of the above.
 */
export async function courseHasUsableThumbnail(courseId: string): Promise<boolean> {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: {
      coverImage: true,
      ogImage: true,
      modules: {
        orderBy: { position: "asc" },
        select: {
          lessons: {
            orderBy: { position: "asc" },
            select: {
              thumbnail: true,
              videoAssetId: true,
              videoUrl: true,
              embedUrl: true,
              pdfUrl: true,
              blocksJson: true,
              attachmentsJson: true,
            },
          },
        },
      },
    },
  });
  if (!course) return false;

  const privateIds = new Set<string>();
  for (const value of [course.coverImage, course.ogImage]) {
    const id = privateMediaId(value);
    if (id) privateIds.add(id);
  }
  for (const mod of course.modules) {
    for (const lesson of mod.lessons) {
      for (const value of [lesson.thumbnail, lesson.pdfUrl]) {
        const id = privateMediaId(value);
        if (id) privateIds.add(id);
      }
      if (lesson.videoAssetId) privateIds.add(lesson.videoAssetId);
      try {
        const attachments: unknown = JSON.parse(lesson.attachmentsJson || "[]");
        if (Array.isArray(attachments)) {
          for (const attachment of attachments) {
            const id = privateMediaId(
              attachment && typeof attachment === "object"
                ? String((attachment as { url?: unknown }).url ?? "")
                : "",
            );
            if (id) privateIds.add(id);
          }
        }
      } catch {
        // Invalid metadata is rejected below and contributes no preview.
      }
    }
  }
  const storedPrivateIds = privateIds.size
    ? new Set(
        (
          await db.mediaAsset.findMany({
            where: { id: { in: [...privateIds] } },
            select: { id: true },
          })
        ).map((asset) => asset.id),
      )
    : new Set<string>();
  const sourceExists = (value: string | null | undefined) => {
    const id = privateMediaId(value);
    return id ? storedPrivateIds.has(id) : true;
  };

  if (course.coverImage && normalizeImageUrl(course.coverImage) && sourceExists(course.coverImage)) return true;
  if (course.ogImage && normalizeImageUrl(course.ogImage) && sourceExists(course.ogImage)) return true;

  for (const mod of course.modules) {
    for (const lesson of mod.lessons) {
      if (lesson.thumbnail && normalizeImageUrl(lesson.thumbnail) && sourceExists(lesson.thumbnail)) return true;
      if (lesson.videoAssetId && storedPrivateIds.has(lesson.videoAssetId)) return true;
      if (hasProviderThumb(lesson.videoUrl)) return true;
      if (lesson.videoUrl && getPlayableVideo(lesson.videoUrl)?.kind === "video") return true;
      if (hasBlockVideoThumb(lesson.blocksJson)) return true;
      if (lesson.embedUrl && normalizeWebsiteEmbedUrl(lesson.embedUrl)) return true;
      if (lesson.pdfUrl && normalizePdfUrl(lesson.pdfUrl) && sourceExists(lesson.pdfUrl)) return true;
      try {
        const attachments: unknown = JSON.parse(lesson.attachmentsJson || "[]");
        if (
          Array.isArray(attachments) &&
          attachments.some(
            (attachment) =>
              attachment &&
              typeof attachment === "object" &&
              (attachment as { mimeType?: unknown }).mimeType === "application/pdf" &&
              typeof (attachment as { url?: unknown }).url === "string" &&
              normalizePdfUrl((attachment as { url: string }).url) &&
              sourceExists((attachment as { url: string }).url),
          )
        ) return true;
      } catch {
        // Invalid legacy attachment metadata contributes no preview.
      }
    }
  }
  return false;
}

