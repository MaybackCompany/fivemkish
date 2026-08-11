"use client";

// classroom-forge/admin/LessonMediaPreview.tsx — read-only preview of a
// lesson's primary media, mirrored LIVE from LessonEditorForm's in-progress
// field values (via its `onLiveChange` seam). Matches the Quasar Next
// Classroom "media block" treatment: an aspect-video preview with a play
// button for a resolvable video/embed URL, a PDF card, or an honest
// uploaded private videos are streamed through the authenticated media route.

import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import { FileText, Globe, Trash2, Video } from "lucide-react";

import { getPlayableVideo, normalizePdfUrl, normalizeWebsiteEmbedUrl } from "@/lib/classroom-forge/media";
import { Button } from "@/components/ui/button";
import type { LessonContentType } from "@/lib/classroom-forge/admin-api";
import { EmbedPanel } from "@/components/classroom-forge/EmbedPanel";
import { PdfPanel } from "@/components/classroom-forge/PdfPanel";

const FRAME_ALLOW =
  "accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture";

export interface LessonMediaPreviewProps {
  contentType: LessonContentType;
  title: string;
  videoUrl: string;
  /** Private R2 MediaAsset id for an uploaded video ("" = none). */
  videoAssetId: string;
  pdfUrl: string;
  embedUrl: string;
  onDeleteVideo: () => void;
  onDeletePdf: () => void;
}

export function LessonMediaPreview({
  contentType,
  title,
  videoUrl,
  videoAssetId,
  pdfUrl,
  embedUrl,
  onDeleteVideo,
  onDeletePdf,
}: LessonMediaPreviewProps): ReactElement | null {
  const [videoReady, setVideoReady] = useState(false);

  // Reset the inline player whenever the source changes (URL edit, or the
  // pane switching to a different lesson).
  useEffect(() => {
    setVideoReady(false);
  }, [videoUrl, embedUrl, contentType]);

  if (contentType === "text" || contentType === "code" || contentType === "quiz") return null;

  if (contentType === "video") {
    const playable = videoAssetId
      ? { kind: "video" as const, url: `/api/classroom/media/${encodeURIComponent(videoAssetId)}` }
      : videoUrl
        ? getPlayableVideo(videoUrl, false)
        : null;
    return (
      <section className="flex flex-col gap-3">
        <div className="overflow-hidden rounded-2xl border border-border bg-black">
          <div className="relative aspect-video">
            {playable ? (
              playable.kind === "video" ? (
                <video
                  src={playable.url}
                  title={title}
                  controls
                  playsInline
                  preload="metadata"
                  onCanPlay={() => setVideoReady(true)}
                  onLoadedMetadata={() => setVideoReady(true)}
                  className="absolute inset-0 size-full"
                />
              ) : (
                <iframe
                  src={playable.url}
                  title={title}
                  onLoad={() => setVideoReady(true)}
                  className="absolute inset-0 size-full"
                  allow={FRAME_ALLOW}
                  loading="eager"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                />
              )
            ) : (
              <div className="absolute inset-0 grid place-items-center px-6 text-center">
                <div>
                  <Video className="mx-auto size-7 text-muted-foreground" aria-hidden="true" />
                  <p className="mt-3 text-sm font-medium text-foreground">Add a video URL or upload a file</p>
                  <p className="mt-1 text-xs text-muted-foreground">YouTube, Vimeo, Loom, MP4, and WebM are supported.</p>
                </div>
              </div>
            )}
            {playable && !videoReady ? (
              <div className="pointer-events-none absolute inset-0 grid place-items-center bg-muted" aria-live="polite">
                <p className="text-xs text-muted-foreground">Loading video player</p>
              </div>
            ) : null}
          </div>
        </div>
        {(videoUrl || videoAssetId) && (
          <div className="flex justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={onDeleteVideo}>
              <Trash2 className="size-3.5" aria-hidden="true" />
              Delete video
            </Button>
          </div>
        )}
      </section>
    );
  }

  if (contentType === "embed") {
    const frameUrl = embedUrl ? normalizeWebsiteEmbedUrl(embedUrl) : "";
    return (
      <section>
        {frameUrl ? (
          <EmbedPanel embedUrl={frameUrl} title={title} />
        ) : (
          <div className="aspect-video overflow-hidden rounded-2xl border border-border bg-card">
            <div className="grid size-full place-items-center px-6 text-center">
              <div>
                <Globe className="mx-auto size-7 text-muted-foreground" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-foreground">Add a website URL to embed</p>
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  // pdf
  const pdfSrc = pdfUrl ? normalizePdfUrl(pdfUrl) : "";
  return (
    <section className="flex flex-col gap-3">
      {pdfSrc ? (
        <PdfPanel pdfUrl={pdfSrc} title={title} />
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
          <FileText className="mx-auto size-7 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-foreground">Add a PDF URL or upload a file</p>
        </div>
      )}
      {pdfSrc && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onDeletePdf}>
            <Trash2 className="size-3.5" aria-hidden="true" />
            Delete PDF
          </Button>
        </div>
      )}
    </section>
  );
}

