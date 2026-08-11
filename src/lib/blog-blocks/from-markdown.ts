// Markdown -> Blog OS block-model conversion (server-only). The canonical
// source for turning a BlogArticle's legacy markdown/JSON columns into an
// ordered `Block[]` (see ./types). Shared by:
//   - scripts/migrate-blog-to-blocks.ts (one-time bulk migration CLI)
//   - POST /api/admin/blog/[id]/convert-to-blocks (per-article admin action)
//
// The markdown columns are LEFT INTACT by callers as a backup and as the public
// render fallback for any unmigrated row. This module is pure: given the
// article fields it returns blocks; persistence is the caller's job.
//
// Uses renderMarkdown (marked + sanitize-html) which is server-side only.

import { renderMarkdown } from "@/lib/markdown";
import type { Block } from "@/lib/blog-blocks/types";

/** The subset of BlogArticle fields the conversion reads. */
export interface ArticleBlockSource {
  slug: string;
  quickAnswer: string;
  bodyMd: string;
  stepsMd: string;
  checklistMd: string;
  tableMd: string;
  commonMistakesMd: string;
  quasarOpinionMd: string;
  pricingJson: string;
  leadMagnetJson: string;
  faqJson: string;
  sourcesJson: string;
}

interface PricingRow {
  name?: string;
  price?: string;
  period?: string;
  features?: string[];
  hot?: boolean;
  flag?: string;
}

function makeIdGen(slug: string): () => string {
  let n = 0;
  return () => `${slug}-b${++n}`;
}

/** Split a markdown string into heading / code / quote / paragraph blocks. */
function mdToBlocks(md: string, mk: () => string): Block[] {
  const blocks: Block[] = [];
  const lines = (md || "").replace(/\r\n/g, "\n").split("\n");
  let buf: string[] = [];

  const flushPara = (): void => {
    const text = buf.join("\n").trim();
    buf = [];
    if (!text) return;
    blocks.push({ id: mk(), type: "p", html: renderMarkdown(text) });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h3 = /^###\s+(.*)$/.exec(line);
    const h2 = /^##\s+(.*)$/.exec(line);
    const fence = /^```(\w*)\s*$/.exec(line);
    const quote = /^>\s?(.*)$/.exec(line);

    if (fence) {
      flushPara();
      const lang = fence[1] || undefined;
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      blocks.push({ id: mk(), type: "code", lang, code: code.join("\n") });
      continue;
    }
    if (h3) {
      flushPara();
      blocks.push({ id: mk(), type: "h3", text: h3[1].trim() });
      continue;
    }
    if (h2) {
      flushPara();
      blocks.push({ id: mk(), type: "h2", text: h2[1].trim() });
      continue;
    }
    if (quote && buf.length === 0) {
      // standalone blockquote line(s)
      const q: string[] = [quote[1]];
      while (i + 1 < lines.length && /^>\s?(.*)$/.test(lines[i + 1])) {
        i++;
        q.push(/^>\s?(.*)$/.exec(lines[i])![1]);
      }
      blocks.push({ id: mk(), type: "quote", text: q.join(" ").trim() });
      continue;
    }
    buf.push(line);
  }
  flushPara();
  return blocks;
}

function parseJson<T>(raw: string, fallback: T): T {
  try {
    const v: unknown = JSON.parse(raw || "");
    return (v ?? fallback) as T;
  } catch {
    return fallback;
  }
}

/** Parse a numbered "1. Title — detail" markdown list into a steps block. */
function stepsFromMd(md: string, mk: () => string): Block | null {
  const items = (md || "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = /^\d+[.)]\s*(.+)$/.exec(l);
      const body = m ? m[1] : l;
      const split = /\s+[—-]\s+/.exec(body);
      if (split) {
        return { t: body.slice(0, split.index).trim(), d: body.slice(split.index + split[0].length).trim() };
      }
      return { t: body.trim(), d: "" };
    });
  return items.length ? { id: mk(), type: "steps", items } : null;
}

/**
 * Convert an article's legacy markdown/JSON columns into an ordered Block[].
 * Pure and deterministic: block ids are derived from the slug + position.
 */
export function articleToBlocks(a: ArticleBlockSource): Block[] {
  const mk = makeIdGen(a.slug);
  const blocks: Block[] = [];

  if (a.quickAnswer.trim()) {
    blocks.push({ id: mk(), type: "callout", tone: "ok", title: "Quick answer", text: a.quickAnswer.trim() });
  }

  blocks.push(...mdToBlocks(a.bodyMd, mk));

  const steps = stepsFromMd(a.stepsMd, mk);
  if (steps) blocks.push(steps);

  if (a.checklistMd.trim()) {
    blocks.push({ id: mk(), type: "h3", text: "Checklist" });
    blocks.push({ id: mk(), type: "p", html: renderMarkdown(a.checklistMd) });
  }
  if (a.tableMd.trim()) {
    blocks.push({ id: mk(), type: "p", html: renderMarkdown(a.tableMd) });
  }
  if (a.commonMistakesMd.trim()) {
    blocks.push({ id: mk(), type: "h3", text: "Common mistakes" });
    blocks.push({ id: mk(), type: "p", html: renderMarkdown(a.commonMistakesMd) });
  }
  if (a.quasarOpinionMd.trim()) {
    blocks.push({ id: mk(), type: "h3", text: "The Quasar take" });
    blocks.push({ id: mk(), type: "p", html: renderMarkdown(a.quasarOpinionMd) });
  }

  const pricing = parseJson<PricingRow[]>(a.pricingJson, []);
  if (Array.isArray(pricing) && pricing.length) {
    blocks.push({
      id: mk(),
      type: "pricing",
      tiers: pricing.map((t) => ({
        name: t.name ?? "",
        price: t.price ?? "",
        period: t.period,
        features: Array.isArray(t.features) ? t.features : [],
        hot: t.hot,
        flag: t.flag,
      })),
      beam: true,
      highlightMiddle: true,
    });
  }

  const lm = parseJson<{ title?: string; blurb?: string; magnet?: string; button?: string }>(a.leadMagnetJson, {});
  if (lm && lm.title) {
    blocks.push({
      id: mk(),
      type: "leadmagnet",
      title: lm.title,
      blurb: lm.blurb,
      magnet: lm.magnet,
      buttonLabel: lm.button,
      formType: "dl",
      consent: true,
      utm: true,
    });
  }

  const faq = parseJson<{ q?: string; a?: string }[]>(a.faqJson, []).filter((f) => f?.q && f?.a);
  if (faq.length) {
    blocks.push({ id: mk(), type: "faq", items: faq.map((f) => ({ q: f.q as string, a: f.a as string })) });
  }

  const sources = parseJson<{ label?: string; url?: string }[]>(a.sourcesJson, []).filter((s) => s?.url);
  if (sources.length) {
    blocks.push({ id: mk(), type: "h3", text: "Sources" });
    const html = `<ul>${sources
      .map((s) => `<li><a href="${s.url}" rel="nofollow noopener" target="_blank">${s.label || s.url}</a></li>`)
      .join("")}</ul>`;
    blocks.push({ id: mk(), type: "p", html });
  }

  return blocks;
}

