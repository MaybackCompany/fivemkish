// classroom-forge/media.ts — pure media/URL/thumbnail helpers.
//
// PORTED VERBATIM (behavior-identical) from the quasar-next-classroom reference
// (`classroom-media.tsx`). This is the "crown jewel" reusable logic: YouTube/Vimeo/
// Loom URL normalization, the safe-URL allowlist, and thumbnail resolution. No React,
// no JSX, no styling — pure functions only. The `https:`/`blob:`/localhost allowlist in
// `parseSafeUrl` is security-relevant and must not be loosened.

import type { ClassroomCourseMedia, PlayableMedia, ThumbnailSource } from "./types";

const TRUSTED_VIDEO_EMBED_HOSTS = new Set([
  "www.youtube-nocookie.com",
  "player.vimeo.com",
  "www.loom.com",
]);

const DEFAULT_WEBSITE_EMBED_HOSTS = [
  "youtube.com",
  "youtube-nocookie.com",
  "youtu.be",
  "vimeo.com",
  "loom.com",
  "docs.google.com",
  "drive.google.com",
  "figma.com",
  "codepen.io",
  "codesandbox.io",
];

function websiteEmbedHosts(): string[] {
  const configured = (process.env.NEXT_PUBLIC_CLASSROOM_EMBED_ALLOWED_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  return [...DEFAULT_WEBSITE_EMBED_HOSTS, ...configured];
}

function isPrivateEmbedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  // Literal IP hosts are unnecessary for classroom providers and can be used
  // to make a member's browser probe services on their private network.
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.includes(":")) return true;
  return false;
}

function hostAllowed(hostname: string, allowed: string[]): boolean {
  const host = hostname.toLowerCase();
  return allowed.some((entry) => host === entry || host.endsWith(`.${entry}`));
}

/** Pulls the `src` out of a pasted `<iframe>` snippet, else returns the trimmed value as-is. */
export function extractSource(value: string): string {
  const trimmed = value.trim();
  const iframeSource = trimmed.match(/<iframe[^>]+src=["']([^"']+)["']/i)?.[1];
  return (iframeSource ?? trimmed).replaceAll("&amp;", "&");
}

/**
 * Parses `value` into a URL only if it is safe to embed/link: `https:`, `blob:`, or
 * `http:` on localhost/127.0.0.1 (local dev). When `allowRelative` is true, a leading
 * `/` path is resolved against a placeholder origin instead of being rejected.
 */
export function parseSafeUrl(value: string, allowRelative = false): URL | null {
  const source = extractSource(value);
  if (!source) return null;
  if (allowRelative && source.startsWith("/") && !source.startsWith("//")) {
    return new URL(source, "https://classroom.local");
  }

  try {
    const url = new URL(source);
    const localDevelopmentUrl = url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
    return url.protocol === "https:" || url.protocol === "blob:" || localDevelopmentUrl ? url : null;
  } catch {
    return null;
  }
}

/** Extracts a YouTube video ID from watch/short/embed/live/youtu.be URL shapes, else `""`. */
export function youtubeId(url: URL): string {
  if (url.hostname === "youtu.be" || url.hostname === "www.youtu.be") return url.pathname.split("/").filter(Boolean)[0] ?? "";
  if (url.hostname.includes("youtube.com") || url.hostname === "www.youtube-nocookie.com") {
    if (url.searchParams.get("v")) return url.searchParams.get("v") ?? "";
    const parts = url.pathname.split("/").filter(Boolean);
    const marker = parts.findIndex((part) => ["embed", "shorts", "live"].includes(part));
    return marker >= 0 ? parts[marker + 1] ?? "" : "";
  }
  return "";
}

function appendYoutubePlaybackParams(source: URL, target: URL, autoplay: boolean): string {
  if (autoplay) target.searchParams.set("autoplay", "1");
  for (const key of ["list", "index", "start"]) {
    const value = source.searchParams.get(key);
    if (value) target.searchParams.set(key, value);
  }
  const time = source.searchParams.get("t");
  if (time && /^\d+$/.test(time)) target.searchParams.set("start", time);
  return target.toString();
}

/** Sets/clears the `autoplay` query param on `url` and returns the resulting string. */
export function withAutoplay(url: URL, autoplay: boolean): string {
  if (autoplay) url.searchParams.set("autoplay", "1");
  else url.searchParams.delete("autoplay");
  return url.toString();
}

/** Normalizes a YouTube/Vimeo/Loom/generic URL into an embeddable iframe `src`, else `""`. */
export function normalizeEmbedUrl(value: string, autoplay = false): string {
  const url = parseSafeUrl(value);
  if (!url) return "";

  const youTubeVideoId = youtubeId(url);
  if (youTubeVideoId) {
    return appendYoutubePlaybackParams(
      url,
      new URL(`https://www.youtube-nocookie.com/embed/${encodeURIComponent(youTubeVideoId)}`),
      autoplay,
    );
  }

  if ((url.hostname.includes("youtube.com") || url.hostname === "www.youtube-nocookie.com") && url.searchParams.get("list")) {
    const target = new URL("https://www.youtube-nocookie.com/embed/videoseries");
    target.searchParams.set("list", url.searchParams.get("list")!);
    return appendYoutubePlaybackParams(url, target, autoplay);
  }

  if (url.hostname === "vimeo.com" || url.hostname === "www.vimeo.com") {
    const videoId = url.pathname.split("/").filter(Boolean)[0];
    return videoId ? `https://player.vimeo.com/video/${encodeURIComponent(videoId)}${autoplay ? "?autoplay=1" : ""}` : "";
  }

  if (url.hostname === "loom.com" || url.hostname === "www.loom.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    if ((parts[0] === "share" || parts[0] === "embed") && parts[1]) {
      const loom = new URL(`https://www.loom.com/embed/${encodeURIComponent(parts[1])}`);
      return withAutoplay(loom, autoplay);
    }
  }

  return withAutoplay(url, autoplay);
}

/**
 * Normalize a pasted URL/iframe into a sandboxable public HTTPS URL.
 *
 * The reference classroom accepts any embeddable HTTPS provider. When an
 * explicit NEXT_PUBLIC_CLASSROOM_EMBED_ALLOWED_HOSTS list is configured we
 * tighten back to that list plus the built-in providers. Either mode rejects
 * executable protocols, credentials, localhost, and literal network addresses.
 */
export function normalizeWebsiteEmbedUrl(value: string): string {
  const normalized = normalizeEmbedUrl(value);
  const url = parseSafeUrl(normalized);
  if (
    !url ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    isPrivateEmbedHost(url.hostname)
  ) return "";
  const configuredHosts = (process.env.NEXT_PUBLIC_CLASSROOM_EMBED_ALLOWED_HOSTS ?? "").trim();
  if (configuredHosts && !hostAllowed(url.hostname, websiteEmbedHosts())) return "";
  return url.toString();
}

/** True only for normalized video providers approved for iframe playback. */
export function isTrustedVideoEmbedUrl(value: string): boolean {
  const url = parseSafeUrl(value);
  return url ? TRUSTED_VIDEO_EMBED_HOSTS.has(url.hostname) : false;
}

/** Resolves a video URL into either a direct `<video>` source or an embeddable frame. */
export function getPlayableVideo(value: string, autoplay = false): PlayableMedia | null {
  const url = parseSafeUrl(value);
  if (!url) return null;
  const directVideo = url.protocol === "blob:" || /\.(mp4|m4v|webm|ogv|mov)(?:$|\?)/i.test(url.toString());
  if (directVideo) return { kind: "video", url: url.toString() };
  const embedded = normalizeEmbedUrl(value, autoplay);
  if (embedded && isTrustedVideoEmbedUrl(embedded)) return { kind: "frame", url: embedded };
  // `videoUrl` is a video-specific field. Signed CDNs commonly omit a file
  // extension, so non-provider HTTPS URLs belong in the native player.
  return url.protocol === "https:" ? { kind: "video", url: url.toString() } : null;
}

/** Normalizes an image source: passes through `data:image/`, resolves relative `/` paths, else `""`. */
export function normalizeImageUrl(value: string): string {
  const source = extractSource(value);
  if (source.startsWith("data:image/")) return source;
  const url = parseSafeUrl(source, true);
  if (!url) return "";
  return source.startsWith("/") ? source : url.toString();
}

/** Normalizes a PDF source: allows relative `/` paths, else resolves to an absolute safe URL. */
export function normalizePdfUrl(value: string): string {
  const url = parseSafeUrl(value, true);
  if (!url) return "";
  const source = extractSource(value);
  return source.startsWith("/") ? source : url.toString();
}

/** Resolves a video URL into a thumbnail source (YouTube static image, else the playable media itself). */
export function videoThumbnail(value: string): ThumbnailSource | null {
  const url = parseSafeUrl(value);
  if (!url) return null;
  const youTubeVideoId = youtubeId(url);
  if (youTubeVideoId) {
    return { kind: "image", url: `https://i.ytimg.com/vi/${encodeURIComponent(youTubeVideoId)}/hqdefault.jpg` };
  }
  const media = getPlayableVideo(value);
  if (!media) return null;
  return { kind: media.kind === "video" ? "video" : "embed", url: media.url };
}

/**
 * Resolves a course's thumbnail via the publish-gated fallback order: custom image ->
 * first lesson video -> first lesson embed -> first lesson PDF -> first PDF attachment.
 */
export function getCourseThumbnail(course: ClassroomCourseMedia): ThumbnailSource | null {
  const customImage = course.image ? normalizeImageUrl(course.image) : "";
  if (customImage) return { kind: "image", url: customImage };

  const lessons = course.chapters.flatMap((chapter) => chapter.lessons);
  const uploadedVideo = lessons.find((lesson) => lesson.videoAssetId)?.videoAssetId;
  if (uploadedVideo) {
    return { kind: "video", url: `/api/classroom/media/${encodeURIComponent(uploadedVideo)}` };
  }
  const lessonWithVideo = lessons.find((lesson) => lesson.videoUrl && getPlayableVideo(lesson.videoUrl));
  if (lessonWithVideo?.videoUrl) return videoThumbnail(lessonWithVideo.videoUrl);

  const lessonWithEmbed = lessons.find((lesson) => lesson.embedUrl && normalizeWebsiteEmbedUrl(lesson.embedUrl));
  if (lessonWithEmbed?.embedUrl) return { kind: "embed", url: normalizeWebsiteEmbedUrl(lessonWithEmbed.embedUrl) };

  const lessonPdf = lessons.find((lesson) => lesson.pdfUrl && normalizePdfUrl(lesson.pdfUrl))?.pdfUrl;
  if (lessonPdf) return { kind: "pdf", url: normalizePdfUrl(lessonPdf) };

  const attachmentPdf = lessons
    .flatMap((lesson) => lesson.attachments ?? [])
    .find((attachment) => attachment.mimeType === "application/pdf" && attachment.url)?.url;
  return attachmentPdf ? { kind: "pdf", url: normalizePdfUrl(attachmentPdf) } : null;
}

/** Appends viewer params to a PDF URL so an embedded preview opens flat, toolbar-free, on page 1. */
export function previewUrl(url: string): string {
  return `${url}${url.includes("#") ? "&" : "#"}page=1&view=FitH`;
}

