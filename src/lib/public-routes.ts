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
// /reset-password, /checkout*, /classroom*, /affiliates/dashboard). Do NOT
// "reconcile" the two lists by removing those overlaps — they are intentional.

import { PUBLIC_PAGE_REGISTRY } from "@/lib/public-page-registry";
import { LOCALES } from "@/i18n/config";
import { INDEXABLE_SCHOOL_LESSON_PATHS } from "@/lib/content-index-policy";
import { LAUNCH_READY_STATIC_SLUGS } from "@/lib/content-launch-policy";
import {
  FIVEM_SERVER_STATISTICS_CANDIDATE,
  FIVEM_SERVER_STATISTICS_SLUG,
  statisticsPublicationAllowsSlug,
  statisticsPublicationContractAllowsSlug,
} from "@/lib/statistics-contract";
import {
  LEGACY_BLOG_SLUGS,
  LEGACY_GONE_PATHS,
  LEGACY_GONE_PREFIXES,
  LEGACY_PAGE_PATHS,
  PRIVATE_OPERATIONAL_PREFIX_REDIRECTS,
  PRIVATE_OPERATIONAL_REDIRECTS,
  RETIRED_LOCALE_PREFIXES,
} from "@/lib/legacy-redirects";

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
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/calendar",
  "/quiz",
  "/audit",
  "/mistakes", // "7 Deadly FiveM Server Mistakes" lead magnet — public, no email to start
  "/checkout",
  "/claim-access", // buyers land here from emails before signing in
  "/booked", // Cal.com post-booking confirmation — anonymous bookers land here (noindex)
  // /build + /build-my-fivem-server 301 to /services (proxy.ts, 2026-07-13 catalog
  // merge). Not listed as servable public pages — the redirect fires first.
  "/services", // public add-on catalog (2026-07-10): anyone can see and buy the
  //          public SKUs; member-only services stay gated inside /api/services.
  //          /services/tickets is explicitly excluded by
  //          AUTH_PRIVATE_PAGE_PREFIXES below because ticket processes stay
  //          authenticated even though the public catalogue shares its prefix.
  // Dedicated X-Ray surface (2026-08-08). Its own short URL because it is named
  // in the Tebex email and the Discord pin, which outlive catalogue renames.
  // /services/server-audit 301s here (legacy-redirects.ts) after 404ing.
  "/server-xray",
  "/apply",
  "/affiliates",
  "/contact",
  "/about",
  "/partners",
  "/careers",
  "/socials",
  "/customer-stories",
  // /store itself 301s to /services (2026-07-20 merge, legacy-redirects.ts),
  // but this PREFIX entry must stay: it un-walls the /store/[slug] product
  // detail pages, which remain live as the canonical PDP route.
  "/store",
  "/blog",
  "/product",
  "/solutions",
  "/for/",
  "/plans",
  "/terms",
  "/privacy",
  "/refund",
  "/eula",
  "/checkup",
  "/sample-audit",
  "/authors", // E-E-A-T author bio pages (e.g. /authors/kishi)
  "/school", // FiveM School: hub + track + lesson pages self-gate (locked-visible
  //            / first-section preview / free first-module lessons) instead of
  //            redirecting, so the school is crawlable. The /school/* kit pages
  //            (toolbox, cheatsheets, …) keep their own requireSchoolMember gate.
  "/classroom", // course [slug] pages self-gate server-side: members get the
  //               player only when hasAccess, everyone else gets a crawlable
  //               preview + purchase CTA (Course JSON-LD, sr-only outline);
  //               unpublished 404s; the catalog still gates via viewerGateOrSignIn.
];

// Prefixes that sit below a public parent but are still authenticated product
// surfaces. Keep this list narrowly scoped: /affiliates/dashboard is omitted on
// purpose because its page owns the approved anonymous redirect to /affiliates.
const AUTH_PRIVATE_PAGE_PREFIXES: readonly string[] = ["/services/tickets"];

// Public content pages with no per-user data (no pricing/personalization). For
// anonymous visitors we strip Set-Cookie on these so Cloudflare can edge-cache
// the HTML (a single Set-Cookie forces Cf-Cache: BYPASS). Pricing, store,
// checkout, school (auth-varying) and the landing page are intentionally absent.
// The proxy matches with p.startsWith(c) after stripping the locale; STRINGS
// are load-bearing, order is not. Preserved verbatim from proxy.ts.
export const CACHEABLE_CONTENT_PREFIXES: readonly string[] = [
  "/affiliates",
  "/blog",
  "/product",
  "/solutions",
  "/contact",
  "/about",
  "/partners",
  "/careers",
  "/socials",
  "/customer-stories",
  "/authors",
  "/for/",
  "/plans",
  "/mistakes",
  "/sample-audit",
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
// Clean launch is English-first. Add a path only after that page has a complete,
// human-reviewed translation with equivalent offer and evidence content.
export const LOCALIZED_PATHS = {} satisfies Readonly<Record<string, readonly string[]>>;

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
export const LOCALIZED_ROUTE_FILES: Record<LocalizedPath, string> = {};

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
  if (
    AUTH_PRIVATE_PAGE_PREFIXES.some(
      (path) => unprefixed === path || unprefixed.startsWith(`${path}/`),
    )
  ) {
    return false;
  }

  return PUBLIC_PAGE_PATHS.some((path) => matchesRoutePrefix(unprefixed, path));
}

/** Match an exact route or one of its descendants, never a lookalike segment. */
export function matchesRoutePrefix(pathname: string, prefix: string): boolean {
  if (prefix === "/") return pathname === "/";
  const base = prefix.replace(/\/+$/, "");
  return pathname === base || pathname.startsWith(`${base}/`);
}

// ---------------------------------------------------------------------------
// INDEX gating (consumed by src/app/robots.ts)
// ---------------------------------------------------------------------------

// Private routes that must stay out of every index (search + AI). These
// either need auth or represent transactional funnels whose indexed copies
// would pollute results. Consumed by indexnow.ts (URL exclusion) and, via
// ROBOTS_BLOCKED_PATHS below, by robots.ts.
// NOTE: some entries here intentionally overlap PUBLIC_PAGE_PATHS above
// (/calendar, /forgot-password, /reset-password, /checkout*, /classroom*,
// /affiliates/dashboard) — those pages are publicly LOADABLE but must not be
// INDEXED. That overlap is by design; see the header note.
export const PRIVATE_PATHS: readonly string[] = [
  "/admin*",
  "/account*",
  "/affiliates/dashboard*",
  "/api*",
  "/billing*",
  "/booked",
  "/calendar",
  "/checkout*",
  "/claim-access*",
  "/classroom*",
  "/dashboard*",
  "/forgot-password*",
  "/apply",
  "/audit",
  "/checkup",
  "/login*",
  "/onboarding*",
  "/quiz",
  "/server-xray",
  "/sign-in*",
  "/sign-up*",
  "/school/cheatsheets*",
  "/school/expansion*",
  "/school/guides*",
  "/school/resources*",
  "/school/server*",
  "/school/starter-kit*",
  "/school/templates*",
  "/school/toolbox*",
  "/school/track*",
  "/store/*",
  "/receipts*",
  "/reset-password*",
  // /services is public + indexable since 2026-07-10 (add-on catalog); only the
  // member ticket area stays out of the index.
  "/services/tickets*",
  "/settings*",
  "/share-your-win",
  "/team*",
  "/toolkit*",
];

// The subset of PRIVATE_PATHS that robots.txt HARD-BLOCKS. Under localePrefix
// "always" the unprefixed disallow rules were left-anchored no-ops against the
// /en-prefixed URL space — decorative by design. localePrefix "as-needed"
// (2026-08-10) made them ENFORCED against live URLs, so the list had to split:
//
//  - Hard blocks (below): auth-walled surfaces where the proxy crawler-404s
//    anyway — blocking saves crawl budget and nothing indexable lives there.
//  - Deliberately NOT blocked (rest of PRIVATE_PATHS): publicly-loadable
//    pages whose exclusion is meta noindex (/checkout*, /calendar, /booked,
//    /forgot-password, /reset-password, /share-your-win) — a robots block
//    would HIDE the noindex from Google; redirects (/login, /receipts) that
//    crawlers must be able to follow; and /classroom* previews which remain
//    publicly loadable but are explicitly noindex.
export const ROBOTS_BLOCKED_PATHS: readonly string[] = [
  "/admin*",
  "/account*",
  "/affiliates/dashboard*",
  "/api*",
  "/billing*",
  "/dashboard*",
  "/onboarding*",
  "/services/tickets*",
  "/settings*",
  "/team*",
  "/toolkit*",
];

/**
 * Match one locale-stripped pathname against a registry pattern. A trailing
 * `*` means prefix match; every other pattern is exact. Keeping this matcher
 * beside the data prevents middleware, IndexNow, and tests from implementing
 * subtly different glob semantics.
 */
export function matchesRoutePattern(pathname: string, pattern: string): boolean {
  return pattern.endsWith("*")
    ? matchesRoutePrefix(pathname, pattern.slice(0, -1))
    : pathname === pattern;
}

/** True when a locale-stripped route must never be indexed. */
export function isNoindexRoutePath(pathname: string): boolean {
  return PRIVATE_PATHS.some((pattern) => matchesRoutePattern(pathname, pattern));
}

/** True when robots.txt may safely hard-block the route. */
export function isRobotsBlockedPath(pathname: string): boolean {
  return ROBOTS_BLOCKED_PATHS.some((pattern) =>
    matchesRoutePattern(pathname, pattern),
  );
}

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

// The static-page list the sitemap emits. Dynamic published blog entries are
// computed in sitemap.ts; operational and retired marketing routes stay out.
// This is the explicit indexable acquisition graph. Some entries are concrete
// children of broader auth-public prefixes such as /for/ and /authors. The
// build guard asserts every path here
// is (a) auth-public via isPublicPagePath and (b) not disallowed by robots.
export const STATIC_SITEMAP_PAGES: readonly StaticSitemapPage[] = PUBLIC_PAGE_REGISTRY
  .filter(
    (page) =>
      page.disposition === "index" &&
      page.sitemap &&
      resolveRouteDisposition(page.path).disposition === "index",
  )
  .map((page) => ({
    path: page.path === "/" ? "" : page.path,
    changeFrequency: page.sitemap!.changeFrequency,
    priority: page.sitemap!.priority,
  }));

/**
 * Canonical index allowlist for direct/manual URL decisions.
 *
 * Dynamic blog posts are indexable after their publication layer approves
 * them. Category and author archives are intentionally omitted here because
 * sitemap.ts must first verify that they are substantive, non-thin archives.
 */
export function isIndexableAcquisitionPath(pathname: string): boolean {
  const normalized = pathname === "" ? "/" : pathname.replace(/\/+$/, "") || "/";
  return resolveRouteDisposition(normalized).disposition === "index";
}

export type CanonicalRouteDisposition =
  | "index"
  | "noindex"
  | "private"
  | "redirect"
  | "gone"
  | "unknown";

export interface CanonicalRouteResolution {
  disposition: CanonicalRouteDisposition;
  redirectTarget?: string;
  redirectKind?: "public-acquisition" | "private-operational";
}

export interface CanonicalRouteContext {
  indexEvidence?: "approved-dynamic-blog" | "qualified-category-archive";
}

function normalizedRoutePath(pathname: string): string {
  const path = pathname.split(/[?#]/, 1)[0] || "/";
  return path === "/" ? path : path.replace(/\/+$/, "") || "/";
}

/**
 * One authoritative route disposition assembled from the public-page,
 * anonymous/noindex, private, redirect, and gone registries.
 */
export function resolveRouteDisposition(
  pathname: string,
  context: CanonicalRouteContext = {},
): CanonicalRouteResolution {
  const path = normalizedRoutePath(pathname);
  const legacyBlogSlug = path.startsWith("/blog/")
    ? path.slice("/blog/".length)
    : undefined;
  const legacyBlogTarget = legacyBlogSlug &&
    Object.prototype.hasOwnProperty.call(LEGACY_BLOG_SLUGS, legacyBlogSlug)
    ? LEGACY_BLOG_SLUGS[legacyBlogSlug]
    : undefined;
  const publicRedirectTarget = LEGACY_PAGE_PATHS[path] ??
    (legacyBlogTarget ? `/blog/${legacyBlogTarget}` : undefined);
  if (publicRedirectTarget) {
    return {
      disposition: "redirect",
      redirectTarget: publicRedirectTarget,
      redirectKind: "public-acquisition",
    };
  }

  const privateRedirectTarget = PRIVATE_OPERATIONAL_REDIRECTS[path];
  if (privateRedirectTarget) {
    return {
      disposition: "redirect",
      redirectTarget: privateRedirectTarget,
      redirectKind: "private-operational",
    };
  }
  for (const { sourcePrefix, targetPrefix, preserveSuffix = true } of PRIVATE_OPERATIONAL_PREFIX_REDIRECTS) {
    if (path.startsWith(sourcePrefix) && path.length > sourcePrefix.length) {
      return {
        disposition: "redirect",
        redirectTarget: preserveSuffix
          ? `${targetPrefix}${path.slice(sourcePrefix.length)}`
          : targetPrefix,
        redirectKind: "private-operational",
      };
    }
  }

  if (
    LEGACY_GONE_PATHS.has(path) ||
    LEGACY_GONE_PREFIXES.some((prefix) => path.startsWith(prefix))
  ) {
    return { disposition: "gone" };
  }

  const publicRecord = PUBLIC_PAGE_REGISTRY.find((page) => page.path === path);
  if (publicRecord) return { disposition: publicRecord.disposition };
  if (INDEXABLE_SCHOOL_LESSON_PATHS.includes(path)) {
    return { disposition: "index" };
  }
  if (
    context.indexEvidence === "qualified-category-archive" &&
    /^\/blog\/category\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(path)
  ) {
    return { disposition: "index" };
  }
  if (["/blog/authors", "/blog/category", "/blog/tag"].includes(path)) {
    return { disposition: "noindex" };
  }
  const blogSlug = path.match(/^\/blog\/([^/]+)$/)?.[1];
  if (blogSlug) {
    if (
      (blogSlug === FIVEM_SERVER_STATISTICS_SLUG &&
        !statisticsPublicationContractAllowsSlug(
          blogSlug,
          FIVEM_SERVER_STATISTICS_CANDIDATE,
        )) ||
      (blogSlug !== FIVEM_SERVER_STATISTICS_SLUG &&
        !statisticsPublicationAllowsSlug(blogSlug))
    ) {
      return { disposition: "noindex" };
    }
    return {
      disposition:
        LAUNCH_READY_STATIC_SLUGS.has(blogSlug) ||
        context.indexEvidence === "approved-dynamic-blog"
          ? "index"
          : "noindex",
    };
  }

  if (isNoindexRoutePath(path)) {
    return { disposition: isPublicPagePath(path) ? "noindex" : "private" };
  }
  if (isPublicPagePath(path)) return { disposition: "noindex" };
  return { disposition: "unknown" };
}

export type LegacyRequestResolution =
  | { disposition: "redirect"; location: string; status: 301 }
  | { disposition: "gone" };

function appendSearch(target: string, search: string): string {
  if (!search) return target;
  const normalizedSearch = search.startsWith("?") ? search : `?${search}`;
  const hashAt = target.indexOf("#");
  return hashAt === -1
    ? `${target}${normalizedSearch}`
    : `${target.slice(0, hashAt)}${normalizedSearch}${target.slice(hashAt)}`;
}

/** Resolve recognized localized legacy URLs before generic locale stripping. */
export function resolveLegacyRequest(
  pathname: string,
  search = "",
): LegacyRequestResolution | undefined {
  const path = normalizedRoutePath(pathname);
  const localeSegment = path.split("/")[1] ?? "";
  const hasKnownLocale =
    (LOCALES as readonly string[]).includes(localeSegment) ||
    RETIRED_LOCALE_PREFIXES.has(localeSegment);
  const unprefixed = hasKnownLocale
    ? path.slice(localeSegment.length + 1) || "/"
    : path;
  const resolution = resolveRouteDisposition(unprefixed);

  if (resolution.disposition === "gone") return { disposition: "gone" };
  if (resolution.disposition !== "redirect" || !resolution.redirectTarget) {
    return undefined;
  }

  const privateLocalePrefix =
    resolution.redirectKind === "private-operational" &&
    (LOCALES as readonly string[]).includes(localeSegment) &&
    localeSegment !== "en"
      ? `/${localeSegment}`
      : "";
  return {
    disposition: "redirect",
    location: appendSearch(`${privateLocalePrefix}${resolution.redirectTarget}`, search),
    status: 301,
  };
}
