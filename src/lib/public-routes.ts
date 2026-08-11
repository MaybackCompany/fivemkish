// public-routes.ts — canonical registry of the app's public route surface.
//
// SINGLE SOURCE OF TRUTH for the route lists that used to be duplicated (and
// drifted) across four files:
//   - src/proxy.ts            (auth gating: PUBLIC_PAGE_PATHS + CACHEABLE_CONTENT_PREFIXES)
//   - src/app/sitemap.ts      (emitted static URLs: STATIC_SITEMAP_PAGES)
//   - src/app/robots.ts       (crawler disallow list: PRIVATE_PATHS)
//   - scripts/gen-llms-txt.mjs (validates llms.txt urls resolve to a sitemap route)
//
// EDGE-SAFE / DEPENDENCY-FREE: proxy.ts runs in the Next.js Edge middleware
// runtime. This module must therefore export PLAIN DATA only — no imports of
// Prisma, Stripe, next-auth, next/server, or node built-ins. Keep it that way.
//
// Two independent concerns live here and are ALLOWED to overlap:
//   1. AUTH gating  (PUBLIC_PAGE_PATHS)  — "can an anonymous visitor load it?"
//   2. INDEX gating (PRIVATE_PATHS)      — "should a crawler list it?"
// A page can be publicly loadable AND noindexed (e.g. /calendar, /forgot-password,
// /reset-password, /checkout/*, /classroom/*, /affiliates/dashboard). Do NOT
// "reconcile" the two lists by removing those overlaps — they are intentional.

// ---------------------------------------------------------------------------
// AUTH gating (consumed by src/proxy.ts)
// ---------------------------------------------------------------------------

// Public page paths (locale-stripped). The proxy matches with:
//   p === "/" ? unprefixed === "/" : unprefixed.startsWith(p)
// so ORDER is not significant for the decision, but STRINGS are load-bearing
// (a prefix like "/for/" vs "/for" changes which children match). Preserved
// verbatim from the original proxy.ts publicPagePaths, comments included.
export const PUBLIC_PAGE_PATHS: readonly string[] = [
  "/",
  "/about", // E-E-A-T authority page — MUST be crawlable (was 307-gated to sign-in,
  //          blocking the entity page Google needs to know who FiveM Coach is).
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/calendar",
  "/quiz",
  "/audit",
  "/mistakes", // "7 Deadly FiveM Server Mistakes" lead magnet — public, no email to start
  "/fivem-server-cost", // "FiveM server cost" calculator lead magnet — public, no email to start
  "/checkout",
  "/claim-access", // buyers land here from emails before signing in
  "/booked", // Cal.com post-booking confirmation — anonymous bookers land here (noindex)
  // /build + /build-my-fivem-server 301 to /services (proxy.ts, 2026-07-13 catalog
  // merge). Not listed as servable public pages — the redirect fires first.
  "/services", // public add-on catalog (2026-07-10): anyone can see and buy the
  //          public SKUs; member-only services stay gated inside /api/services.
  //          Prefix match also un-walls /services/tickets — that page's data
  //          APIs are authed, so a logged-out hit renders only an empty shell.
  // Dedicated X-Ray surface (2026-08-08). Its own short URL because it is named
  // in the Tebex email and the Discord pin, which outlive catalogue renames.
  // /services/server-audit 301s here (legacy-redirects.ts) after 404ing.
  "/server-xray",
  "/apply",
  // /store itself 301s to /services (2026-07-20 merge, legacy-redirects.ts),
  // but this PREFIX entry must stay: it un-walls the /store/[slug] product
  // detail pages, which remain live as the canonical PDP route.
  "/store",
  "/blog",
  "/partners",
  "/contact",
  "/for/",
  "/hire-fivem-developer", // B30: done-for-you wedge landing
  "/fivem-server-for-sale", // 2026-07-23 commercial landing: owns "for sale"/
  //          "buy" intent (480/mo, KD 4); /services stays the checkout target
  "/pricing", // B21: standalone indexable pricing page (no longer redirects)
  "/compare", // B22: matches the /compare hub AND /compare/* spokes
  "/compare/",
  "/affiliates",
  "/compatibility",
  "/terms",
  "/privacy",
  "/refund",
  "/eula",
  "/resources", // free-plan accessible: browse + read all guides
  "/tools", // public calculators and utilities (monetization calc, etc.)
  // Free funnel + authority pages (B6: were login-walled by allowlist drift).
  // Each renders public content or self-gates per item; safe to crawl/index.
  "/checkup",
  "/learn",
  "/library",
  "/start-here",
  "/launch-checklist",
  "/sample-audit",
  "/authors", // E-E-A-T author bio pages (e.g. /authors/kishi)
  "/company-information", // public entity/company hub (GEO citability); replaces
  //                    /facts (2026-07-23 consolidation, LEGACY_PAGE_PATHS 301)
  "/quasar-store-vs-custom-fivem-scripts", // keyword comparison page
  "/custom-fivem-scripts", // Script Build S/M/L commercial landing (audit 2026-07-12)
  "/learn-fivem", // top-funnel "learn fivem" keyword hub (also matches /learn prefix)
  "/best-fivem-scripts", // "best fivem scripts" buyer-guide / store funnel
  "/school", // FiveM School: hub + track + lesson pages self-gate (locked-visible
  //            / first-section preview / free first-module lessons) instead of
  //            redirecting, so the school is crawlable. The /school/* kit pages
  //            (toolbox, cheatsheets, …) keep their own requireSchoolMember gate.
  "/classroom", // course [slug] pages self-gate server-side: members get the
  //               player only when hasAccess, everyone else gets a crawlable
  //               preview + purchase CTA (Course JSON-LD, sr-only outline);
  //               unpublished 404s; the catalog still gates via viewerGateOrSignIn.
];

// Public content pages with no per-user data (no pricing/personalization). For
// anonymous visitors we strip Set-Cookie on these so Cloudflare can edge-cache
// the HTML (a single Set-Cookie forces Cf-Cache: BYPASS). Pricing, store,
// checkout, school (auth-varying) and the landing page are intentionally absent.
// The proxy matches with p.startsWith(c) after stripping the locale; STRINGS
// are load-bearing, order is not. Preserved verbatim from proxy.ts.
export const CACHEABLE_CONTENT_PREFIXES: readonly string[] = [
  "/learn", // covers /learn, /learn/*, /learn-fivem
  "/blog",
  "/partners",
  "/about",
  "/company-information",
  "/compare",
  "/compatibility",
  "/best-fivem-scripts",
  "/resources",
  "/library",
  "/authors",
  "/quasar-store-vs-custom-fivem-scripts",
];

// Multilingual SEO (docs/growth/MULTILINGUAL-SEO-PLAN-2026-07-12.md): paths
// with REAL translations, per locale. This registry drives all four seams at
// once — pageAlternates/pageRobots (seo-meta.ts), sitemap per-locale entries,
// the page-level index override of the [locale] layout's noindex, and the
// proxy's crawler locale-collapse exemption. A locale goes live for a page
// ONLY by adding it here together with its copy entry; an entry without real
// copy re-creates the duplicate-content problem the en-consolidation solved.
// Edge-safe plain data (imported by proxy.ts).
// `satisfies` rather than a type annotation, deliberately: annotating this as
// Readonly<Record<string, readonly string[]>> widens the keys to `string`, which
// makes `keyof typeof LOCALIZED_PATHS` equal `string` and silently defeats the
// LOCALIZED_ROUTE_FILES compile-time pairing below. `satisfies` keeps the
// literal key union while still type-checking the values.
export const LOCALIZED_PATHS = {
  // Wave A (2026-07-12): opus-translated, review-gated (13 findings fixed),
  // locks verified (terms/placeholders/claims/delivery disclosure).
  "/custom-fivem-scripts": ["fr", "es", "de", "pt-BR"],
  "/hire-fivem-developer": ["fr", "es", "de", "pt-BR"],
  // Homepage (2026-07-12): landing-v2 fully wired to next-intl, es+fr
  // machine-translated (owner review pending). de/pt-BR are deliberately NOT
  // listed — de.json is still an English stub, so /de and the other locales keep
  // collapsing to /en (deepMerge falls back to English) until real copy ships.
  "/": ["es", "fr"],
  // Wave 1 (2026-07-14): /for/* already render real es/fr copy (forServerOwners
  // / forDevelopers namespaces complete in es.json + fr.json; verified live H1 in
  // Spanish/French). de/pt-BR OMITTED — those namespaces still fall back to
  // English (stubs), and registering them would publish duplicate-English URLs
  // (HR2). They join once real de/pt-BR copy ships + passes GATE-A.
  "/for/server-owners": ["es", "fr"],
  "/for/developers": ["es", "fr"],
  // Pricing (2026-07-14): the pricingPaths namespace is fully translated in
  // es.json + fr.json (render fix: /pricing switched force-static -> ISR +
  // setRequestLocale so it serves the localized copy). Metadata via
  // page-meta-i18n.ts. de/pt-BR omitted (namespace not translated for them).
  "/pricing": ["es", "fr"],
} satisfies Readonly<Record<string, readonly string[]>>;

export type LocalizedPath = keyof typeof LOCALIZED_PATHS;

/**
 * Route file owning `generateMetadata` for each localized path.
 *
 * This exists to make one specific mistake impossible. Registering a path in
 * LOCALIZED_PATHS automatically turns on THREE seams (hreflang via
 * pageAlternates, per-locale sitemap rows, and the proxy's crawler-collapse
 * exemption) but the page's index override is a SEPARATE manual call. Forget
 * it and the locale is advertised, listed, and crawlable while the page itself
 * still says noindex.
 *
 * Because the key type is `keyof typeof LOCALIZED_PATHS`, adding a registry
 * row without adding a row here is a `tsc` error — the gate fires before
 * anything is built, let alone deployed. scripts/check-localized-routes.mjs
 * then reads these paths and asserts each file actually calls
 * localizedPageMetadata() and is not force-static.
 *
 * Edge-safe plain data (no imports): proxy.ts imports this module.
 *
 * INVARIANT: every path here must render dynamically. Under `force-static` the
 * root layout's getLocale() resolves before [locale]/layout's
 * setRequestLocale, so BOTH <html lang> and every getTranslations() call fall
 * back to English. See /es/about for what that looks like in production.
 */
export const LOCALIZED_ROUTE_FILES: Record<LocalizedPath, string> = {
  "/": "src/app/[locale]/page.tsx",
  "/pricing": "src/app/[locale]/pricing/page.tsx",
  "/for/server-owners": "src/app/[locale]/(marketing)/for/server-owners/page.tsx",
  "/for/developers": "src/app/[locale]/(marketing)/for/developers/page.tsx",
  "/custom-fivem-scripts": "src/app/[locale]/custom-fivem-scripts/layout.tsx",
  "/hire-fivem-developer": "src/app/[locale]/(marketing)/hire-fivem-developer/page.tsx",
};

/** Locales (besides en) with real translations for a locale-stripped path. */
export function liveLocalesForPath(unprefixed: string): readonly string[] {
  // Homepage is keyed "/" in LOCALIZED_PATHS, but the sitemap's
  // STATIC_SITEMAP_PAGES registers the root as "" (so it emits /en, not /en/).
  // Normalize "" -> "/" so the homepage's live locales resolve for every
  // consumer (sitemap + proxy), matching what pageAlternates already emits via
  // hreflang. Without this, /es and /fr homepages were hreflang-advertised but
  // absent from the sitemap, and crawlers hitting /es were collapsed to /en.
  const key = unprefixed === "" ? "/" : unprefixed;
  // Widened lookup: LOCALIZED_PATHS keeps a LITERAL key union (see the
  // `satisfies` note above) so LOCALIZED_ROUTE_FILES can be compile-checked
  // against it. Callers here pass an arbitrary runtime pathname, so index
  // through a widened view rather than weakening the declaration.
  const lookup: Readonly<Record<string, readonly string[]>> = LOCALIZED_PATHS;
  return lookup[key] ?? [];
}

/**
 * True if `unprefixed` (a LOCALE-STRIPPED pathname) is a public page.
 * Mirrors the proxy's inline check exactly: exact-match for "/" (home),
 * prefix-match for everything else.
 */
export function isPublicPagePath(unprefixed: string): boolean {
  return PUBLIC_PAGE_PATHS.some((p) =>
    p === "/" ? unprefixed === "/" : unprefixed.startsWith(p),
  );
}

// ---------------------------------------------------------------------------
// INDEX gating (consumed by src/app/robots.ts)
// ---------------------------------------------------------------------------

// Private routes that must stay out of every index (search + AI). These
// either need auth or represent transactional funnels whose indexed copies
// would pollute results. Consumed by indexnow.ts (URL exclusion) and, via
// ROBOTS_BLOCKED_PATHS below, by robots.ts.
// NOTE: some entries here intentionally overlap PUBLIC_PAGE_PATHS above
// (/calendar, /forgot-password, /reset-password, /checkout/*, /classroom/*,
// /affiliates/dashboard) — those pages are publicly LOADABLE but must not be
// INDEXED. That overlap is by design; see the header note.
export const PRIVATE_PATHS: readonly string[] = [
  "/admin/*",
  "/account/*",
  "/affiliates/dashboard*",
  "/api/*",
  "/billing/*",
  "/booked",
  "/calendar",
  "/checkout/*",
  "/classroom/*",
  "/dashboard/*",
  "/forgot-password",
  "/login",
  "/login/*",
  "/onboarding/*",
  "/receipts",
  "/reset-password",
  // /services is public + indexable since 2026-07-10 (add-on catalog); only the
  // member ticket area stays out of the index.
  "/services/tickets*",
  "/settings/*",
  "/share-your-win",
  "/team/*",
];

// The subset of PRIVATE_PATHS that robots.txt HARD-BLOCKS. Under localePrefix
// "always" the unprefixed disallow rules were left-anchored no-ops against the
// /en-prefixed URL space — decorative by design. localePrefix "as-needed"
// (2026-08-10) made them ENFORCED against live URLs, so the list had to split:
//
//  - Hard blocks (below): auth-walled surfaces where the proxy crawler-404s
//    anyway — blocking saves crawl budget and nothing indexable lives there.
//  - Deliberately NOT blocked (rest of PRIVATE_PATHS): publicly-loadable
//    pages whose exclusion is meta noindex (/checkout/*, /calendar, /booked,
//    /forgot-password, /reset-password, /share-your-win) — a robots block
//    would HIDE the noindex from Google; redirects (/login, /receipts) that
//    crawlers must be able to follow; and /classroom/* whose course PDPs are
//    sitemap-emitted and INDEXABLE (only lesson content is auth-gated).
export const ROBOTS_BLOCKED_PATHS: readonly string[] = [
  "/admin/*",
  "/account/*",
  "/affiliates/dashboard*",
  "/api/*",
  "/billing/*",
  "/dashboard/*",
  "/onboarding/*",
  "/services/tickets*",
  "/settings/*",
  "/team/*",
];

// ---------------------------------------------------------------------------
// SITEMAP static pages (consumed by src/app/sitemap.ts + the build guard)
// ---------------------------------------------------------------------------

export type StaticSitemapPage = {
  /** Locale-agnostic path. "" is the home page (not "/"), matching the
   *  sitemap's pageUrl() which does `${BASE}/${locale}${path}`. */
  path: string;
  changeFrequency:
    | "always"
    | "hourly"
    | "daily"
    | "weekly"
    | "monthly"
    | "yearly"
    | "never";
  priority: number;
};

// The static-page list the sitemap emits (dynamic blog/learn/school/compat/
// store/resource entries are computed separately in sitemap.ts and stay there).
// This is a SUPERSET of PUBLIC_PAGE_PATHS' page ids: it names concrete child
// pages (e.g. /for/server-owners, /school/track/server, /authors/kishi)
// that the proxy covers via a broader public prefix
// (/for/, /school, /authors). The build guard asserts every path here
// is (a) auth-public via isPublicPagePath and (b) not disallowed by robots.
// Preserved verbatim (path/changeFrequency/priority) from sitemap.ts.
export const STATIC_SITEMAP_PAGES: readonly StaticSitemapPage[] = [
  { path: "", changeFrequency: "weekly", priority: 1 },
  { path: "/quiz", changeFrequency: "monthly", priority: 0.86 },
  { path: "/audit", changeFrequency: "monthly", priority: 0.9 },
  { path: "/mistakes", changeFrequency: "monthly", priority: 0.82 },
  { path: "/fivem-server-cost", changeFrequency: "monthly", priority: 0.82 },
  { path: "/checkup", changeFrequency: "monthly", priority: 0.88 },
  { path: "/server-xray", changeFrequency: "weekly", priority: 0.88 },
  // /library removed (2026-07-23): DB-driven page with zero published
  // resources — an orphan thin page. It stays live + publicly loadable
  // (PUBLIC_PAGE_PATHS above) and is never emitted in the sitemap.
  // Correction (2026-07-26): the noindex comes from an inline conditional in
  // (marketing)/library/page.tsx (`publishedResources === 0`), NOT from
  // pageRobots — pageRobots cannot noindex anything, it only LIFTS the
  // [locale] layout's blanket noindex for registered locales. Note the page
  // therefore un-noindexes itself the moment one resource publishes, while
  // staying absent from the sitemap.
  { path: "/for/server-owners", changeFrequency: "monthly", priority: 0.84 },
  { path: "/for/developers", changeFrequency: "monthly", priority: 0.84 },
  { path: "/hire-fivem-developer", changeFrequency: "monthly", priority: 0.82 },
  { path: "/fivem-server-for-sale", changeFrequency: "monthly", priority: 0.72 },
  { path: "/services", changeFrequency: "weekly", priority: 0.84 },
  // Digital catalog page (2026-07-20 storefront redesign): guides/courses/
  // bundles moved off /services onto their own indexable page. Public access
  // already covered by the "/services" prefix entry above.
  { path: "/services/digital", changeFrequency: "weekly", priority: 0.78 },
  { path: "/quasar-store-vs-custom-fivem-scripts", changeFrequency: "monthly", priority: 0.74 },
  { path: "/custom-fivem-scripts", changeFrequency: "monthly", priority: 0.82 },
  { path: "/learn-fivem", changeFrequency: "monthly", priority: 0.8 },
  { path: "/best-fivem-scripts", changeFrequency: "monthly", priority: 0.72 },
  { path: "/resources", changeFrequency: "monthly", priority: 0.72 },
  { path: "/apply", changeFrequency: "monthly", priority: 0.68 },
  { path: "/compare", changeFrequency: "monthly", priority: 0.74 },
  { path: "/compare/youtube", changeFrequency: "monthly", priority: 0.72 },
  { path: "/compare/udemy", changeFrequency: "monthly", priority: 0.7 },
  { path: "/compare/freelancers", changeFrequency: "monthly", priority: 0.7 },
  { path: "/compare/discord", changeFrequency: "monthly", priority: 0.7 },
  { path: "/compare/cfx-marketplace", changeFrequency: "monthly", priority: 0.72 },
  { path: "/blog", changeFrequency: "weekly", priority: 0.68 },
  { path: "/learn", changeFrequency: "weekly", priority: 0.9 },
  { path: "/school", changeFrequency: "weekly", priority: 0.82 },
  { path: "/school/track/server", changeFrequency: "monthly", priority: 0.76 },
  { path: "/school/track/scripts", changeFrequency: "monthly", priority: 0.76 },
  // /about/fivemcoach was consolidated into /facts (2026-07-17), then /facts
  // itself was folded into /company-information (2026-07-23): all three were
  // overlapping entity pages; the retired routes now 301 (LEGACY_PAGE_PATHS).
  { path: "/about", changeFrequency: "monthly", priority: 0.75 },
  { path: "/company-information", changeFrequency: "monthly", priority: 0.75 },
  { path: "/partners", changeFrequency: "monthly", priority: 0.65 },
  { path: "/authors/kishi", changeFrequency: "monthly", priority: 0.55 },
  { path: "/pricing", changeFrequency: "monthly", priority: 0.85 },
  { path: "/start-here", changeFrequency: "monthly", priority: 0.8 },
  { path: "/tools", changeFrequency: "weekly", priority: 0.78 },
  { path: "/launch-checklist", changeFrequency: "monthly", priority: 0.8 },
  { path: "/affiliates", changeFrequency: "monthly", priority: 0.5 },
  { path: "/contact", changeFrequency: "yearly", priority: 0.5 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.2 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.2 },
  { path: "/refund", changeFrequency: "yearly", priority: 0.2 },
  // /eula is public (PUBLIC_PAGE_PATHS), 200 for crawlers, and self-canonical
  // but was absent here — Google indexed it undeclared. Declare it like the
  // other legal pages so the sitemap matches what is indexable.
  { path: "/eula", changeFrequency: "yearly", priority: 0.2 },
];

