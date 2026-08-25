import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { LEGACY_BLOG_SLUGS } from "@/lib/legacy-redirects";
import { localePathPrefix } from "@/i18n/config";
import { isLaunchApprovedArticleHref } from "@/lib/content-launch-policy";

// Admin-authored markdown -> sanitized HTML for public blog rendering.
// Admins are trusted, but sanitize anyway (defense in depth: pasted content,
// compromised accounts). Server-side only.

const ALLOWED_TAGS = [
  "h2", "h3", "h4", "p", "a", "ul", "ol", "li", "blockquote", "pre", "code",
  "strong", "em", "table", "thead", "tbody", "tr", "th", "td", "img", "hr", "br",
  "div", "span", "figure", "figcaption",
];

const BX_CLASSES = [
  "bx-quote", "bx-quote-text", "bx-quote-author",
  "bx-stat", "bx-stat-value", "bx-stat-label",
  "bx-note", "bx-warn", "bx-box-title",
  "bx-cta", "bx-cta-text", "bx-cta-btn",
];

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Only same-site or relative hrefs come out of a CTA shortcode. */
function safeHref(href: string): string {
  const h = href.trim();
  if (h.startsWith("/")) return h;
  try {
    const u = new URL(h);
    if (u.protocol === "https:" && /(^|\.)fivemcoach\.com$/.test(u.hostname)) return h;
  } catch {
    // fall through
  }
  return "/checkout";
}

/**
 * Visual block shortcodes authored in the Blog OS editor:
 *   :::stat 60,000+ | scripts sold            (single line)
 *   :::quote Author Name ... :::              (multiline)
 *   :::note ... ::: / :::warn ... :::         (multiline)
 *   :::cta Label | /href ... :::              (multiline, optional body)
 * Runs before marked; emits HTML the sanitizer is configured to keep.
 */
function renderShortcodes(md: string): string {
  const lines = md.split("\n");
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const open = /^:::(stat|quote|note|warn|cta)\s*(.*)$/.exec(line.trim());
    if (!open) {
      out.push(line);
      i += 1;
      continue;
    }
    const [, kind, argRaw] = open;
    const arg = argRaw.trim();

    if (kind === "stat") {
      const [value, label = ""] = arg.split("|").map((s) => s.trim());
      out.push(
        `<div class="bx-stat"><span class="bx-stat-value">${esc(value ?? "")}</span><span class="bx-stat-label">${esc(label)}</span></div>`,
      );
      i += 1;
      continue;
    }

    // Multiline kinds: collect until the closing ::: (or end of input).
    const body: string[] = [];
    let j = i + 1;
    while (j < lines.length && lines[j].trim() !== ":::") {
      body.push(lines[j]);
      j += 1;
    }
    const text = body.join("\n").trim();
    const paragraphs = text
      ? text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("")
      : "";

    if (kind === "quote") {
      out.push(
        `<div class="bx-quote"><div class="bx-quote-text">${paragraphs}</div>${arg ? `<span class="bx-quote-author">${esc(arg)}</span>` : ""}</div>`,
      );
    } else if (kind === "note" || kind === "warn") {
      const title = kind === "note" ? "Good to know" : "Watch out";
      out.push(
        `<div class="bx-${kind}"><span class="bx-box-title">${esc(arg || title)}</span>${paragraphs}</div>`,
      );
    } else {
      const [label, href = "/checkout"] = arg.split("|").map((s) => s.trim());
      out.push(
        `<div class="bx-cta">${paragraphs ? `<div class="bx-cta-text">${paragraphs}</div>` : ""}<a class="bx-cta-btn" href="${esc(safeHref(href))}">${esc(label || "See the plans")}</a></div>`,
      );
    }
    i = j + 1;
  }
  return out.join("\n");
}

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 60);
}

/** Inject ids into h2s (post-sanitize) so the TOC can anchor to them. */
function addHeadingIds(html: string): string {
  return html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_m, inner: string) => {
    const id = slugifyHeading(inner);
    return id ? `<h2 id="${id}">${inner}</h2>` : `<h2>${inner}</h2>`;
  });
}

export interface HeadingEntry {
  id: string;
  text: string;
}

/** Extract h2 toc entries from rendered article HTML. */
export function extractH2s(html: string): HeadingEntry[] {
  const out: HeadingEntry[] = [];
  const re = /<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    out.push({ id: m[1], text: m[2].replace(/<[^>]+>/g, "").trim() });
  }
  return out;
}

function rewriteLegacyBlogLinks(html: string): string {
  let rewritten = html;
  for (const [legacySlug, canonicalSlug] of Object.entries(LEGACY_BLOG_SLUGS)) {
    rewritten = rewritten.replaceAll(`/blog/${legacySlug}`, `/blog/${canonicalSlug}`);
  }
  return rewritten;
}

function prefixInternalLinks(html: string, locale: string): string {
  return html.replace(
    /href=(['"])\/(?!en(?:\/|$)|es(?:\/|$)|fr(?:\/|$)|de(?:\/|$)|pt-BR(?:\/|$)|ru(?:\/|$)|nl(?:\/|$)|hu(?:\/|$)|ar(?:\/|$)|api(?:\/|$)|_next(?:\/|$))/g,
    `href=$1${localePathPrefix(locale)}/`,
  );
}

export function renderMarkdown(
  md: string,
  locale = "en",
  approvedDynamicSlugs?: ReadonlySet<string>,
): string {
  if (!md.trim()) return "";
  const raw = marked.parse(renderShortcodes(md), { async: false, gfm: true, breaks: false });
  return prefixInternalLinks(rewriteLegacyBlogLinks(addHeadingIds(sanitizeHtml(raw, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "title", "rel", "class"],
      img: ["src", "alt", "width", "height", "loading"],
      th: ["align"],
      td: ["align"],
      code: ["class"],
      div: ["class"],
      span: ["class"],
    },
    allowedClasses: {
      a: BX_CLASSES,
      div: BX_CLASSES,
      span: BX_CLASSES,
    },
    transformTags: {
      a: (tag, attribs) => {
        const href = attribs.href ?? "";
        if (
          approvedDynamicSlugs &&
          !isLaunchApprovedArticleHref(href, approvedDynamicSlugs)
        ) {
          return { tagName: "span", attribs: {} };
        }
        // Hostname check, not substring: evil.com/fivemcoach.com must stay external.
        let external = false;
        if (/^https?:\/\//.test(href)) {
          try {
            const host = new URL(href).hostname;
            external = !/(^|\.)fivemcoach\.com$/.test(host) && !/(^|\.)quasaracademy\.dev$/.test(host);
          } catch {
            external = true;
          }
        }
        return {
          tagName: "a",
          attribs: external ? { ...attribs, rel: "noopener noreferrer" } : attribs,
        };
      },
      img: (tag, attribs) => ({ tagName: "img", attribs: { ...attribs, loading: "lazy" } }),
    },
  }))), locale);
}
