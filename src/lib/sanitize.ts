/**
 * HTML sanitizer using DOMPurify — production-grade, DOM-based sanitization.
 * Replaces the previous regex-based approach which was bypassable.
 *
 * Allows: p, br, strong, em, b, i, u, a, ul, ol, li, h1-h6, span, div,
 *         code, pre, blockquote, img
 * Strips: script, iframe, object, embed, form, input, style, link, meta, base,
 *         all on* event handlers, javascript: / data: protocols
 */
import DOMPurify from "isomorphic-dompurify";

const ALLOWED_TAGS = [
  "p", "br", "strong", "em", "b", "i", "u", "a",
  "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6",
  "span", "div", "code", "pre", "blockquote", "img",
];

const ALLOWED_ATTR = [
  "href", "src", "alt", "class", "id",
  "target", "rel", "title",
];

export function sanitizeHtml(html: string): string {
  if (!html) return "";

  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  });
}

