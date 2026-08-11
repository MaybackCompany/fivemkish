import { FileText, Image as ImageIcon, Video } from "lucide-react";

import type { ClassroomAttachment } from "@/lib/classroom-forge/types";

export interface UploadedFileIconProps {
  mimeType?: string;
}

/** Picks a mime-type icon for an uploaded file (image/pdf/video/generic). Ported verbatim. */
export function UploadedFileIcon({ mimeType }: UploadedFileIconProps) {
  if (mimeType?.startsWith("image/")) return <ImageIcon className="size-4 text-primary" aria-hidden />;
  if (mimeType === "application/pdf") return <FileText className="size-4 text-primary" aria-hidden />;
  if (mimeType?.startsWith("video/")) return <Video className="size-4 text-primary" aria-hidden />;
  return <FileText className="size-4 text-primary" aria-hidden />;
}

function formatFileSize(size?: number): string {
  if (size === undefined) return "Unknown size";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export interface AttachmentListProps {
  attachments: ClassroomAttachment[];
}

/**
 * Read-only, student-facing grid of lesson file attachments (mime-type icon or image
 * thumbnail, filename, formatted size, open-in-new-tab). Upload/delete are admin-only
 * and land in Phase 5.
 */
export function AttachmentList({ attachments }: AttachmentListProps) {
  if (!attachments.length) {
    return <p className="text-sm text-muted-foreground">No files attached to this lesson.</p>;
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {attachments.map((attachment) => (
        <div
          key={attachment.id}
          className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-card p-2"
        >
          {attachment.mimeType?.startsWith("image/") && attachment.url ? (
            <span
              className="size-10 shrink-0 rounded-lg bg-cover bg-center"
              style={{ backgroundImage: `url(${JSON.stringify(attachment.url)})` }}
            />
          ) : (
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted">
              <UploadedFileIcon mimeType={attachment.mimeType} />
            </span>
          )}
          {attachment.url ? (
            <a
              href={attachment.url}
              target="_blank"
              rel="noopener noreferrer"
              className="min-w-0 flex-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="block truncate text-sm font-medium text-foreground">{attachment.name}</span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">
                {formatFileSize(attachment.size)} · Open file
              </span>
            </a>
          ) : (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-muted-foreground">{attachment.name}</span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">
                {formatFileSize(attachment.size)}
              </span>
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

