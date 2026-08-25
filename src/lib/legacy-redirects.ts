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
  "fivem-server-monetization-guide": "fivem-monetization-rules",
  // The old anticheat article has a launch-approved direct equivalent.
  "fivem-anticheat-guide": "best-fivem-anticheat-2026",
};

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
  // Focused public-surface cleanup (2026-08-15). These routes were replaced by
  // the landing page, audience offers, plan pages, or canonical blog articles.
  // Keep exact operational children such as /affiliates/dashboard and
  // /store/[slug] out of this map.
  "/pricing": "/plans",
  "/cohort": "/#pricing",
  "/about-us": "/about",
  "/company-information": "/about",
  "/custom-fivem-scripts": "/plans/enterprise",
  "/hire-fivem-developer": "/plans/enterprise",
  "/fivem-server-cost": "/blog/how-much-does-a-fivem-server-cost",
  "/launch-checklist": "/blog/7-day-fivem-server-launch-playbook",
  "/start-here": "/for/server-owners",
  "/compatibility": "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
  "/learn/how-to-start-a-fivem-server": "/blog/7-day-fivem-server-launch-playbook",
  "/learn/qbcore-vs-qbox-vs-esx": "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
  "/learn/fivem-server-optimization": "/blog/fix-fivem-server-lag-high-resmon-usage",
  "/learn/fivem-tebex-monetization": "/blog/fivem-monetization-rules",
  "/learn/how-to-get-players-fivem-server": "/blog/how-to-advertise-fivem-server",
  "/resources/server-launch-checklist": "/blog/7-day-fivem-server-launch-playbook",
  // Store+services merge (2026-07-20, DECISIONS): /store folded into the one
  // storefront at /services. EXACT-match key — /store/[slug] product detail
  // pages stay live (locked canonical PDP route) and are NOT redirected.
  "/store": "/services",
  // The old audit sales URL now lands on the approved public audit example;
  // /server-xray is operational noindex and cannot receive acquisition equity.
  "/services/server-audit": "/sample-audit",
  "/benefits": "/plans",
  "/build": "/services",
  "/build-my-fivem-server": "/services",
  "/lessons": "/school",
  // quasaruniversity.com/how-it-works still 301s here; without a row it fell
  // through to the auth wall (users hit a geo-localized /sign-in, crawlers 404).
  "/how-it-works": "/product",
  // Framework-comparison consolidation: the approved framework-fit article
  // owns this query directly, without an intermediate Learn redirect.
  "/blog/esx-vs-qbcore-vs-qbox-which-fivem-framework": "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
  // Site-audit consolidation (2026-07-23, owner-approved kill-list): DB "Blog
  // OS" posts that competed with stronger non-blog surfaces. Rows unpublished
  // (status: draft); equity 301s to the page that owns the query.
  "/blog/qbox-framework-explained": "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
  // Entity-page consolidation: retired entity variants point directly to the
  // canonical public About page, with no redirect chain.
  "/about/fivemcoach": "/about",
  "/facts": "/about",
  "/blog/fivem-coach-pricing": "/plans",
  "/blog/fivem-coach-memberships": "/plans",
  "/blog/fivem-coach-features": "/product",
  "/blog/fivem-coach-who-its-for": "/solutions",
};

/**
 * Auth, account, and lesson aliases retained only for operational continuity.
 * These are deliberately separate from public acquisition redirects because
 * their targets may be private or noindex and must never enter discovery.
 */
export const PRIVATE_OPERATIONAL_REDIRECTS: Record<string, string> = {
  "/games": "/dashboard",
  "/members": "/dashboard",
  "/register": "/sign-up",
  "/login": "/sign-in",
  "/receipts": "/billing#history",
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

export const PRIVATE_OPERATIONAL_PREFIX_REDIRECTS: readonly {
  sourcePrefix: string;
  targetPrefix: string;
  preserveSuffix?: boolean;
}[] = [
  { sourcePrefix: "/lessons/", targetPrefix: "/school/lessons/" },
  { sourcePrefix: "/members/", targetPrefix: "/dashboard", preserveSuffix: false },
];

/**
 * Retired public routes without a legitimate one-to-one equivalent.
 *
 * Clean-launch policy returns HTTP 410 rather than creating homepage/hub
 * soft-404 redirects. Exact legitimate equivalents above are evaluated first.
 */
export const LEGACY_GONE_PATHS: ReadonlySet<string> = new Set([
  "/learn",
  "/learn-fivem",
  "/resources",
  "/library",
  "/tools",
  "/fivem-server-for-sale",
  "/quasar-store-vs-custom-fivem-scripts",
  "/compare",
  "/compare/youtube",
  "/compare/udemy",
  "/compare/discord",
  "/compare/cfx-marketplace",
  "/learn/ai-for-fivem-server-owners",
  "/help-center",
  "/blog/how-to-make-a-fivem-script",
  "/blog/how-to-become-a-fivem-developer-reem-case-study",
  "/blog/esx-to-qbcore-migration-what-breaks",
  "/blog/ox-lib-tutorial-fivem",
  "/blog/qbcore-server-setup-guide",
  "/blog/how-to-install-txadmin-fivem",
  "/blog/fivem-server-list",
  "/blog/quasar-fivem",
  "/blog/fivem-inventory-systems-compared",
  "/best-fivem-scripts",
  "/compare/freelancers",
  "/toolbox",
  "/support-boundaries",
  "/headless/fivem-servers",
  "/headless/fivem-server-list",
  "/headless/quasar-fivem",
]);

export const LEGACY_GONE_PREFIXES: readonly string[] = [
  "/learn/",
  "/resources/",
  "/compare/",
  "/compatibility/",
  "/headless/",
];
