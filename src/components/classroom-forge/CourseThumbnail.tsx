"use client";

// Ports `CourseThumbnail` from the quasar-next-classroom reference
// (classroom-media.tsx, source lines ~150-197), rethemed onto app tokens.
// Resolution order (via `getCourseThumbnail`): custom image -> first lesson
// video frame -> first lesson embed -> first lesson PDF -> first PDF
// attachment -> branded "no thumbnail" fallback.

import { ExternalLink, FileText, ImageIcon } from "lucide-react";

import { getCourseThumbnail, previewUrl } from "@/lib/classroom-forge/media";
import type { ClassroomCourseMedia } from "@/lib/classroom-forge/types";

/** Full course media shape, or the slim `{ coverImage }` the catalog API returns. */
interface CatalogThumbnailSource {
  coverImage: string | null;
  locked?: boolean;
  modules: Array<{
    lessons: Array<{
      videoUrl?: string | null;
      videoAssetId?: string | null;
      embedUrl?: string | null;
      pdfUrl?: string | null;
      attachmentsJson?: string;
    }>;
  }>;
}

export type CourseThumbnailSource = ClassroomCourseMedia | { coverImage: string | null } | CatalogThumbnailSource;

export interface CourseThumbnailProps {
  course: CourseThumbnailSource;
  className?: string;
}

function toCourseMedia(course: CourseThumbnailSource): ClassroomCourseMedia {
  if ("chapters" in course) return course;
  if ("modules" in course) {
    const locked = course.locked === true;
    return {
      image: !locked || !isPrivateMediaRef(course.coverImage) ? course.coverImage ?? undefined : undefined,
      chapters: course.modules.map((courseModule) => ({
        lessons: courseModule.lessons.map((lesson) => ({
          videoUrl: lesson.videoUrl ?? undefined,
          videoAssetId: !locked ? lesson.videoAssetId ?? undefined : undefined,
          embedUrl: lesson.embedUrl ?? undefined,
          pdfUrl: !locked || !isPrivateMediaRef(lesson.pdfUrl) ? lesson.pdfUrl ?? undefined : undefined,
          attachments: parseAttachments(lesson.attachmentsJson).filter(
            (attachment) => !locked || !isPrivateMediaRef(attachment.url),
          ),
        })),
      })),
    };
  }
  return { image: course.coverImage ?? undefined, chapters: [] };
}

function isPrivateMediaRef(value?: string | null): boolean {
  return Boolean(value?.startsWith("/api/classroom/media/"));
}

function parseAttachments(value?: string): Array<{ mimeType?: string; url?: string }> {
  try {
    const parsed: unknown = JSON.parse(value || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is { mimeType?: string; url?: string } => Boolean(item && typeof item === "object"),
    );
  } catch {
    return [];
  }
}

export function CourseThumbnail({ course, className = "" }: CourseThumbnailProps) {
  const source = getCourseThumbnail(toCourseMedia(course));

  if (!source) {
    return (
      <span className={`absolute inset-0 grid place-items-center bg-muted text-center ${className}`}>
        <span>
          <ImageIcon className="mx-auto size-7 text-muted-foreground" aria-hidden />
          <span className="mt-2 block text-xs font-semibold text-muted-foreground">Thumbnail required</span>
          <span className="mt-1 block text-[11px] text-muted-foreground/70">Add an image, video, website, or PDF</span>
        </span>
      </span>
    );
  }

  if (source.kind === "image") {
    return (
      <span
        className={`absolute inset-0 bg-cover bg-center ${className}`}
        style={{ backgroundImage: `url(${JSON.stringify(source.url)})` }}
      />
    );
  }

  if (source.kind === "video") {
    return (
      <video
        src={source.url}
        muted
        playsInline
        preload="metadata"
        onLoadedMetadata={(event) => {
          event.currentTarget.currentTime = Math.min(0.1, event.currentTarget.duration || 0.1);
        }}
        className={`absolute inset-0 size-full object-cover ${className}`}
      />
    );
  }

  return (
    <span className={`absolute inset-0 bg-muted ${className}`}>
      <iframe
        src={source.kind === "pdf" ? previewUrl(source.url) : source.url}
        title="Course media thumbnail"
        tabIndex={-1}
        loading="lazy"
        aria-hidden="true"
        sandbox={source.kind === "embed" ? "allow-forms allow-popups allow-presentation allow-same-origin allow-scripts" : undefined}
        className="pointer-events-none size-full border-0"
      />
      <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/90 px-2.5 py-1.5 text-[10px] font-semibold text-foreground">
        {source.kind === "pdf" ? <FileText className="size-3" aria-hidden /> : <ExternalLink className="size-3" aria-hidden />}
        {source.kind === "pdf" ? "PDF preview" : "Website preview"}
      </span>
    </span>
  );
}

