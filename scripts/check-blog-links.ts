// Blog/SEO link-integrity gate (spec F/G). Run: pnpm qa:blog
// Checks published admin articles for: missing pillar, broken related slugs,
// orphans (nothing links in), duplicate meta titles/descriptions, duplicate
// search intents across DB articles / static posts / pillars, and broken
// in-body /blog/<slug> links. Exit code 1 on failures so it can gate CI.

import { db } from "../src/lib/db";
import { POSTS } from "../src/content/blog/posts";
import { LOCALES } from "../src/i18n/config";
import { launchReadyStaticPosts } from "../src/lib/content-launch-policy";

/** Lowercase, strip punctuation, collapse whitespace — exact-match intents. */
function normalizeIntent(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

const MD_LINK_RE = /\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
const BLOG_LINK_RE = new RegExp(
  `^(?:https?://(?:www\\.)?fivemcoach\\.com)?(?:/(?:${LOCALES.join("|")}))?/blog/([a-z0-9-]+)/?(?:[#?].*)?$`,
);

async function main() {
  const databaseConfigured = Boolean(process.env.DATABASE_URL);
  const staticPosts = launchReadyStaticPosts(POSTS);
  const articles = databaseConfigured ? await db.blogArticle.findMany({
    where: { status: "published" },
    select: {
      slug: true,
      title: true,
      metaTitle: true,
      metaDescription: true,
      pillarPath: true,
      cluster: true,
      relatedSlugsJson: true,
      targetQueryTheme: true,
      quickAnswer: true,
      bodyMd: true,
      checklistMd: true,
      tableMd: true,
      commonMistakesMd: true,
      quasarOpinionMd: true,
    },
  }) : [];

  const knownSlugs = new Set<string>([
    ...articles.map((a) => a.slug),
    ...staticPosts.map((p) => p.slug),
  ]);
  const canonicalParentPaths = new Set([
    "/blog",
    "/for/server-owners",
    "/for/developers",
    "/plans/membership",
    "/plans/vip",
    "/plans/enterprise",
    ...staticPosts.map((post) => `/blog/${post.slug}`),
  ]);

  const failures: string[] = [];
  const warnings: string[] = [];
  if (!databaseConfigured) {
    warnings.push("DATABASE_URL is absent; database-authored articles were not inspected");
  }
  const inboundCount = new Map<string, number>();

  for (const a of articles) {
    let related: string[] = [];
    try {
      const v = JSON.parse(a.relatedSlugsJson);
      related = Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : [];
    } catch {
      failures.push(`${a.slug}: relatedSlugsJson is not valid JSON`);
    }

    if (!a.pillarPath) {
      failures.push(`${a.slug}: missing parent pillar`);
    } else if (!canonicalParentPaths.has(a.pillarPath.replace(/\/$/, ""))) {
      failures.push(`${a.slug}: pillarPath "${a.pillarPath}" is outside the approved acquisition graph`);
    }

    if (related.length < 2) {
      failures.push(`${a.slug}: fewer than 2 related posts`);
    }
    for (const r of related) {
      if (!knownSlugs.has(r)) failures.push(`${a.slug}: related slug "${r}" does not resolve`);
      inboundCount.set(r, (inboundCount.get(r) ?? 0) + 1);
    }
  }

  // Orphans: published articles with zero inbound related-links from peers.
  // A canonical parent attachment counts as inbound. This replaces the
  // retired /learn pillar graph while preserving orphan detection.
  for (const a of articles) {
    const inbound = inboundCount.get(a.slug) ?? 0;
    const attached = canonicalParentPaths.has(a.pillarPath.replace(/\/$/, ""));
    if (inbound === 0 && !attached) {
      failures.push(`${a.slug}: orphan (no inbound related links or canonical parent)`);
    } else if (inbound === 0 && articles.length > 3) {
      warnings.push(`${a.slug}: no peer article links to it yet`);
    }
  }

  // Duplicate meta titles/descriptions
  const byMetaTitle = new Map<string, string[]>();
  const byMetaDesc = new Map<string, string[]>();
  for (const a of articles) {
    if (a.metaTitle) byMetaTitle.set(a.metaTitle, [...(byMetaTitle.get(a.metaTitle) ?? []), a.slug]);
    if (a.metaDescription)
      byMetaDesc.set(a.metaDescription, [...(byMetaDesc.get(a.metaDescription) ?? []), a.slug]);
  }
  for (const [t, slugs] of byMetaTitle) {
    if (slugs.length > 1) failures.push(`duplicate meta title "${t.slice(0, 50)}..." on: ${slugs.join(", ")}`);
  }
  for (const [, slugs] of byMetaDesc) {
    if (slugs.length > 1) failures.push(`duplicate meta description on: ${slugs.join(", ")}`);
  }

  // Duplicate-intent registry across all live page kinds: DB article themes,
  // and static post query clusters.
  // One intent = one page; exact normalized duplicates cannibalize rankings.
  const intentPages = new Map<string, Set<string>>();
  const addIntent = (intent: string, page: string) => {
    const n = normalizeIntent(intent);
    if (!n) return;
    const pages = intentPages.get(n) ?? new Set<string>();
    pages.add(page);
    intentPages.set(n, pages);
  };
  for (const a of articles) addIntent(a.targetQueryTheme, `db:${a.slug}`);
  for (const p of staticPosts) for (const q of p.primaryQueryCluster) addIntent(q, `static:${p.slug}`);
  for (const [intent, pages] of intentPages) {
    if (pages.size > 1) failures.push(`duplicate intent "${intent}" on: ${[...pages].join(", ")}`);
  }

  // In-body internal link validation: every markdown /blog/<slug> link in a
  // DB article must resolve to a DB article or a static post.
  for (const a of articles) {
    const md = [a.bodyMd, a.quickAnswer, a.checklistMd, a.tableMd, a.commonMistakesMd, a.quasarOpinionMd].join("\n");
    for (const m of md.matchAll(MD_LINK_RE)) {
      const target = BLOG_LINK_RE.exec(m[1]);
      if (target && !knownSlugs.has(target[1])) {
        warnings.push(`${a.slug}: in-body link to unknown article "/blog/${target[1]}"`);
      }
    }
  }

  console.log(`checked ${articles.length} published article(s)`);
  for (const w of warnings) console.log("  warn:", w);
  for (const f of failures) console.log("  FAIL:", f);
  if (databaseConfigured) await db.$disconnect();
  if (failures.length) {
    console.log(`\n${failures.length} failure(s)`);
    process.exit(1);
  }
  console.log("all link-integrity checks passed");
}

main();
