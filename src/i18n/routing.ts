import { defineRouting } from "next-intl/routing";
import { LOCALES, DEFAULT_LOCALE } from "./config";

/**
 * next-intl routing config. `localePrefix: "as-needed"` (2026-08-10, SEO
 * migration): the default locale lives at the BARE path — https://fivemcoach.com/
 * serves the English homepage as a 200 to every visitor and every crawler.
 * Non-default locales keep their prefix (/es/about, /fr/pricing).
 *
 * Why: under "always", the apex was a permanent content-free redirect
 * (307 for humans, crawler-special-cased 308) and the entire indexed corpus
 * lived at /en/*. GSC 2026-08-09 showed the homepage as "Alternate page with
 * proper canonical tag" / "Page with redirect" — the brand SERP was dead.
 * Google's i18n guidance wants x-default content served at the root.
 * The old /en/* URL space 308s to the unprefixed twin in proxy.ts
 * (EN_PREFIX map — keep it as long as GSC shows /en impressions).
 *
 * `localeDetection: false` — next-intl resolves the locale PURELY from the URL.
 * With as-needed + detection off, "/" is internally REWRITTEN (not redirected)
 * to the default locale. The locale that `resolveLocaleAndCurrency` computes is
 * a PREFERENCE used for the `qu_locale` cookie and currency — never for
 * choosing the landing prefix. Keep it that way: IP/Accept-Language
 * auto-redirect is a documented Google hazard (crawlers fetch from US IPs).
 * Language selection is advertised via hreflang (pageAlternates) and offered
 * via the LocaleSwitcher instead.
 */
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: "as-needed",
  localeDetection: false,
  // No middleware Link hreflang headers: they advertised ALL routing locales
  // (incl. noindexed stubs like /ru /ar) and contradicted the curated hreflang
  // in pageAlternates() + the sitemap, which only list live translations
  // (LOCALIZED_PATHS). One hreflang source of truth: the page metadata.
  alternateLinks: false,
});

