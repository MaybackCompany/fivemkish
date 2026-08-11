// Soro RSS -> Blog OS draft importer.
//
// Soro (trysoro.com) generates SEO articles and exposes them as an RSS feed.
// Its own embed widget is client-side (not indexable) and its <link> points at
// a bare fivemcoach.com/<slug> URL that does not exist on this site. So instead
// of embedding, we PULL the feed server-side and create BlogArticle rows as
// DRAFTS, rendered by the existing indexable /[locale]/blog/[slug] template.
//
// Best-for-traffic policy: the Blog OS QA gate (src/lib/blog-qa.ts) stays
// strict — the structured fields (quick answer, checklist, table, mistakes,
// opinion) are what earn rankings + AI citations, and relaxing them invites
// Google's scaled-content demotion. So this importer AUTO-DERIVES every field
// it can HONESTLY from the article's own content, and leaves only the genuinely
// original part (the Quasar opinion) for a human. A draft never publishes until
// that human pass, so nothing thin/off-brand reaches Google.
//
// Safety: drafts are excluded from the render route, /blog index, and sitemap;
// third-party HTML is sanitized (DOMPurify) before storage; idempotent (dedup
// on the unique slug — existing rows are ENRICHED in place, only filling empty
// fields, never overwriting human edits, and never touching published posts).

import sanitizeHtmlLib from "sanitize-html";
import { db } from "@/lib/db";
import { TOPIC_CLUSTERS, type TopicCluster } from "@/app/[locale]/(marketing)/blog/blog-clusters";

// Body sanitizer for imported article HTML. The shared @/lib/sanitize (DOMPurify)
// intentionally drops table tags, which would GLUE table cell text into the body
// as garbage. This allowlist mirrors what the blog render pipeline (renderMarkdown,
// src/lib/markdown.ts) keeps — including tables/lists/headings — so structured
// content survives into bodyMd and the derivers can read it. Scripts/handlers/
// unknown tags are still stripped.
const BODY_ALLOWED_TAGS = [
  "p", "br", "strong", "em", "b", "i", "u", "a", "ul", "ol", "li",
  "h2", "h3", "h4", "blockquote", "pre", "code",
  "table", "thead", "tbody", "tr", "th", "td", "img", "hr", "figure", "figcaption", "span",
];

function sanitizeBody(html: string): string {
  return sanitizeHtmlLib(html, {
    allowedTags: BODY_ALLOWED_TAGS,
    allowedAttributes: { a: ["href", "title", "rel"], img: ["src", "alt"], th: ["align"], td: ["align"] },
    allowedSchemes: ["https", "http", "mailto"],
    allowedSchemesByTag: { img: ["https"] },
  });
}

/** Accept only an https image URL; anything else -> "" (no schema abuse in <img src>). */
function safeImage(url: string): string {
  try {
    return new URL(url).protocol === "https:" ? url : "";
  } catch {
    return "";
  }
}

const SORO_RSS_URL =
  process.env.SORO_RSS_URL ??
  "https://app.trysoro.com/api/rss/996c587d-6557-4d12-898d-f6bb9619b9e3";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Byline resolves to the canonical author entity (#kishi) in DbArticle when the
// author is exactly "Kishi" — so imported (human-reviewed) posts carry the same
// knowledge-graph author + E-E-A-T as hand-written ones, not a nameless "team".
const AUTHOR_NAME = "Kishi";
const AUTHOR_ROLE = "Founder, FiveM Coach by Quasar";
const DEFAULT_CTA = "server-plan"; // a valid key in BLOG_CTAS (blog-qa.ts)
const DEFAULT_REVIEWER = "Quasar Team";
const DEFAULT_REVIEWER_ROLE = "Reviewed by the Quasar team";

export interface SoroItem {
  title: string;
  link: string;
  guid: string;
  description: string;
  contentHtml: string;
  imageUrl: string;
  pubDate: string;
}

export interface SoroImportSummary {
  ok: boolean;
  error?: string;
  imported: string[];
  enriched: string[];
  skipped: string[];
  failed: { slug: string; reason: string }[];
  itemsSeen: number;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#39": "'", nbsp: " ",
};

function decodeEntities(input: string): string {
  return input.replace(/&(#\d+|#x[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, code: string) => {
    if (code[0] === "#") {
      const num = code[1] === "x" || code[1] === "X"
        ? parseInt(code.slice(2), 16)
        : parseInt(code.slice(1), 10);
      return Number.isFinite(num) ? String.fromCodePoint(num) : whole;
    }
    return NAMED_ENTITIES[code] ?? whole;
  });
}

function unwrapCdata(raw: string): string {
  const m = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(raw);
  return (m ? m[1] : raw).trim();
}

function tag(block: string, name: string): string | null {
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i");
  const m = re.exec(block);
  return m ? m[1] : null;
}

function textField(block: string, name: string): string {
  const raw = tag(block, name);
  return raw ? decodeEntities(unwrapCdata(raw)) : "";
}

function imageOf(block: string): string {
  const enc = /<enclosure\b[^>]*\burl="([^"]+)"/i.exec(block);
  if (enc) return enc[1];
  const media = /<media:content\b[^>]*\burl="([^"]+)"/i.exec(block);
  return media ? media[1] : "";
}

export function parseSoroFeed(xml: string): SoroItem[] {
  const items: SoroItem[] = [];
  for (const block of xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? []) {
    const contentRaw = tag(block, "content:encoded");
    items.push({
      title: textField(block, "title"),
      link: textField(block, "link"),
      guid: textField(block, "guid"),
      description: textField(block, "description"),
      contentHtml: contentRaw ? unwrapCdata(contentRaw) : "",
      imageUrl: imageOf(block),
      pubDate: textField(block, "pubDate"),
    });
  }
  return items;
}

function slugify(text: string): string {
  return text
    .toLowerCase().normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "").trim()
    .replace(/\s+/g, "-").replace(/-+/g, "-")
    .slice(0, 80).replace(/^-|-$/g, "");
}

export function slugForItem(item: SoroItem): string {
  const fromLink = item.link.split("?")[0].replace(/\/$/, "").split("/").pop() ?? "";
  return fromLink && SLUG_RE.test(fromLink) ? fromLink : slugify(item.title);
}

// ─── content derivation (honest, from the article's own HTML) ────────────────

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

function paragraphTexts(html: string): string[] {
  return [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => stripTags(m[1]))
    .filter((t) => t.length > 0);
}

function headingTexts(html: string): string[] {
  return [...html.matchAll(/<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/gi)]
    .map((m) => stripTags(m[1]))
    .filter((t) => t.length > 0);
}

/** 2-4 sentence direct answer = the real opening paragraph(s). Falls back to
 *  the body's leading text if the article uses no <p> tags. */
function deriveQuickAnswer(html: string): string {
  const ps = paragraphTexts(html);
  let qa = ps[0] ?? "";
  if (qa.length < 120 && ps[1]) qa = `${qa} ${ps[1]}`;
  if (qa.length < 120) qa = stripTags(html);
  return qa.slice(0, 480);
}

const MISTAKE_RE = /mistake|avoid|\blose\b|wrong|pitfall|trap|\bfail|gotcha|don.?t\b/i;

/** Prefer a real list in the body; else the article's section headings as steps
 *  (dropping any "mistakes"-style heading — that content lives in the mistakes
 *  section, not the checklist). */
function deriveChecklist(html: string): string {
  const listItems = [...html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)]
    .map((m) => stripTags(m[1])).filter(Boolean);
  // Real list items are a genuine checklist. Section headings are only used when
  // they're an actual sequence (phase/step/numbered) — never repackage arbitrary
  // headings as a fake checklist (reads as thin/templated to Google).
  const source = listItems.length >= 3
    ? listItems
    : headingTexts(html).filter((t) => !MISTAKE_RE.test(t) && /\b(phase|step|stage)\b|^\d+[.)]/i.test(t));
  const items = source.filter((t) => t.length >= 4).slice(0, 8);
  return items.length >= 3 ? items.map((t) => `- ${t}`).join("\n") : "";
}

function htmlTableToMarkdown(tableHtml: string): string {
  const rows = [...tableHtml.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((r) =>
    [...r[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((c) => stripTags(c[1]) || " "),
  ).filter((cells) => cells.length > 0);
  if (rows.length < 2) return "";
  const width = Math.max(...rows.map((r) => r.length));
  const pad = (r: string[]) => Array.from({ length: width }, (_, i) => r[i] ?? " ");
  const [head, ...body] = rows;
  return [
    `| ${pad(head).join(" | ")} |`,
    `| ${pad(head).map(() => "---").join(" | ")} |`,
    ...body.map((r) => `| ${pad(r).join(" | ")} |`),
  ].join("\n");
}

/** Real table if the body has one; else a Stage/Focus table from phase headings. */
function deriveTable(html: string): string {
  const t = /<table\b[\s\S]*?<\/table>/i.exec(html);
  if (t) {
    const md = htmlTableToMarkdown(t[0]);
    if (md) return md;
  }
  // Phase/step headings -> a genuine Stage/Focus overview, but ONLY rows that
  // carry a real focus (a "Phase 1: Lock the framework" split). Never emit a
  // filler "See section" row just to satisfy the gate.
  const rows = headingTexts(html)
    .filter((h) => /\b(phase|step|stage)\b|^\d+[.)]/i.test(h))
    .map((p) => {
      const parts = p.split(/[:–—-]/);
      return { stage: parts[0].trim(), focus: parts.slice(1).join(":").trim() };
    })
    .filter((r) => r.stage.length > 0 && r.focus.length > 0);
  if (rows.length >= 2) {
    return [`| Stage | Focus |`, `| --- | --- |`, ...rows.map((r) => `| ${r.stage} | ${r.focus} |`)].join("\n");
  }
  return "";
}

/** Extract the paragraphs under a "mistakes / what goes wrong" style heading. */
function deriveMistakes(html: string): string {
  const re = /<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>([\s\S]*?)(?=<h[23]\b|$)/gi;
  for (const m of html.matchAll(re)) {
    if (MISTAKE_RE.test(stripTags(m[1]))) {
      const body = paragraphTexts(m[2]).join("\n\n");
      if (body.length >= 120) return body.slice(0, 1200);
    }
  }
  return "";
}

/** Blog slugs the article already links to internally -> related posts. */
function relatedFromBody(html: string): string[] {
  const slugs = new Set<string>();
  for (const m of html.matchAll(/href="([^"]+)"/gi)) {
    const href = m[1];
    const blog = /(?:fivemcoach\.com)?\/(?:[a-z]{2}\/)?blog\/([a-z0-9-]+)/i.exec(href);
    if (blog && SLUG_RE.test(blog[1])) slugs.add(blog[1]);
  }
  return [...slugs].slice(0, 4);
}

/** Clamp a meta description into the gate's 80-160 char window. */
function clampMeta(desc: string, body: string): string {
  let d = desc.trim();
  if (d.length < 80) {
    d = `${d} ${stripTags(body)}`.trim();
  }
  if (d.length > 160) {
    d = d.slice(0, 160);
    const cut = d.lastIndexOf(" ");
    if (cut > 120) d = d.slice(0, cut);
  }
  return d.trim();
}

// Map an article to one of the real /blog topic clusters (blog-clusters.ts) so it
// inherits a hub-recognized category + a genuine pillar target, instead of a
// generic "Guides" bucket orphaned from the hub-and-spoke.
function clusterFor(text: string): TopicCluster {
  const t = text.toLowerCase();
  let key = "launch"; // launch readiness = safe default for FiveM server content
  if (/optimiz|performance|\btps\b|\bfps\b|lag|stutter/.test(t)) key = "performance";
  else if (/monetiz|donation|revenue|tebex|paid|pricing/.test(t)) key = "monetization";
  else if (/host|\bcost\b|budget|\bvps\b/.test(t)) key = "hosting";
  else if (/framework|qbcore|\besx\b|qbox|\bscript|resource|develop|\blua\b/.test(t)) key = "frameworks";
  else if (/advertis|market|\bgrow|retention|player|discord|community/.test(t)) key = "growth";
  return TOPIC_CLUSTERS.find((c) => c.key === key) ?? TOPIC_CLUSTERS[0];
}

export interface DerivedFields {
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  targetQueryTheme: string;
  quickAnswer: string;
  bodyMd: string;
  checklistMd: string;
  tableMd: string;
  commonMistakesMd: string;
  heroImage: string;
  category: string;
  cluster: string;
  pillarPath: string;
  primaryCta: string;
  reviewerName: string;
  reviewerRole: string;
  relatedSlugsJson: string;
  readingTime: number;
}

/** Everything derivable from a feed item. `quasarOpinionMd` is intentionally
 *  NOT produced — the original stance is the one field a human must write. */
export function deriveFields(item: SoroItem, relatedFallback: string[], cluster: TopicCluster): DerivedFields {
  const bodyMd = sanitizeBody(item.contentHtml);
  const description = stripTags(item.description); // plain text for meta/excerpt
  const slug = slugForItem(item);
  // Real pillar for the topic; avoid pointing a post at itself.
  const pillarPath = cluster.pillarPath === `/blog/${slug}` ? "/blog" : cluster.pillarPath;
  const related = relatedFromBody(bodyMd);
  while (related.length < 2 && relatedFallback.length) {
    const s = relatedFallback.shift()!;
    if (s !== slug && !related.includes(s)) related.push(s);
  }
  // targetQueryTheme must be >=8 chars (gate). Title is normally long; fall back
  // to the slug words for the rare ultra-short title.
  let targetQueryTheme = item.title.trim().toLowerCase().slice(0, 90);
  if (targetQueryTheme.length < 8) targetQueryTheme = slug.replace(/-/g, " ");
  return {
    metaTitle: item.title.trim().slice(0, 60),
    metaDescription: clampMeta(description, bodyMd),
    excerpt: description,
    targetQueryTheme,
    quickAnswer: deriveQuickAnswer(bodyMd),
    bodyMd,
    checklistMd: deriveChecklist(bodyMd),
    tableMd: deriveTable(bodyMd),
    commonMistakesMd: deriveMistakes(bodyMd),
    heroImage: safeImage(item.imageUrl),
    category: cluster.categories[0],
    cluster: cluster.key,
    pillarPath,
    primaryCta: DEFAULT_CTA,
    reviewerName: DEFAULT_REVIEWER,
    reviewerRole: DEFAULT_REVIEWER_ROLE,
    relatedSlugsJson: JSON.stringify(related.slice(0, 4)),
    readingTime: Math.max(1, Math.round(bodyMd.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length / 200)),
  };
}

// ─── orchestration ───────────────────────────────────────────────────────────

async function fetchFeed(): Promise<{ xml?: string; error?: string }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(SORO_RSS_URL, {
      headers: {
        "User-Agent": "FiveMCoachBot/1.0 (+https://fivemcoach.com)",
        Accept: "application/rss+xml, application/xml, text/xml",
      },
      signal: controller.signal,
      cache: "no-store",
    }).finally(() => clearTimeout(timer));
    if (!res.ok) return { error: `feed fetch ${res.status}` };
    const xml = await res.text();
    if (!/<rss\b|<feed\b|<item\b/i.test(xml)) {
      return { error: `feed not RSS (${xml.slice(0, 40).replace(/\s+/g, " ")})` };
    }
    return { xml };
  } catch (e) {
    return { error: `feed fetch error: ${e instanceof Error ? e.message : String(e)}` };
  }
}

export async function importSoroDrafts(): Promise<SoroImportSummary> {
  const summary: SoroImportSummary = {
    ok: false, imported: [], enriched: [], skipped: [], failed: [], itemsSeen: 0,
  };

  const { xml, error } = await fetchFeed();
  if (!xml) {
    summary.error = error;
    return summary;
  }

  const items = parseSoroFeed(xml);
  summary.itemsSeen = items.length;
  const seenThisRun = new Set<string>();

  try {
    // Fallback related pool: recent published posts, used only when the article
    // doesn't link to >=2 of its own internally.
    const recent = await db.blogArticle.findMany({
      where: { status: "published" }, orderBy: { publishedAt: "desc" }, take: 6, select: { slug: true },
    });
    const relatedPool = recent.map((r) => r.slug);

    for (const item of items) {
      const slug = slugForItem(item);
      if (!slug || !SLUG_RE.test(slug)) {
        summary.failed.push({ slug: slug || "(empty)", reason: "invalid slug" });
        continue;
      }
      if (!item.title.trim() || !item.contentHtml.trim()) {
        summary.failed.push({ slug, reason: "missing title or body" });
        continue;
      }
      // Guard against two feed items mapping to the same slug in one run (the
      // second would otherwise silently enrich the first and lose its content).
      if (seenThisRun.has(slug)) {
        summary.failed.push({ slug, reason: "duplicate slug within feed" });
        continue;
      }
      seenThisRun.add(slug);

      try {
        const cluster = clusterFor(`${item.title} ${item.description}`);
        const d = deriveFields(item, [...relatedPool], cluster);
        const existing = await db.blogArticle.findUnique({
          where: { slug },
          select: {
            status: true, metaTitle: true, metaDescription: true, excerpt: true,
            targetQueryTheme: true, quickAnswer: true, checklistMd: true, tableMd: true,
            commonMistakesMd: true, heroImage: true, category: true, cluster: true,
            pillarPath: true, primaryCta: true, reviewerName: true, reviewerRole: true,
            relatedSlugsJson: true,
          },
        });

        if (!existing) {
          await db.blogArticle.create({
            data: {
              slug,
              title: item.title.trim(),
              authorName: AUTHOR_NAME,
              authorRole: AUTHOR_ROLE,
              status: "draft", // never public until a human adds the opinion + publishes
              ...d,
            },
          });
          summary.imported.push(slug);
          continue;
        }

        // Only ever touch drafts/review rows, and only FILL BLANKS — never
        // overwrite a human's edits or a published post.
        if (existing.status !== "draft" && existing.status !== "review") {
          summary.skipped.push(slug);
          continue;
        }
        const filled = (cur: string, next: string) => (cur?.trim() ? cur : next);
        const relBlank = !existing.relatedSlugsJson?.trim() || existing.relatedSlugsJson.trim() === "[]";
        await db.blogArticle.update({
          where: { slug },
          data: {
            metaTitle: filled(existing.metaTitle, d.metaTitle),
            metaDescription: filled(existing.metaDescription, d.metaDescription),
            excerpt: filled(existing.excerpt, d.excerpt),
            targetQueryTheme: filled(existing.targetQueryTheme, d.targetQueryTheme),
            quickAnswer: filled(existing.quickAnswer, d.quickAnswer),
            checklistMd: filled(existing.checklistMd, d.checklistMd),
            tableMd: filled(existing.tableMd, d.tableMd),
            commonMistakesMd: filled(existing.commonMistakesMd, d.commonMistakesMd),
            heroImage: filled(existing.heroImage, d.heroImage),
            category: filled(existing.category, d.category),
            cluster: filled(existing.cluster, d.cluster),
            pillarPath: filled(existing.pillarPath, d.pillarPath),
            primaryCta: filled(existing.primaryCta, d.primaryCta),
            reviewerName: filled(existing.reviewerName, d.reviewerName),
            reviewerRole: filled(existing.reviewerRole, d.reviewerRole),
            relatedSlugsJson: relBlank ? d.relatedSlugsJson : existing.relatedSlugsJson,
          },
        });
        summary.enriched.push(slug);
      } catch (e) {
        summary.failed.push({ slug, reason: e instanceof Error ? e.message : String(e) });
      }
    }

    summary.ok = true;
  } catch (e) {
    // DB prep failed (settings/recent) — preserve the {ok:false,error} contract
    // rather than letting the cron route return a framework 500.
    summary.error = `import error: ${e instanceof Error ? e.message : String(e)}`;
  }
  return summary;
}

