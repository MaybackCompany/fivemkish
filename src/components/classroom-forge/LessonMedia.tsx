"use client";

// Read-only lesson playback. The real native or provider player is mounted
// immediately with a stable aspect ratio and explicit loading/error states.

import { ExternalLink, PictureInPicture2, RotateCcw, Video } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import {
  getPlayableVideo,
  isTrustedVideoEmbedUrl,
  normalizeEmbedUrl,
  normalizeImageUrl,
} from "@/lib/classroom-forge/media";
import type { PlayableMedia } from "@/lib/classroom-forge/types";
import { cn } from "@/lib/utils";

import { useFloatingVideo } from "./useFloatingVideo";

/** Sandbox for provider video embeds: enough for playback/fullscreen/PiP, no forms/downloads/top-nav. */
const VIDEO_FRAME_SANDBOX = "allow-scripts allow-same-origin allow-presentation allow-popups";
const VIDEO_FRAME_ALLOW =
  "accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture";

export interface LessonMediaProps {
  /** Lesson title: used as the player `title` attribute and the play-button `aria-label`. */
  title: string;
  /** Direct video file/blob URL or a YouTube/Vimeo/Loom link. */
  videoUrl?: string;
  /** Private uploaded video id. Served through the authenticated range-capable media route. */
  videoAssetId?: string;
  /** Fallback provider link when `videoUrl` isn't set or doesn't resolve. */
  embedUrl?: string;
  /** Poster image shown before playback starts. */
  thumbnailUrl?: string;
  className?: string;
}

/** Resolves the lesson's video/embed URL into playable media, preferring `videoUrl`. */
function resolveLessonVideo(videoUrl?: string, embedUrl?: string, videoAssetId?: string): PlayableMedia | null {
  if (videoAssetId) return { kind: "video", url: `/api/classroom/media/${encodeURIComponent(videoAssetId)}` };
  if (videoUrl) {
    const playable = getPlayableVideo(videoUrl, false);
    if (playable && (playable.kind === "video" || isTrustedVideoEmbedUrl(playable.url))) return playable;
  }
  if (embedUrl) {
    const frameUrl = normalizeEmbedUrl(embedUrl, false);
    if (frameUrl && isTrustedVideoEmbedUrl(frameUrl)) return { kind: "frame", url: frameUrl };
  }
  return null;
}

/**
 * Lesson video stage. The actual native/provider player is mounted immediately
 * so Loom and YouTube never require a reveal click. "Keep playing" hands the
 * media to the floating mini-player (`useFloatingVideo`).
 * Renders a no-media empty state when neither `videoUrl` nor `embedUrl`
 * resolves to playable media.
 */
export function LessonMedia({ title, videoUrl, videoAssetId, embedUrl, thumbnailUrl, className }: LessonMediaProps) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const { open } = useFloatingVideo();
  const media = useMemo(
    () => resolveLessonVideo(videoUrl, embedUrl, videoAssetId),
    [videoUrl, embedUrl, videoAssetId],
  );
  const poster = useMemo(() => (thumbnailUrl ? normalizeImageUrl(thumbnailUrl) : ""), [thumbnailUrl]);

  useEffect(() => {
    setStatus("loading");
    if (!media || media.kind === "video") return;
    const timeout = window.setTimeout(() => setStatus((current) => current === "loading" ? "error" : current), 15_000);
    return () => window.clearTimeout(timeout);
  }, [media, reloadKey]);

  if (!media) {
    return (
      <div
        className={cn(
          "relative aspect-video overflow-hidden rounded-2xl border border-border bg-muted",
          className
        )}
      >
        <div className="absolute inset-0 grid place-items-center px-6 text-center">
          <div>
            <Video className="mx-auto size-7 text-muted-foreground" aria-hidden />
            <p className="mt-3 text-sm font-medium text-foreground">No video for this lesson yet</p>
            <p className="mt-1 text-xs text-muted-foreground">Check back once the lesson video is published.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("overflow-hidden rounded-2xl border border-border bg-black", className)}>
      <div className="relative aspect-video" aria-busy={status === "loading"}>
        {status === "loading" && media.kind === "video" ? (
          <div className="absolute inset-0 z-10 grid place-items-center bg-muted" aria-live="polite">
            <div className="text-center">
              <div className="mx-auto h-1.5 w-28 overflow-hidden rounded-full bg-border">
                <span className="block h-full w-1/2 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Loading video player</p>
            </div>
          </div>
        ) : null}
        {status === "loading" && media.kind === "frame" ? (
          <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-md bg-black/75 px-2.5 py-1.5 text-xs text-white" aria-live="polite">
            Loading video player
          </div>
        ) : null}
        {status === "error" ? (
          <div className="absolute inset-0 z-20 grid place-items-center bg-muted px-6 text-center" role="alert">
            <div>
              <p className="text-sm font-semibold text-foreground">The video player could not load</p>
              <p className="mt-1 text-xs text-muted-foreground">Check the provider connection, then retry or open the video directly.</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button type="button" onClick={() => { setStatus("loading"); setReloadKey((key) => key + 1); }} className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <RotateCcw className="size-4" aria-hidden /> Retry
                </button>
                {media.kind === "frame" ? <a href={media.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ExternalLink className="size-4" aria-hidden /> Open video</a> : null}
              </div>
            </div>
          </div>
        ) : null}
        {media.kind === "video" ? (
          <video
            key={`${media.url}-${reloadKey}`}
            src={media.url}
            title={title}
            controls
            playsInline
            preload="metadata"
            poster={poster || undefined}
            onLoadedMetadata={() => setStatus("ready")}
            onCanPlay={() => setStatus("ready")}
            onError={() => setStatus("error")}
            className="absolute inset-0 size-full"
          />
        ) : (
          <iframe
            key={`${media.url}-${reloadKey}`}
            src={media.url}
            title={title}
            onLoad={() => setStatus("ready")}
            className="absolute inset-0 size-full"
            sandbox={VIDEO_FRAME_SANDBOX}
            allow={VIDEO_FRAME_ALLOW}
            referrerPolicy="strict-origin-when-cross-origin"
            loading="eager"
            allowFullScreen
          />
        )}
      </div>
      <div className="flex justify-end border-t border-border bg-card px-4 py-3">
        <button
          type="button"
          onClick={() => open({ ...media, title })}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 text-xs font-semibold text-primary hover:bg-primary/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <PictureInPicture2 className="size-3.5" aria-hidden />
          Keep playing
        </button>
      </div>
    </div>
  );
}

