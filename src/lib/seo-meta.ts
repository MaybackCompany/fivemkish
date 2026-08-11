// Shared metadata helpers for marketing/SEO pages.
//
// The recurring bug this fixes: page-level `alternates` REPLACES the layout's,
// so any page that set only `canonical` silently dropped its hreflang links
// despite 9 indexed locale variants. Every indexable page should build its
// alternates through `pageAlternates()` so canonical + hreflang always travel
// together and always point at the same host.

import type { Metadata } from "next";
import { DEFAULT_LOCALE, LOCALE_META, LOCALES, localePathPrefix, type Locale } from "@/i18n/config";
import { buildBreadcrumb, buildFaqPage, buildWebPage } from "@/lib/jsonld";
import { liveLocalesForPath, type LocalizedPath } from "@/lib/public-routes";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

/**
 * Single canonical OpenGraph / Twitter share image for the whole site. Every
 * page's og:image resolves to this unless an explicit per-item image is set
 * (e.g. an admin-authored blog ogImage). Replaces the per-page generated /og
 * cards + /og-image.jpg so social / Slack / Discord previews are consistent.
 */
// Self-hosted (was r2.fivemanage.com — third-party infrastructure we do not
// control; if that object expired, every share card sitewide broke silently).
// The asset is the same 1200x630 card, copied to public/og/.
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og/default-card.jpg`;

/** Standard og/twitter image array (1200×630) for the canonical share image. */
export function defaultOgImages(alt = "FiveM Coach") {
  return [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt }];
}

/**
 * Robots directive for authed / member-only pages. These sit behind the
 * middleware auth-wall (src/proxy.ts) and are already disallowed in robots.txt;
 * this is the page-level belt-and-suspenders so any URL that does get fetched
 * is still excluded from the index and from AI snippets.
 */
export const NOINDEX_ROBOTS: NonNullable<Metadata["robots"]> = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: { index: false, follow: false },
};

function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

export function normalizeLocale(value: string): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/**
 * Absolute URL for a locale path. `path` starts with "/" or is "".
 * localePrefix "as-needed" (2026-08-10): en emits NO prefix — the English URL
 * space is https://fivemcoach.com/... and "/en/..." is a 308 redirect.
 *
 * "/" must collapse (en root -> `${SITE_URL}/`, es root -> `${SITE_URL}/es`):
 * a trailing-slash locale root like "/es/" is a 308 to "/es"
 * (trailingSlash: false), and a canonical/hreflang that points at a redirect
 * de-indexes the page (GSC 2026-08-09: /en was "Alternate page with proper
 * canonical tag" pointing at the redirecting /en/).
 */
export function localeUrl(locale: string, path: string): string {
  const suffix = path === "/" ? "" : path;
  const url = `${SITE_URL}${localePathPrefix(normalizeLocale(locale))}${suffix}`;
  // The en homepage would otherwise collapse to the bare origin with no path.
  return url === SITE_URL ? `${SITE_URL}/` : url;
}

/**
 * Locale-aware WebPage JSON-LD for a route in LOCALIZED_PATHS.
 *
 * The site-level #website node deliberately stays English because it has one
 * stable @id across the whole site. Each translated URL therefore needs its
 * own #webpage node carrying the requested locale. For a supported but
 * unregistered locale (for example /de/pricing), use the English canonical
 * and language because that URL still serves the English fallback and is
 * collapsed for crawlers.
 */
export function localizedWebPageJsonLd(
  locale: string,
  path: LocalizedPath,
  name: string,
  speakableSelectors: readonly string[],
) {
  const normalized = normalizeLocale(locale);
  const schemaLocale =
    normalized === DEFAULT_LOCALE || liveLocalesForPath(path).includes(normalized)
      ? normalized
      : DEFAULT_LOCALE;
  const url = localeUrl(schemaLocale, path);

  return buildWebPage({
    id: `${url}#webpage`,
    url,
    name,
    isPartOfId: `${SITE_URL}/#website`,
    aboutId: `${SITE_URL}/#organization`,
    inLanguage:
      schemaLocale === DEFAULT_LOCALE ? "en" : LOCALE_META[schemaLocale].intlLocale,
    speakableSelectors,
  });
}

/**
 * Canonical + full hreflang map for one logical page.
 * Usage in generateMetadata: `alternates: pageAlternates(locale, "/learn")`.
 *
 * Default posture: every locale prefix serves the SAME English content, so all
 * variants consolidate onto the en canonical and advertise only en + x-default
 * (prevents duplicate-content/canonical-split across /es /de /fr ...).
 *
 * Multilingual (plan 2026-07-12): once a path has REAL translations registered
 * in LOCALIZED_PATHS (public-routes.ts), it advertises the full reciprocal
 * hreflang set (en + each live locale + x-default=en), and a request in a live
 * locale self-canonicalizes. Requests in NON-live locales still consolidate to
 * en. Pair with `pageRobots()` so live-locale pages override the [locale]
 * layout's blanket noindex.
 */
export function pageAlternates(locale: string, path: string) {
  const enUrl = localeUrl(DEFAULT_LOCALE, path);
  const live = liveLocalesForPath(path);
  const normalized = normalizeLocale(locale);
  const isLive = normalized !== DEFAULT_LOCALE && live.includes(normalized);

  const languages: Record<string, string> = {
    [LOCALE_META[DEFAULT_LOCALE].intlLocale]: enUrl,
  };
  for (const l of live) {
    if (isLocale(l)) languages[LOCALE_META[l].intlLocale] = localeUrl(l, path);
  }
  languages["x-default"] = enUrl;

  return {
    canonical: isLive ? localeUrl(normalized, path) : enUrl,
    languages,
  };
}

/**
 * Page-level robots for localized pages. The [locale] layout noindexes every
 * non-en locale (thin duplicates); a page whose path+locale is registered in
 * LOCALIZED_PATHS must override that with an explicit index directive, because
 * layouts cannot see the pathname. Returns undefined for en (layout already
 * leaves en indexable) and for non-live locales (keep the layout's noindex).
 * Usage: `robots: pageRobots(locale, "/custom-fivem-scripts")`.
 */
export function pageRobots(
  locale: string,
  path: string,
): NonNullable<Metadata["robots"]> | undefined {
  const normalized = normalizeLocale(locale);
  if (normalized === DEFAULT_LOCALE) return undefined;
  if (!liveLocalesForPath(path).includes(normalized)) return undefined;
  return { index: true, follow: true };
}

/**
 * THE metadata entry point for any path registered in LOCALIZED_PATHS.
 *
 * Why this exists: `LOCALIZED_PATHS` already drives three seams automatically
 * (hreflang via pageAlternates, the sitemap's per-locale rows, and the proxy's
 * crawler locale-collapse exemption) but drove `robots` only by CONVENTION —
 * every localized page had to remember a second, separate `pageRobots()` call.
 * Forget it and you ship the worst possible combination: the locale is
 * advertised in hreflang AND emitted in the sitemap AND exempt from the
 * collapse, while the page itself is still noindexed by the [locale] layout.
 * Crawlers are invited to a page that tells them to go away.
 *
 * Returning both together makes that state unrepresentable. Spreading the
 * result is byte-identical to the previous two-call form on every page that
 * was already correct, because `pageRobots` returns undefined for `en` and for
 * unregistered locales, and an undefined `robots` key is dropped by Next.
 *
 *   export async function generateMetadata({ params }) {
 *     const locale = normalizeLocale((await params).locale);
 *     return { title, description, ...localizedPageMetadata(locale, "/pricing") };
 *   }
 *
 * `pageAlternates` stays exported and is still correct on its own for the ~50
 * EN-only pages — those are not localized and must NOT gain a robots override.
 */
export function localizedPageMetadata(
  locale: string,
  path: string,
): Pick<Metadata, "alternates" | "robots"> {
  return {
    alternates: pageAlternates(locale, path),
    robots: pageRobots(locale, path),
  };
}

/**
 * BreadcrumbList JSON-LD for a trail of {name, path} items (paths locale-relative).
 * Resolves each path to an absolute locale URL, then delegates construction to
 * the typed `buildBreadcrumb` seam (src/lib/jsonld.ts) so there is one
 * BreadcrumbList shape. Emitted bytes are unchanged.
 */
export function breadcrumbJsonLd(locale: string, trail: { name: string; path: string }[]) {
  return buildBreadcrumb(trail.map((item) => ({ name: item.name, item: localeUrl(locale, item.path) })));
}

/**
 * FAQPage JSON-LD from question/answer pairs. Answers must be factual and match
 * on-page copy — never add player-count or income guarantees (project rule).
 * Delegates to the typed `buildFaqPage` seam so `faqJsonLd` and PageFaq share
 * ONE FAQPage construction; emitted bytes are unchanged.
 */
export function faqJsonLd(qas: { q: string; a: string }[]) {
  return buildFaqPage(qas);
}

