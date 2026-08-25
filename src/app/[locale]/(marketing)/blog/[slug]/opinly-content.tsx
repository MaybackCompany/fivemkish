import type { ReactNode } from "react";
import type { OpinlyContentMark, OpinlyContentNode } from "@/lib/opinly";
import { opinlyImageUrl } from "@/lib/opinly";
import { isLaunchApprovedArticleHref } from "@/lib/content-launch-policy";
import type { TocItem } from "./ArticleChrome";

// Renders Opinly's rich-content JSON (TipTap/ProseMirror document) to React
// elements. Safe by construction: every node becomes a typed element — no
// dangerouslySetInnerHTML — and link/image URLs pass an allowlist so a
// javascript: href in upstream content can never reach the DOM.

interface RenderedContent {
  node: ReactNode;
  headings: TocItem[];
}

function safeHref(href: unknown): string | null {
  if (typeof href !== "string" || !href) return null;
  if (/^(https?:|mailto:|tel:|\/|#)/i.test(href.trim())) return href;
  return null;
}

/** Same shape as the registry template's heading ids (article-body.tsx). */
function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
}

function textOf(node: OpinlyContentNode): string {
  if (node.text) return node.text;
  return (node.content ?? []).map(textOf).join("");
}

function imageSrc(attrs: Record<string, unknown> | undefined): string | null {
  const raw = attrs?.src ?? attrs?.fileKey;
  if (typeof raw !== "string" || !raw) return null;
  const resolved = opinlyImageUrl(raw);
  return resolved && /^https?:\/\//i.test(resolved) ? resolved : null;
}

function applyMarks(
  content: ReactNode,
  marks: OpinlyContentMark[] | undefined,
  key: string,
  approvedDynamicSlugs?: ReadonlySet<string>,
): ReactNode {
  if (!marks?.length) return content;
  return marks.reduce<ReactNode>((child, mark, i) => {
    const k = `${key}-m${i}`;
    switch (mark.type) {
      case "bold":
      case "strong":
        return <strong key={k}>{child}</strong>;
      case "italic":
      case "em":
        return <em key={k}>{child}</em>;
      case "underline":
        return <u key={k}>{child}</u>;
      case "strike":
        return <s key={k}>{child}</s>;
      case "code":
        return <code key={k}>{child}</code>;
      case "subscript":
        return <sub key={k}>{child}</sub>;
      case "superscript":
        return <sup key={k}>{child}</sup>;
      case "link": {
        const href = safeHref(mark.attrs?.href);
        if (!href || !isLaunchApprovedArticleHref(href, approvedDynamicSlugs)) {
          return child;
        }
        const external = /^https?:\/\//i.test(href);
        return (
          <a
            key={k}
            href={href}
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {child}
          </a>
        );
      }
      default:
        return child;
    }
  }, content);
}

interface RenderCtx {
  headings: TocItem[];
  usedIds: Set<string>;
  approvedDynamicSlugs?: ReadonlySet<string>;
}

function headingId(ctx: RenderCtx, text: string): string {
  const base = slugifyHeading(text) || "section";
  let id = base;
  let n = 2;
  while (ctx.usedIds.has(id)) id = `${base}-${n++}`;
  ctx.usedIds.add(id);
  return id;
}

function renderChildren(nodes: OpinlyContentNode[] | undefined, ctx: RenderCtx, key: string): ReactNode {
  if (!nodes?.length) return null;
  return nodes.map((n, i) => renderNode(n, ctx, `${key}-${i}`));
}

function renderNode(node: OpinlyContentNode, ctx: RenderCtx, key: string): ReactNode {
  switch (node.type) {
    case "doc":
      return renderChildren(node.content, ctx, key);
    case "paragraph": {
      const children = renderChildren(node.content, ctx, key);
      // TipTap emits empty paragraphs for blank lines; skip them.
      if (children === null) return null;
      return <p key={key}>{children}</p>;
    }
    case "heading": {
      const rawLevel = Number(node.attrs?.level) || 2;
      // The article hero owns the page's single h1; clamp body headings to h2+.
      const level = Math.min(6, Math.max(2, rawLevel));
      const text = textOf(node);
      const id = headingId(ctx, text);
      if (level === 2 || level === 3) {
        ctx.headings.push({ id, text, level });
      }
      const Tag = `h${level}` as "h2";
      return (
        <Tag key={key} id={id}>
          {renderChildren(node.content, ctx, key)}
        </Tag>
      );
    }
    case "text":
      return applyMarks(
        node.text ?? "",
        node.marks,
        key,
        ctx.approvedDynamicSlugs,
      );
    case "bulletList":
      return <ul key={key}>{renderChildren(node.content, ctx, key)}</ul>;
    case "orderedList": {
      const start = Number(node.attrs?.start);
      return (
        <ol key={key} {...(Number.isFinite(start) && start > 1 ? { start } : {})}>
          {renderChildren(node.content, ctx, key)}
        </ol>
      );
    }
    case "listItem":
      return <li key={key}>{renderChildren(node.content, ctx, key)}</li>;
    case "blockquote":
      return <blockquote key={key}>{renderChildren(node.content, ctx, key)}</blockquote>;
    case "codeBlock": {
      const language = typeof node.attrs?.language === "string" ? node.attrs.language : null;
      return (
        <pre key={key}>
          <code {...(language ? { className: `language-${language}` } : {})}>
            {textOf(node)}
          </code>
        </pre>
      );
    }
    case "image": {
      const src = imageSrc(node.attrs);
      if (!src) return null;
      const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
      const title = typeof node.attrs?.title === "string" ? node.attrs.title : undefined;
      // eslint-disable-next-line @next/next/no-img-element -- remote CDN content, dims unknown upstream
      const img = <img key={key} src={src} alt={alt} title={title} loading="lazy" decoding="async" />;
      const caption = typeof node.attrs?.caption === "string" ? node.attrs.caption : null;
      if (!caption) return img;
      return (
        <figure key={key}>
          {img}
          <figcaption>{caption}</figcaption>
        </figure>
      );
    }
    case "figure":
      return <figure key={key}>{renderChildren(node.content, ctx, key)}</figure>;
    case "figcaption":
      return <figcaption key={key}>{renderChildren(node.content, ctx, key)}</figcaption>;
    case "horizontalRule":
      return <hr key={key} />;
    case "hardBreak":
      return <br key={key} />;
    case "table":
      return (
        <div key={key} style={{ overflowX: "auto" }}>
          <table>
            <tbody>{renderChildren(node.content, ctx, key)}</tbody>
          </table>
        </div>
      );
    case "tableRow":
      return <tr key={key}>{renderChildren(node.content, ctx, key)}</tr>;
    case "tableHeader":
      return <th key={key}>{renderChildren(node.content, ctx, key)}</th>;
    case "tableCell":
      return <td key={key}>{renderChildren(node.content, ctx, key)}</td>;
    case "youtube": {
      // TipTap youtube extension; only ever embed the two YouTube hosts.
      const src = typeof node.attrs?.src === "string" ? node.attrs.src : null;
      if (!src || !/^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\//.test(src)) {
        return null;
      }
      return (
        <div key={key} style={{ aspectRatio: "16 / 9" }}>
          <iframe
            src={src}
            title="Embedded video"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
            style={{ width: "100%", height: "100%", border: 0 }}
          />
        </div>
      );
    }
    default:
      // Unknown node type: render its children so content degrades gracefully
      // instead of dropping whole subtrees when Opinly adds block types.
      return renderChildren(node.content, ctx, key);
  }
}

export function renderOpinlyContent(
  root: OpinlyContentNode,
  approvedDynamicSlugs?: ReadonlySet<string>,
): RenderedContent {
  const ctx: RenderCtx = {
    headings: [],
    usedIds: new Set(),
    approvedDynamicSlugs,
  };
  const node = renderNode(root, ctx, "op");
  return { node, headings: ctx.headings };
}
