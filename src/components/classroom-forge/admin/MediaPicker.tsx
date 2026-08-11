"use client";

import { useCallback, useId, useRef, useState } from "react";
import type { ReactElement } from "react";
import { AlertTriangle, CheckCircle2, Loader2, RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { classroomMediaRef, type ClassroomMediaAsset } from "@/lib/classroom-forge/admin-api";

/** Upload kind. Video streams direct-to-R2 (presign); image/pdf are proxied. */
export type MediaPickerKind = "video" | "pdf" | "image" | "file";

/** Size caps (client mirror of the server caps in media-storage.ts). */
export const CLASSROOM_VIDEO_MAX_BYTES = 500 * 1024 * 1024; // 500MB
export const CLASSROOM_OTHER_MAX_BYTES = 50 * 1024 * 1024; // 50MB

/**
 * Client-side MIME allowlist per kind. The server re-validates (magic-byte sniff
 * on proxied uploads, content-type HEAD on direct uploads); this only rejects an
 * obviously-wrong file before we spend a request on it.
 */
const ALLOWED_MIMES: Record<MediaPickerKind, readonly string[]> = {
  video: ["video/mp4", "video/webm"],
  pdf: ["application/pdf"],
  image: ["image/png", "image/jpeg", "image/webp"],
  file: ["application/pdf", "image/png", "image/jpeg", "image/webp", "text/plain", "application/json"],
};

const MEDIA_API = {
  presign: "/api/classroom/media/presign",
  confirm: "/api/classroom/media/confirm",
  upload: "/api/classroom/media/upload",
} as const;

type PickerState = "idle" | "validating" | "uploading" | "success" | "error";

/**
 * Result handed back to the caller once storage has confirmed the upload. `ref`
 * is the exact value to store in the lesson/course field for this `kind`:
 *   video → the R2 MediaAsset id (caller stores `videoAssetId = ref`)
 *   pdf   → the gated `classroomMediaRef` path (caller stores `pdfUrl = ref`)
 *   image → the persistent classroom media route used by covers/thumbnails
 * `assetId` is present for every persisted R2 asset.
 */
export interface MediaUploadResult {
  kind: MediaPickerKind;
  ref: string;
  assetId?: string;
  originalName?: string;
  mimeType?: string;
  sizeBytes?: number;
}

export interface MediaPickerProps {
  kind: MediaPickerKind;
  /** `accept` attribute for the file input (comma-separated MIME list). */
  accept: string;
  /** Called once storage has confirmed the upload. See `MediaUploadResult`. */
  onUploaded: (result: MediaUploadResult) => void;
  /** Max bytes accepted before upload (server enforces the authoritative cap). */
  maxBytes: number;
  /** Optional label shown on the trigger button. */
  label?: string;
  className?: string;
  /** Persisted draft lesson that owns private uploads until they are referenced by a save. */
  ownerLessonId?: string;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(0)}MB`;
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

async function readErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (data && typeof data === "object" && "error" in data) {
      const msg = (data as { error: unknown }).error;
      if (typeof msg === "string" && msg) return msg;
    }
  } catch {
    /* non-JSON body */
  }
  return fallback;
}

/** PUT the file straight to R2 with the pinned content-type, reporting progress. */
function putToR2(uploadUrl: string, file: File, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    // R2 rejects the presigned signature unless the PUT sends the SAME content-type
    // the URL was signed for.
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Storage upload failed (${xhr.status}).`));
    };
    xhr.onerror = () => reject(new Error("Network error during upload."));
    xhr.onabort = () => reject(new Error("Upload was cancelled."));
    xhr.send(file);
  });
}

/**
 * Admin upload control. Three flows:
 *   video → POST /presign, PUT direct-to-R2 (XHR, real progress %), POST /confirm.
 *     Private; served only via the gated MediaAsset route.
 *   pdf (≤50MB) → POST the PRIVATE /api/classroom/media/upload (multipart, server
 *     magic-byte validates). Served only via the gated MediaAsset route.
 *   image (≤50MB) → POST the classroom-authorized R2 upload endpoint. Images
 *     remain available across deploys and server restarts.
 * A `MediaUploadResult` is handed back via `onUploaded` with the exact field ref
 * to store — the caller never has to guess how to reference each kind.
 */
export function MediaPicker({
  kind,
  accept,
  onUploaded,
  maxBytes,
  label,
  className,
  ownerLessonId,
}: MediaPickerProps): ReactElement {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<PickerState>("idle");
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  // Retained so "Retry" re-runs with the SAME selection (task: preserve selection).
  const selectedFile = useRef<File | null>(null);

  const runUpload = useCallback(
    async (file: File) => {
      setState("validating");
      setError(null);
      setPercent(0);

      if (!ALLOWED_MIMES[kind].includes(file.type)) {
        selectedFile.current = file;
        setError(`Unsupported file type for ${kind}.`);
        setState("error");
        return;
      }
      if (file.size > maxBytes) {
        selectedFile.current = file;
        setError(`File too large. Max ${formatBytes(maxBytes)}.`);
        setState("error");
        return;
      }
      selectedFile.current = file;

      try {
        let result: MediaUploadResult;
        if (kind === "video") {
          // 1) presign → 2) PUT direct-to-R2 → 3) confirm. Private asset.
          const presignRes = await fetch(MEDIA_API.presign, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({
              kind,
              mimeType: file.type,
              sizeBytes: file.size,
              originalName: file.name,
              ownerLessonId,
            }),
          });
          if (!presignRes.ok) {
            throw new Error(await readErrorMessage(presignRes, "Could not start the upload."));
          }
          const { uploadUrl, key } = (await presignRes.json()) as { uploadUrl: string; key: string };

          setState("uploading");
          await putToR2(uploadUrl, file, setPercent);

          const confirmRes = await fetch(MEDIA_API.confirm, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({
              key,
              kind,
              mimeType: file.type,
              sizeBytes: file.size,
              originalName: file.name,
              ownerLessonId,
            }),
          });
          if (!confirmRes.ok) {
            throw new Error(await readErrorMessage(confirmRes, "Could not finalize the upload."));
          }
          const asset = ((await confirmRes.json()) as { asset: ClassroomMediaAsset }).asset;
          result = { kind: "video", ref: asset.id, assetId: asset.id };
        } else {
          // Small proxied upload (server sniffs magic bytes). No byte-progress.
          setState("uploading");
          const form = new FormData();
          form.append("file", file);
          if (ownerLessonId) form.append("ownerLessonId", ownerLessonId);
          const res = await fetch(MEDIA_API.upload, {
            method: "POST",
            credentials: "same-origin",
            body: form,
          });
          if (!res.ok) {
            throw new Error(await readErrorMessage(res, "Upload failed."));
          }
          const asset = ((await res.json()) as { asset: ClassroomMediaAsset }).asset;
          result = { kind, ref: classroomMediaRef(asset.id), assetId: asset.id };
        }

        result = {
          ...result,
          originalName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
        };
        setFileName(file.name);
        setPercent(100);
        setState("success");
        onUploaded(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Upload failed. Please try again.");
        setState("error");
      }
    },
    [kind, maxBytes, onUploaded, ownerLessonId],
  );

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset so re-selecting the same file still fires change.
    e.target.value = "";
    if (file) void runUpload(file);
  }

  const busy = state === "validating" || state === "uploading";
  const statusId = `${inputId}-status`;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={onFileChange}
        disabled={busy}
      />

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          aria-describedby={statusId}
        >
          {busy ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="size-3.5" aria-hidden="true" />
          )}
          {label ?? (state === "success" ? "Replace file" : "Upload file")}
        </Button>

        {state === "error" && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => selectedFile.current && runUpload(selectedFile.current)}
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            Retry
          </Button>
        )}
      </div>

      {state === "uploading" && kind === "video" && (
        <Progress value={percent} aria-label="Upload progress" className="mt-1" />
      )}

      <p id={statusId} className="min-h-4 text-xs" aria-live="polite">
        {state === "validating" && <span className="text-muted-foreground">Checking file...</span>}
        {state === "uploading" && (
          <span className="text-muted-foreground">
            Uploading{kind === "video" ? ` ${percent}%` : "..."}
          </span>
        )}
        {state === "success" && (
          <span className="inline-flex items-center gap-1 text-success">
            <CheckCircle2 className="size-3.5" aria-hidden="true" />
            Uploaded{fileName ? ` ${fileName}` : ""}
          </span>
        )}
        {state === "error" && error && (
          <span className="inline-flex items-center gap-1 text-destructive" role="alert">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            {error}
          </span>
        )}
      </p>
    </div>
  );
}

