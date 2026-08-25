// Content QA gates for admin-authored blog articles (spec section D).
// Hard rules block publishing; soft rules surface as warnings in the editor.
// Pure functions — used by the admin API (server enforcement) and the admin
// editor UI (live checklist), so both always agree.

import { enterpriseApplicationHref } from "@/lib/checkout-destinations";

export interface BlogArticleInput {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  excerpt: string;
  canonicalUrl?: string;
  heroImage?: string;
  authorName: string;
  reviewerName: string;
  category: string;
  cluster: string;
  pillarPath: string;
  funnelStage: string;
  targetQueryTheme: string;
  primaryCta: string;
  quickAnswer: string;
  bodyMd: string;
  checklistMd: string;
  tableMd: string;
  commonMistakesMd: string;
  quasarOpinionMd: string;
  relatedSlugsJson: string;
  readingTime: number;
}

export interface QaCheck {
  id: string;
  label: string;
  level: "hard" | "soft";
  pass: boolean;
  hint: string;
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// SERP length thresholds — shared by checks below and the editor's SERP preview.
export const META_TITLE_MAX = 60;
export const META_DESC_MIN = 80;
export const META_DESC_MAX = 160;

const CANONICAL_HOSTS = new Set(["fivemcoach.com", "www.fivemcoach.com"]);

/** Canonical URL rule: empty, or an absolute https URL on fivemcoach.com. */
export function canonicalUrlOk(url: string): boolean {
  const v = url.trim();
  if (!v) return true;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && CANONICAL_HOSTS.has(u.hostname);
  } catch {
    return false;
  }
}

function parseRelated(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((s): s is string => typeof s === "string" && s.length > 0) : [];
  } catch {
    return [];
  }
}

/** Markdown table heuristic: a pipe row followed by a separator row. */
function hasMarkdownTable(md: string): boolean {
  return /\|.+\|\s*\n\s*\|?[\s:|-]+\|/.test(md);
}

/** Checklist heuristic: at least 3 list items (-, *, or "- [ ]"). */
function hasChecklist(md: string): boolean {
  const items = md.match(/^\s*(?:[-*]|\d+\.)\s+\S/gm);
  return (items?.length ?? 0) >= 3;
}

export function runQaChecks(a: BlogArticleInput): QaCheck[] {
  const related = parseRelated(a.relatedSlugsJson);
  const checks: QaCheck[] = [
    { id: "slug", label: "Clean slug (lowercase, hyphenated)", level: "hard", pass: SLUG_RE.test(a.slug), hint: "e.g. fivem-server-lag-fix" },
    { id: "title", label: "Has title", level: "hard", pass: a.title.trim().length >= 8, hint: "8+ characters" },
    { id: "metaTitle", label: "Meta title set (<= 60 chars)", level: "hard", pass: a.metaTitle.trim().length > 0 && a.metaTitle.length <= META_TITLE_MAX, hint: "Unique, includes the primary query" },
    { id: "metaDescription", label: "Meta description 80-160 chars", level: "hard", pass: a.metaDescription.trim().length >= META_DESC_MIN && a.metaDescription.length <= META_DESC_MAX, hint: "One sentence, value-led" },
    { id: "canonical", label: "Canonical URL valid (or empty)", level: "hard", pass: canonicalUrlOk(a.canonicalUrl ?? ""), hint: "Absolute https://fivemcoach.com/... or leave empty" },
    { id: "intent", label: "One primary search intent declared", level: "hard", pass: a.targetQueryTheme.trim().length >= 8, hint: "Target query theme, e.g. 'fivem server lag'" },
    { id: "quickAnswer", label: "Real answer near the top", level: "hard", pass: a.quickAnswer.trim().length >= 120, hint: "2-4 sentences that actually answer the query" },
    { id: "body", label: "Substantial body (no thin page)", level: "hard", pass: a.bodyMd.trim().length >= 1500, hint: "1500+ chars of real guidance" },
    { id: "checklist", label: "Includes a useful checklist (3+ items)", level: "hard", pass: hasChecklist(a.checklistMd), hint: "Markdown list in the checklist section" },
    { id: "table", label: "Includes a table / structured comparison", level: "hard", pass: hasMarkdownTable(a.tableMd) || hasMarkdownTable(a.bodyMd), hint: "Markdown table in the table section or body" },
    { id: "mistakes", label: "Has a Common Mistakes section", level: "hard", pass: a.commonMistakesMd.trim().length >= 120, hint: "Real mistakes you see owners make" },
    { id: "opinion", label: "Original FiveMCoach perspective present", level: "hard", pass: a.quasarOpinionMd.trim().length >= 120, hint: "A stance, not a summary" },
    { id: "pillar", label: "Linked to a canonical parent page", level: "hard", pass: a.pillarPath.trim().startsWith("/"), hint: "e.g. /blog or /for/server-owners" },
    { id: "related", label: "At least 2 related posts", level: "hard", pass: related.length >= 2, hint: "Pick from existing slugs" },
    { id: "cta", label: "Has a commercial / lead-magnet CTA", level: "hard", pass: a.primaryCta.trim().length > 0, hint: "Audit, plan, checklist..." },
    { id: "author", label: "Author set", level: "hard", pass: a.authorName.trim().length > 0, hint: "Real person" },
    { id: "reviewer", label: "Reviewer set", level: "soft", pass: a.reviewerName.trim().length > 0, hint: "Recommended for technical guides" },
    { id: "category", label: "Category + cluster set", level: "soft", pass: a.category.trim().length > 0 && a.cluster.trim().length > 0, hint: "Used for hubs and internal linking" },
    { id: "excerpt", label: "Excerpt set", level: "soft", pass: a.excerpt.trim().length >= 60, hint: "Index card hook (40-80 words)" },
    { id: "readingTime", label: "Reading time looks sane", level: "soft", pass: a.readingTime >= 2 && a.readingTime <= 40, hint: "Minutes" },
    { id: "heroImage", label: "Hero image set", level: "soft", pass: (a.heroImage ?? "").trim().length > 0, hint: "Cards render better with a cover" },
  ];
  return checks;
}

export function canPublish(checks: QaCheck[]): boolean {
  return checks.filter((c) => c.level === "hard").every((c) => c.pass);
}

/** CTA registry — key -> label + href. Single source for admin picker + render. */
export const BLOG_CTAS: Record<string, { label: string; href: string }> = {
  "server-plan": { label: "Get My Server Plan", href: "/#pricing" },
  "server-audit": { label: "Book a Server Audit", href: "/checkup" },
  "launch-checklist": { label: "Get the Launch Checklist", href: "/blog/7-day-fivem-server-launch-playbook" },
  "stack-review": { label: "Get My Stack Reviewed", href: "/checkup" },
  "pro-cohort": { label: "Join VIP", href: "/plans/vip" },
  "build-with-quasar": {
    label: "Check Enterprise fit",
    href: enterpriseApplicationHref("server_owner", "blog"),
  },
  membership: { label: "See plans", href: "/#pricing" },
};
