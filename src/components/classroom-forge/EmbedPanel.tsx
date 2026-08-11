"use client";

import { ExternalLink, RotateCcw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";

import { normalizeWebsiteEmbedUrl } from "@/lib/classroom-forge/media";

export interface EmbedPanelProps {
  /** Raw URL or a pasted `<iframe src="...">` snippet; normalized + allowlisted before render. */
  embedUrl?: string;
  title: string;
}

/**
 * Renders a sandboxed embed for a lesson's website/interactive resource. `embedUrl` is
 * always run through `normalizeEmbedUrl` (which internally applies the `parseSafeUrl`
 * https/blob/localhost allowlist) — only an allowlisted URL is ever framed. A direct
 * "Open website" link is always shown alongside the frame as a fallback for sites that
 * refuse to be embedded.
 */
export function EmbedPanel({ embedUrl, title }: EmbedPanelProps) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const src = embedUrl ? normalizeWebsiteEmbedUrl(embedUrl) : "";

  useEffect(() => {
    if (!src) return;
    setStatus("loading");
    const timeout = window.setTimeout(
      () => setStatus((current) => current === "loading" ? "error" : current),
      15_000,
    );
    return () => window.clearTimeout(timeout);
  }, [src, reloadKey]);

  if (!src) {
    return (
      <div className="grid aspect-video place-items-center rounded-2xl border border-border bg-muted px-6 text-center text-sm text-muted-foreground">
        Use a public HTTPS website URL or iframe. Local network addresses and executable HTML are not supported.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="relative aspect-video">
        {status === "loading" ? (
          <div
            className="absolute inset-0 z-10 grid place-items-center bg-muted text-sm text-muted-foreground"
            aria-live="polite"
          >
            Loading preview
          </div>
        ) : null}
        {status === "error" ? (
          <div className="absolute inset-0 z-20 grid place-items-center bg-muted px-6 text-center" role="alert">
            <div>
              <TriangleAlert className="mx-auto size-6 text-muted-foreground" aria-hidden />
              <p className="mt-3 text-sm font-semibold text-foreground">This provider did not load in the classroom</p>
              <p className="mt-1 text-xs text-muted-foreground">It may block embedded viewing. Retry or use the direct link below.</p>
              <button
                type="button"
                onClick={() => { setStatus("loading"); setReloadKey((key) => key + 1); }}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <RotateCcw className="size-4" aria-hidden /> Retry
              </button>
            </div>
          </div>
        ) : null}
        <iframe
          key={`${src}-${reloadKey}`}
          src={src}
          title={title}
          onLoad={() => setStatus("ready")}
          onError={() => setStatus("error")}
          loading="eager"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-forms allow-modals allow-popups allow-presentation allow-same-origin allow-scripts"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture"
          allowFullScreen
          className={`absolute inset-0 size-full transition-opacity duration-200 ${status === "ready" ? "opacity-100" : "opacity-0"}`}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3">
        <p className="text-xs text-muted-foreground">
          Some websites block embedding. The direct link remains available when they do.
        </p>
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-border px-3 text-xs font-semibold text-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ExternalLink className="size-3.5" aria-hidden />
          Open website
        </a>
      </div>
    </div>
  );
}

