// legacy-redirects.ts — canonical registry of legacy-URL 301 maps.
//
// Shared by src/proxy.ts (issues the 301s in Edge middleware) and
// src/app/sitemap.ts (excludes every redirecting slug from the sitemap so a
// republished legacy DB row can never ship a redirecting sitemap URL).
//
// EDGE-SAFE / DEPENDENCY-FREE: proxy.ts runs in the Next.js Edge middleware
// runtime. This module must therefore export PLAIN DATA only — no imports of
// Prisma, Stripe, next-auth, next/server, or node built-ins. Keep it that way.

// Old blog slug -> live slug. Sources: Google-indexed URLs verified 404ing
// on 2026-07-10 (keyword/market research, docs/growth/KEYWORD-MARKET-RESEARCH-2026-07.md)
// + the renamed quasaruniversity-era taxonomy. Extend here when a rename
// orphans an indexed slug; never rename a published slug without adding a row.
export const LEGACY_BLOG_SLUGS: Record<string, string> = {
  "how-much-does-a-fivem-server-cost-in-2026": "how-much-does-a-fivem-server-cost",
  "fivem-server-cost-guide": "how-much-does-a-fivem-server-cost",
  "qbcore-vs-qbox-vs-esx-comparison": "qbcore-vs-qbox-vs-esx-framework-fit",
  // Monetization-rules consolidation (2026-07-12): the older DB "Blog OS" post
  // (fivem-cfx-monetization-rules, published 2026-06-18) and the new
  // primary-sourced static post (fivem-monetization-rules) were near-duplicate
  // and self-cannibalizing. Keep the static post as canonical; 301 the DB one
  // into it so its age/equity transfers. The DB slug is also excluded from the
  // sitemap (src/app/sitemap.ts) so it stops competing there.
  "fivem-cfx-monetization-rules": "fivem-monetization-rules",
  // Migration-post consolidation (deep audit 2026-07-12): the thin static post
  // (esx-to-qbcore-migration-what-breaks, 341w) cannibalizes the far richer DB
  // post (how-to-migrate-esx-to-qbcore, 2,560w) on the same query. 301 the
  // static slug into the DB one; the static const is removed from posts.tsx.
  "esx-to-qbcore-migration-what-breaks": "how-to-migrate-esx-to-qbcore",
  // Blog OS posts unpublished/deleted while still Google-indexed (SERP audit
  // 2026-07-16, both confirmed 404 live). 301 each to the closest live article
  // so the indexed equity lands somewhere real instead of a 404.
  "ox-lib-tutorial-fivem": "ox-lib-explained-fivem",
  "fivem-server-monetization-guide": "fivem-monetization-rules",
  // Static-vs-DB duplicate consolidation (content audit 2026-07-17): each DB
  // "Blog OS" slug below duplicated an existing static-registry post on the
  // same query. The static post survives as canonical; 301 the DB slug into it
  // so its equity transfers (verified: each target exists in the static
  // registry, each source does not).
  "qbcore-server-setup-guide": "how-to-install-qbcore-server",
  "how-to-install-txadmin-fivem": "txadmin-setup-guide-fivem",
  "fivem-anticheat-guide": "best-fivem-anticheat-2026",
  // Site-audit consolidation (2026-07-23, owner-approved kill-list): each
  // Opinly slug below duplicated a static-registry post that owns the query.
  // Unpublished in Opinly; 301 transfers the equity to the surviving article.
  "fivem-server-list": "cfx-server-list-ranking-explained",
  "quasar-fivem": "fivem-coach-quasar-store-connection",
};

// Legacy quasaruniversity pages with no fivemcoach equivalent, mapped to the
// nearest live surface (indexed per site:quasaruniversity.com, 2026-07-10).
/**
 * Locale prefixes retired in the 2026-07-26 cut (9 locales -> 5: en, es, fr,
 * de, pt-BR). These were live, crawlable URL prefixes for months — noindexed,
 * but fetched and followed, so Google has them.
 *
 * Once a locale leaves LOCALES, next-intl stops recognising its segment and
 * treats it as an ordinary path: /ru/pricing resolves as /en/ru/pricing and
 * 404s. This set drives the 301 in proxy.ts that sends them to the /en twin
 * instead — which is where their canonical already pointed, so no signal moves.
 *
 * Do NOT delete this alongside the locales. It is the only thing between those
 * indexed URLs and a 404. Retire it when Search Console shows no impressions.
 */
export const RETIRED_LOCALE_PREFIXES: ReadonlySet<string> = new Set([
  "ru",
  "nl",
  "hu",
  "ar",
]);

export const LEGACY_PAGE_PATHS: Record<string, string> = {
  // Store+services merge (2026-07-20, DECISIONS): /store folded into the one
  // storefront at /services. EXACT-match key — /store/[slug] product detail
  // pages stay live (locked canonical PDP route) and are NOT redirected.
  "/store": "/services",
  // The X-Ray got a dedicated page (2026-08-08). This path 404'd rather than
  // resolving: /services has no [slug] route, so the catalogue slug was linkable
  // and dead at the same time. Verified 404 in production before the change.
  "/services/server-audit": "/server-xray",
  "/careers": "/about",
  "/help-center": "/about",
  "/register": "/sign-in",
  "/benefits": "/pricing",
  // quasaruniversity.com/how-it-works still 301s here; without a row it fell
  // through to the auth wall (users hit a geo-localized /sign-in, crawlers 404).
  "/how-it-works": "/pricing",
  // Dev-intent post with no live equivalent after the owner-ICP reposition;
  // the blog index is the honest landing (an unrelated 301 target reads as
  // soft-404 to Google anyway).
  "/blog/how-to-make-a-fivem-script": "/blog",
  // Framework-comparison consolidation (audit 2026-07-12): three pages split
  // one query family. This post was removed from the registry; its equity
  // 301s to the /learn pillar (the canonical comparison). The framework-fit
  // blog post survives as the decision-angle complement.
  "/blog/esx-vs-qbcore-vs-qbox-which-fivem-framework": "/learn/qbcore-vs-qbox-vs-esx",
  // Site-audit consolidation (2026-07-23, owner-approved kill-list): DB "Blog
  // OS" posts that competed with stronger non-blog surfaces. Rows unpublished
  // (status: draft); equity 301s to the page that owns the query.
  "/blog/fivem-inventory-systems-compared": "/learn/best-fivem-inventory-scripts",
  "/blog/qbox-framework-explained": "/compatibility/framework/qbox",
  // Opinly-generated internal links use a "/headless/<slug>" path scheme that
  // was never a route here — readers landed on the sign-in wall (QA
  // 2026-07-23). Map each known slug to its live article (direct to the final
  // target, no chains). Extend when Opinly QA finds new /headless slugs.
  "/headless/fivem-servers": "/blog/fivem-servers",
  "/headless/fivem-server-list": "/blog/cfx-server-list-ranking-explained",
  "/headless/quasar-fivem": "/blog/fivem-coach-quasar-store-connection",
  // quasaracademy.dev/toolbox (legacy academy path): the legacy-host handler
  // 301s path-preserving onto fivemcoach.com, where /toolbox is not a route
  // and hits the auth wall (crawler 404). Land it on the public school hub —
  // /school/toolbox is member-gated, so /school is the honest 200 target.
  "/toolbox": "/school",
  // Entity-page consolidation (audit 2026-07-17): /about/fivemcoach and /facts
  // were ~80% duplicate citation pages competing for the same FAQ/AI answers.
  // The unique rows were folded into /facts; the route was deleted and its
  // equity 301s here. Repointed 2026-07-23, no chains: /facts itself was
  // consolidated into /company-information (see the row below), so this key
  // now targets the surviving entity hub directly.
  "/about/fivemcoach": "/company-information",
  // Entity-hub consolidation (owner grill 2026-07-23): /facts folded into the
  // broader /company-information entity hub (adds team, capabilities, and
  // engagement-model content that /facts never had). Route deleted; equity
  // 301s here.
  "/facts": "/company-information",
  // School lesson merges (2026-07-15 curriculum restructure): duplicate lessons
  // were folded into a single survivor. 301 each retired slug to its survivor so
  // indexed lesson URLs keep their equity. Never delete a retired slug without a
  // row here (check-seo-urls gate).
  "/school/lessons/github-for-fivem": "/school/lessons/github-desktop",
  "/school/lessons/state-bags-deep": "/school/lessons/state-bags",
  "/school/lessons/sql-first-queries": "/school/lessons/sql-from-zero",
  "/school/lessons/nui-html-css-js": "/school/lessons/nui-from-scratch",
  "/school/lessons/profiler-command": "/school/lessons/performance-resmon",
  "/school/lessons/fivem-error-method": "/school/lessons/debugging-like-a-developer",
  "/school/lessons/routing-buckets-patterns": "/school/lessons/network-onesync",
  "/school/lessons/how-scripts-talk-to-frameworks": "/school/lessons/frameworks",
  "/school/lessons/qbcore-txadmin-first-server": "/school/lessons/artifacts-txadmin",
  "/school/lessons/first-fivem-server": "/school/lessons/artifacts-txadmin",
  "/school/lessons/server-cfg-annotated": "/school/lessons/server-cfg",
  "/school/lessons/connect-restart": "/school/lessons/txadmin-tour",
  "/school/lessons/installing-managing-scripts": "/school/lessons/install-a-script-walkthrough",
  "/school/lessons/esx-jobs": "/school/lessons/qbcore-jobs",
  "/school/lessons/qbox-jobs": "/school/lessons/qbcore-jobs",
};

