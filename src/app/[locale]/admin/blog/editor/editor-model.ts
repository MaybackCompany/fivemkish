// Shared model for the Blog OS editor view (/admin/blog/editor/[id]).
// ArticleFull mirrors BlogAdminClient's editing contract field-for-field so
// the save payload hits articleInputFromBody on the API side unchanged.

import type { BlogArticleInput } from "@/lib/blog-qa";

export interface ArticleFull extends BlogArticleInput {
  id?: string;
  status: string;
  canonicalUrl: string;
  noindex: boolean;
  authorRole: string;
  reviewerRole: string;
  secondaryCta: string;
  stickyCtaMode: string;
  stickyCtaLabel: string;
  stickyCtaHref: string;
  heroImage: string;
  ogImage: string;
  videoUrl: string;
  faqJson: string;
  sourcesJson: string;
  pricingJson: string;
  leadMagnetJson: string;
  stepsMd: string;
  scheduledAt: string | null;
  /** JSON array of content blocks; non-empty ("[]" excluded) opens the block editor. */
  blocksJson: string;
}

export type SetField = <K extends keyof ArticleFull>(key: K, value: ArticleFull[K]) => void;

export const EMPTY_ARTICLE: ArticleFull = {
  status: "draft",
  slug: "",
  title: "",
  metaTitle: "",
  metaDescription: "",
  excerpt: "",
  canonicalUrl: "",
  noindex: false,
  authorName: "",
  authorRole: "FiveM Coach",
  reviewerName: "",
  reviewerRole: "",
  category: "",
  cluster: "setup",
  pillarPath: "",
  funnelStage: "tofu",
  targetQueryTheme: "",
  primaryCta: "server-plan",
  secondaryCta: "",
  stickyCtaMode: "plans",
  stickyCtaLabel: "",
  stickyCtaHref: "",
  heroImage: "",
  ogImage: "",
  videoUrl: "",
  readingTime: 6,
  quickAnswer: "",
  bodyMd: "",
  checklistMd: "",
  tableMd: "",
  commonMistakesMd: "",
  quasarOpinionMd: "",
  faqJson: "[]",
  sourcesJson: "[]",
  relatedSlugsJson: "[]",
  pricingJson: "[]",
  leadMagnetJson: "{}",
  stepsMd: "",
  scheduledAt: null,
  blocksJson: "[]",
};

export const CLUSTERS = ["setup", "frameworks", "optimization", "monetization", "growth", "scripts", "ai"];

export const PILLARS = [
  "/learn/how-to-start-a-fivem-server",
  "/learn/qbcore-vs-qbox-vs-esx",
  "/learn/fivem-server-optimization",
  "/learn/fivem-tebex-monetization",
  "/learn/how-to-get-players-fivem-server",
  "/learn/best-fivem-scripts-stack",
  "/learn/ai-for-fivem-server-owners",
];

/** ISO (or null) -> value for <input type="datetime-local"> in local time. */
export function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// ---------- outline + content score (computed from real fields only) ----------

export interface OutlineHeading {
  level: 2 | 3;
  text: string;
  line: number;
  charIndex: number;
}

const HEADING_RE = /^(#{2,3})\s+(.+)$/;

/** Live outline from bodyMd: every ## / ### line with its line + char offset. */
export function parseOutline(bodyMd: string): OutlineHeading[] {
  const out: OutlineHeading[] = [];
  const lines = bodyMd.split("\n");
  let offset = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = HEADING_RE.exec(lines[i]);
    if (m) {
      out.push({
        level: m[1].length === 2 ? 2 : 3,
        text: m[2].replace(/[*_`#]/g, "").trim(),
        line: i,
        charIndex: offset,
      });
    }
    offset += lines[i].length + 1;
  }
  return out;
}

const CONTENT_KEYS = [
  "quickAnswer",
  "bodyMd",
  "checklistMd",
  "tableMd",
  "commonMistakesMd",
  "quasarOpinionMd",
] as const;

export function countWords(a: ArticleFull): number {
  return CONTENT_KEYS.map((k) => a[k])
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
}

const WORDS_PER_MINUTE = 200;

export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

// ---------- DB row -> client editing state ----------

/** Structural shape of a Prisma BlogArticle row (only what the editor needs). */
export interface BlogArticleRecord {
  id: string;
  status: string;
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  canonicalUrl: string;
  noindex: boolean;
  authorName: string;
  authorRole: string;
  reviewerName: string;
  reviewerRole: string;
  category: string;
  cluster: string;
  pillarPath: string;
  funnelStage: string;
  targetQueryTheme: string;
  primaryCta: string;
  secondaryCta: string;
  stickyCtaMode: string;
  stickyCtaLabel: string;
  stickyCtaHref: string;
  heroImage: string;
  ogImage: string;
  videoUrl: string;
  readingTime: number;
  quickAnswer: string;
  bodyMd: string;
  checklistMd: string;
  tableMd: string;
  commonMistakesMd: string;
  quasarOpinionMd: string;
  faqJson: string;
  sourcesJson: string;
  relatedSlugsJson: string;
  pricingJson: string;
  leadMagnetJson: string;
  stepsMd: string;
  scheduledAt: Date | null;
  blocksJson: string;
}

export function toArticleFull(row: BlogArticleRecord): ArticleFull {
  return {
    id: row.id,
    status: row.status,
    slug: row.slug,
    title: row.title,
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
    excerpt: row.excerpt,
    canonicalUrl: row.canonicalUrl,
    noindex: row.noindex,
    authorName: row.authorName,
    authorRole: row.authorRole,
    reviewerName: row.reviewerName,
    reviewerRole: row.reviewerRole,
    category: row.category,
    cluster: row.cluster,
    pillarPath: row.pillarPath,
    funnelStage: row.funnelStage,
    targetQueryTheme: row.targetQueryTheme,
    primaryCta: row.primaryCta,
    secondaryCta: row.secondaryCta,
    stickyCtaMode: row.stickyCtaMode,
    stickyCtaLabel: row.stickyCtaLabel,
    stickyCtaHref: row.stickyCtaHref,
    heroImage: row.heroImage,
    ogImage: row.ogImage,
    videoUrl: row.videoUrl,
    readingTime: row.readingTime,
    quickAnswer: row.quickAnswer,
    bodyMd: row.bodyMd,
    checklistMd: row.checklistMd,
    tableMd: row.tableMd,
    commonMistakesMd: row.commonMistakesMd,
    quasarOpinionMd: row.quasarOpinionMd,
    faqJson: row.faqJson,
    sourcesJson: row.sourcesJson,
    relatedSlugsJson: row.relatedSlugsJson,
    pricingJson: row.pricingJson,
    leadMagnetJson: row.leadMagnetJson,
    stepsMd: row.stepsMd,
    scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
    blocksJson: row.blocksJson,
  };
}

