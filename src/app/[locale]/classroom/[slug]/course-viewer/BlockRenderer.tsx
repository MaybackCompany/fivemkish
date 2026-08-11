"use client";

    import { useState, type ReactNode } from "react";
    import { ResizableBlock } from "@/components/ResizableBlock";
    import { sanitizeHtml } from "@/lib/sanitize";
    import {
      AlertTriangle,
      BookOpen,
      Check,
      CheckCircle2,
      Copy,
      ExternalLink,
      FileArchive,
      FileText,
      Gem,
      Lightbulb,
      Paperclip,
      Pin,
      Presentation,
      Sparkles,
      StickyNote,
    } from "lucide-react";
    import { getEmbedUrl } from "@/app/[locale]/classroom/[slug]/course-viewer/helpers";
    import { RichBlock } from "@/app/[locale]/classroom/[slug]/course-viewer/RichBlocks";
    import type { BlockType, ContentBlock, FileResource } from "@/app/[locale]/classroom/[slug]/course-viewer/types";

    // Rich, read-only QU blocks rendered by RichBlocks.tsx (lesson-hero meta
    // grid, numbered step timeline, vocab/recap/cheatsheet). Not resizable.
    const RICH_BLOCK_TYPES: ReadonlySet<BlockType> = new Set<BlockType>([
      "lesson-hero",
      "step-group",
      "vocab",
      "recap",
      "cheatsheet",
      "reference",
    ]);

    function sanitizedHtmlProps(value: string) {
      return { dangerouslySetInnerHTML: { __html: sanitizeHtml(value) } }; // frontend-design-engineer-ignore unsafe-html -- shared allowlist sanitizer.
    }

    interface BlockRendererProps {
      block: ContentBlock;
      adminMode?: boolean;
      onBlockResize?: (blockId: string, widthPercent: number) => void;
    }

    export function BlockRenderer({
  block,
  adminMode = false,
  onBlockResize,
}: BlockRendererProps): ReactNode {
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);

  // Resizable block types, video, image, code, callout, file, embed
  const resizableTypes: BlockType[] = ["video", "image", "code", "callout", "file", "embed"];
  const isResizable = resizableTypes.includes(block.type);
  const blockWidth = (block.data.width as number) || 100;

  const wrapResizable = (content: ReactNode) => {
    if (!isResizable) return content;
    return (
      <ResizableBlock
        width={blockWidth}
        enabled={adminMode}
        minWidth={25}
        maxWidth={100}
        onResize={(w) => onBlockResize?.(block.id, w)}
      >
        {content}
      </ResizableBlock>
    );
  };

  // Rich QU blocks render full-width, read-only, via RichBlocks.tsx.
  if (RICH_BLOCK_TYPES.has(block.type)) {
    return <RichBlock block={block} />;
  }

  switch (block.type) {
    case "video":
      if (!block.data.url) return null;
      return wrapResizable(
        <div>
          <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
            <iframe src={getEmbedUrl(block.data.url as string)} className="w-full h-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
          </div>
          {/* Description */}
          {typeof block.data.description === "string" && block.data.description && (
            <div className="mt-4 rounded-lg bg-muted border border-border p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Description</h4>
              <p className="text-sm leading-relaxed text-foreground/80 whitespace-pre-wrap">{block.data.description as string}</p>
            </div>
          )}
          {/* Timestamps */}
          {typeof block.data.timestamps === "string" && block.data.timestamps && (
            <div className="mt-3 rounded-lg bg-muted border border-border p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Timestamps</h4>
              <div className="text-sm font-mono leading-relaxed text-muted-foreground whitespace-pre-wrap">{block.data.timestamps as string}</div>
            </div>
          )}
        </div>
      );

    case "text":
      if (!block.data.content) return null;
      return <div className="prose prose-gray dark:prose-invert max-w-none" {...sanitizedHtmlProps(block.data.content as string)} />;

    case "image": {
      const url = (block.data.url as string) || "";
      if (!url) return null;
      const alt = (block.data.alt as string) || "";
      const caption = (block.data.caption as string) || "";
      return wrapResizable(
        <figure className="m-0">
          <div className="overflow-hidden rounded-xl border border-border bg-muted">
            {/* External / uploaded URLs are arbitrary, so a plain img is used. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={alt} width={1600} height={900} className="h-auto w-full object-cover" loading="lazy" />
          </div>
          {caption && (
            <figcaption className="mt-2 text-center text-xs text-muted-foreground">{caption}</figcaption>
          )}
        </figure>
      );
    }

    case "code": {
      const lang = (block.data.language as string) || "";
      const filename = (block.data.filename as string) || "";
      const codeText = (block.data.code as string) || "";
      const copyCode = () => {
        void navigator.clipboard
          .writeText(codeText)
          .then(() => {
            setCodeCopied(true);
            setTimeout(() => setCodeCopied(false), 1800);
          })
          .catch(() => {
            /* clipboard blocked — no-op */
          });
      };
      return wrapResizable(
        <div className="rounded-xl overflow-hidden border border-border">
          <div className="flex items-center gap-2 border-b border-white/10 bg-[#0d1117] px-4 py-2 text-xs">
            {lang && <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-white/70">{lang}</span>}
            {filename && <span className="text-white/60">{filename}</span>}
            <button
              type="button"
              onClick={copyCode}
              aria-label={codeCopied ? "Code copied" : "Copy code"}
              className="ms-auto inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-medium text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {codeCopied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
              <span aria-live="polite">{codeCopied ? "Copied" : "Copy"}</span>
            </button>
          </div>
          <pre className="bg-[#0d1117] px-4 py-3 overflow-x-auto">
            <code className="text-sm font-mono text-green-400 leading-relaxed whitespace-pre">{codeText}</code>
          </pre>
        </div>
      );
    }

    case "file": {
      const files = (block.data.files as FileResource[]) || [];
      if (files.length === 0) return null;
      const getFileIcon = (f: FileResource) => {
        const name = f.name.toLowerCase();
        if (name.endsWith(".zip") || name.endsWith(".rar") || name.endsWith(".7z")) return <FileArchive className="h-4 w-4" />;
        if (name.endsWith(".pptx") || name.endsWith(".ppt") || name.endsWith(".key")) return <Presentation className="h-4 w-4" />;
        if (name.endsWith(".pdf")) return <BookOpen className="h-4 w-4" />;
        if (name.endsWith(".doc") || name.endsWith(".docx")) return <FileText className="h-4 w-4" />;
        if (f.url.includes("craft.do") || f.type === "craft") return <Sparkles className="h-4 w-4" />;
        if (f.url.startsWith("/uploads/")) return <Paperclip className="h-4 w-4" />;
        return <ExternalLink className="h-4 w-4" />;
      };
      return wrapResizable(
        <div className="space-y-2">
          {files.map((f, i) => (
            <a key={i} href={f.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-3 rounded-lg border border-border hover:bg-muted transition-colors">
              <span className="flex h-4 w-4 items-center justify-center text-muted-foreground">{getFileIcon(f)}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{f.name}</p>
                <div className="flex items-center gap-2">
                  {f.size && <p className="text-xs text-muted-foreground">{f.size}</p>}
                  {(f.url.includes("craft.do") || f.type === "craft") && (
                    <span className="rounded bg-accent/15 px-1.5 py-0.5 text-2xs font-medium text-[var(--orange-text)]">Craft</span>
                  )}
                </div>
              </div>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-muted-foreground"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/></svg>
            </a>
          ))}
        </div>
      );
    }

    case "transcript":
      if (!block.data.content) return null;
      return (
        <div>
          <button
            onClick={() => setTranscriptOpen(!transcriptOpen)}
            className="flex items-center gap-2 text-sm font-semibold text-foreground cursor-pointer hover:text-accent-hover transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={`motion-safe:transition-transform ${transcriptOpen ? "rotate-90" : ""}`}>
              <polyline points="9 18 15 12 9 6" />
            </svg>
            <FileText className="h-4 w-4" />
            Transcript
          </button>
          {transcriptOpen && (
            <div className="mt-2 rounded-lg bg-muted border border-border p-4 text-sm leading-relaxed text-foreground/80 whitespace-pre-wrap">
              {block.data.content as string}
            </div>
          )}
        </div>
      );

    case "callout": {
      const style = (block.data.style as string) || "info";
      const title = block.data.title as string;
      const colorMap: Record<string, string> = {
        info: "bg-info/10 border-info/30 text-info",
        warning: "bg-warning/10 border-warning/30 text-warning-foreground",
        success: "bg-success/10 border-success/30 text-success",
        sop: "bg-accent/10 border-accent/30 text-[var(--orange-text)]",
        tip: "bg-accent/10 border-accent/30 text-[var(--orange-text)]",
        summary: "bg-muted border-border text-foreground",
      };
      const iconMap: Record<string, ReactNode> = {
        info: <Lightbulb className="h-4 w-4" />,
        warning: <AlertTriangle className="h-4 w-4" />,
        success: <CheckCircle2 className="h-4 w-4" />,
        sop: <StickyNote className="h-4 w-4" />,
        tip: <Gem className="h-4 w-4" />,
        summary: <Pin className="h-4 w-4" />,
      };
      return wrapResizable(
        <div className={`rounded-xl border-l-4 p-4 ${colorMap[style] || colorMap.info}`}>
          <div className="flex items-center gap-2 mb-1">
            <span className="flex h-4 w-4 items-center justify-center">{iconMap[style] || iconMap.info}</span>
            {title && <span className="font-semibold text-sm">{title}</span>}
          </div>
          {typeof block.data.content === "string" && block.data.content && (
            <div className="text-sm leading-relaxed prose prose-sm dark:prose-invert max-w-none" {...sanitizedHtmlProps(block.data.content as string)} />
          )}
        </div>
      );
    }

    case "heading":
      if (!block.data.text) return null;
      return <h2 className="text-xl font-bold text-foreground">{block.data.text as string}</h2>;

    case "divider":
      return <hr className="border-border" />;

    case "embed": {
      const url = (block.data.url as string) || "";
      if (!url) return null;
      const embedTitle = (block.data.title as string) || "";
      const aspect = (block.data.aspect as string) || "auto";
      const minHeight = (block.data.minHeight as number) || 480;
      const heightClass =
        aspect === "video" ? "aspect-video" :
        aspect === "square" ? "aspect-square" :
        "";
      return wrapResizable(
        <div>
          {embedTitle && (
            <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              {embedTitle}
            </p>
          )}
          <div
            className={`w-full overflow-hidden rounded-xl border border-border bg-[#0a0c10] ${
              heightClass || ""
            }`}
            style={!heightClass ? { minHeight: `${minHeight}px` } : undefined}
          >
            <iframe
              src={url}
              className="h-full w-full border-0"
              title={embedTitle || "Embedded content"}
              sandbox="allow-scripts allow-same-origin"
              loading="lazy"
            />
          </div>
          {/* Some sites block embedding via X-Frame-Options/CSP and render a
              blank frame. We can't detect that cross-origin, so always offer a
              direct-open escape hatch (matches the reference classroom). */}
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            Some websites block embedding. Use the direct link if the preview stays blank.
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[var(--orange-text)] hover:underline"
            >
              <ExternalLink className="h-3 w-3" aria-hidden />
              Open website
            </a>
          </p>
        </div>
      );
    }

    default:
      return null;
  }
}

