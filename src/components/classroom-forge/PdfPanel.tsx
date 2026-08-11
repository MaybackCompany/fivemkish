"use client";

import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  Maximize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { normalizePdfUrl } from "@/lib/classroom-forge/media";

export interface PdfPanelProps {
  /** Raw PDF URL (absolute or a relative `/` path); allowlisted before loading. */
  pdfUrl?: string;
  title: string;
}

const MIN_SCALE = 0.6;
const MAX_SCALE = 2.4;
const SCALE_STEP = 0.2;

/** Authenticated PDF.js viewer with responsive canvas rendering and native controls. */
export function PdfPanel({ pdfUrl, title }: PdfPanelProps) {
  const safeUrl = pdfUrl ? normalizePdfUrl(pdfUrl) : "";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const documentRef = useRef<PDFDocumentProxy | null>(null);
  const loadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [scale, setScale] = useState(1.1);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!safeUrl) return;
    let cancelled = false;
    setStatus("loading");
    setPageNumber(1);
    setPageCount(0);

    void (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        const task = pdfjs.getDocument({ url: safeUrl, withCredentials: true });
        loadingTaskRef.current = task;
        const document = await task.promise;
        if (cancelled) {
          await task.destroy();
          return;
        }
        documentRef.current = document;
        setPageCount(document.numPages);
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      renderTaskRef.current = null;
      void loadingTaskRef.current?.destroy();
      loadingTaskRef.current = null;
      void documentRef.current?.cleanup();
      documentRef.current = null;
    };
  }, [safeUrl, reloadKey]);

  useEffect(() => {
    const document = documentRef.current;
    const canvas = canvasRef.current;
    if (!document || !canvas || pageCount === 0) return;
    let cancelled = false;
    setStatus("loading");
    renderTaskRef.current?.cancel();

    void (async () => {
      try {
        const page = await document.getPage(pageNumber);
        if (cancelled) return;
        const viewport = page.getViewport({ scale });
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const task = page.render({
          canvas,
          viewport,
          transform: outputScale === 1 ? undefined : [outputScale, 0, 0, outputScale, 0, 0],
        });
        renderTaskRef.current = task;
        await task.promise;
        if (!cancelled) setStatus("ready");
      } catch (error: unknown) {
        if (!cancelled && (error as { name?: string })?.name !== "RenderingCancelledException") {
          setStatus("error");
        }
      }
    })();

    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
    };
  }, [pageCount, pageNumber, scale]);

  if (!safeUrl) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card px-6 py-12 text-center">
        <FileText className="mx-auto size-8 text-primary" aria-hidden />
        <h3 className="mt-4 text-lg font-semibold text-foreground">No PDF yet</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          Add a PDF to this lesson to preview it here.
        </p>
      </div>
    );
  }

  const changePage = (next: number) => setPageNumber(Math.min(Math.max(next, 1), pageCount || 1));
  const changeScale = (next: number) => setScale(Math.min(Math.max(next, MIN_SCALE), MAX_SCALE));

  return (
    <div ref={viewerRef} className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-3 py-2">
        <div className="flex items-center gap-1" aria-label="PDF page navigation">
          <button type="button" onClick={() => changePage(pageNumber - 1)} disabled={pageNumber <= 1 || status === "loading"} className="grid size-10 place-items-center rounded-lg border border-border text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40" aria-label="Previous PDF page" title="Previous page">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <label className="flex h-10 items-center gap-1 rounded-lg border border-border bg-card px-2 text-xs text-muted-foreground">
            <span className="sr-only">PDF page number</span>
            <input type="number" min={1} max={pageCount || 1} value={pageNumber} onChange={(event) => changePage(Number(event.target.value))} className="w-10 rounded bg-transparent text-center text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="PDF page number" />
            <span>/ {pageCount || "-"}</span>
          </label>
          <button type="button" onClick={() => changePage(pageNumber + 1)} disabled={pageNumber >= pageCount || status === "loading"} className="grid size-10 place-items-center rounded-lg border border-border text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40" aria-label="Next PDF page" title="Next page">
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => changeScale(scale - SCALE_STEP)} disabled={scale <= MIN_SCALE} className="grid size-10 place-items-center rounded-lg border border-border text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40" aria-label="Zoom out PDF" title="Zoom out">
            <ZoomOut className="size-4" aria-hidden />
          </button>
          <span className="min-w-12 text-center text-xs tabular-nums text-muted-foreground">{Math.round(scale * 100)}%</span>
          <button type="button" onClick={() => changeScale(scale + SCALE_STEP)} disabled={scale >= MAX_SCALE} className="grid size-10 place-items-center rounded-lg border border-border text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40" aria-label="Zoom in PDF" title="Zoom in">
            <ZoomIn className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={() => void viewerRef.current?.requestFullscreen()} className="grid size-10 place-items-center rounded-lg border border-border text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Fullscreen PDF viewer" title="Fullscreen">
            <Maximize2 className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      <div className="relative h-[min(72dvh,760px)] min-h-[360px] overflow-auto bg-muted p-4 sm:min-h-[440px]" aria-busy={status === "loading"} data-lenis-prevent>
        {status === "loading" ? (
          <div className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center" aria-live="polite">
            <span className="rounded-full border border-border bg-background/95 px-3 py-1.5 text-xs text-muted-foreground shadow-sm">Loading PDF page</span>
          </div>
        ) : null}
        {status === "error" ? (
          <div className="absolute inset-0 z-20 grid place-items-center bg-muted px-6 text-center" role="alert">
            <div>
              <p className="text-sm font-semibold text-foreground">The PDF viewer could not load</p>
              <p className="mt-1 text-xs text-muted-foreground">Retry the protected viewer or open the document in a new tab.</p>
              <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <RotateCcw className="size-4" aria-hidden /> Retry
              </button>
            </div>
          </div>
        ) : null}
        <div className="flex min-h-full min-w-full items-start justify-center">
          <canvas ref={canvasRef} className="max-w-none bg-white shadow-lg" aria-label={`Page ${pageNumber} of ${pageCount || 1} for ${title}`} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
        <p className="min-w-0 truncate text-xs text-muted-foreground">{title}</p>
        <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ExternalLink className="size-3.5" aria-hidden /> Open PDF
        </a>
      </div>
    </div>
  );
}

