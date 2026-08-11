"use client";

// classroom-forge/FloatingPlayer.tsx — fixed bottom-right "keep playing" mini-player.
//
// Ports the floating-player markup from the quasar-next-classroom reference
// (`classroom-app.tsx` lines ~727-730), reading state from `useFloatingVideo`
// instead of local component state so any lesson view can hand off playback.

import { Maximize2, Minimize2, PictureInPicture, X } from "lucide-react";

import { cn } from "@/lib/utils";

import { useFloatingVideo } from "./useFloatingVideo";

/** Same sandbox as the lesson stage's provider frame; see `LessonMedia.tsx`. */
const VIDEO_FRAME_SANDBOX = "allow-scripts allow-same-origin allow-presentation allow-popups";
const VIDEO_FRAME_ALLOW =
  "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";

export interface FloatingPlayerProps {
  className?: string;
}

/**
 * Fixed bottom-right mini-player for a video handed off via "Keep playing".
 * Reads `useFloatingVideo()`; renders `null` when no video is floating.
 */
export function FloatingPlayer({ className }: FloatingPlayerProps) {
  const { floating, minimized, minimize, expand, close } = useFloatingVideo();

  if (!floating) return null;

  return (
    <aside
      aria-label="Floating video player"
      className={cn(
        "fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-50",
        "w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-primary/40 bg-card shadow-2xl shadow-black/40",
        minimized && "w-[min(280px,calc(100vw-2rem))]",
        className
      )}
    >
      <div className="flex h-11 items-center gap-3 border-b border-border px-3">
        <PictureInPicture className="size-3.5 shrink-0 text-primary" aria-hidden />
        <p className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">{floating.title}</p>
        <button
          type="button"
          onClick={minimized ? expand : minimize}
          aria-label={minimized ? "Expand floating player" : "Minimize floating player"}
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {minimized ? <Maximize2 className="size-3.5" aria-hidden /> : <Minimize2 className="size-3.5" aria-hidden />}
        </button>
        <button
          type="button"
          onClick={close}
          aria-label="Close floating player"
          className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      </div>
      <div className={cn("bg-black", minimized ? "h-0 overflow-hidden" : "aspect-video")}>
        {floating.kind === "video" ? (
          <video
            src={floating.url}
            title={`Floating player: ${floating.title}`}
            controls
            autoPlay
            playsInline
            className="size-full"
          />
        ) : (
          <iframe
            src={floating.url}
            title={`Floating player: ${floating.title}`}
            className="size-full"
            sandbox={VIDEO_FRAME_SANDBOX}
            allow={VIDEO_FRAME_ALLOW}
            allowFullScreen
          />
        )}
      </div>
    </aside>
  );
}

