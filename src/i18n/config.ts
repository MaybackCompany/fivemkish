/**
 * FiveM Coach by Quasar — i18n + currency config.
 *
 * Source of truth for locales, RTL flags, country→locale and country→currency
 * maps, and Stripe currency_options targets. Imported by middleware, pricing
 * matrix, Price component, and setup scripts.
 */

/**
 * Supported locales. Cut 9 -> 5 on 2026-07-26.
 *
 * ru/nl/hu/ar were removed. They carried ~34 genuinely translated strings each
 * out of ~1320, so every page under those prefixes rendered a mixed-language
 * document (deepMerge in i18n/request.ts fills the rest from English), and /ar
 * additionally rendered English laid out right-to-left. COUNTRY_LOCALE was
 * actively routing all of RU/CIS and the Arabic-speaking Gulf and North Africa
 * at them. None was ever registered in LOCALIZED_PATHS, so none was indexed;
 * deleting them removes a broken experience, not traffic.
 *
 * Their retired URL prefixes 301 to /en via RETIRED_LOCALE_PREFIXES
 * (lib/legacy-redirects.ts) — without that they would 404, because next-intl
 * treats an unknown first segment as a path.
 *
 * Adding a locale back means: message file + COUNTRY_LOCALE rows + real copy,
 * and it only becomes crawlable once registered in LOCALIZED_PATHS.
 *
 * NOTE: currency support is INDEPENDENT of locale support. RUB/HUF/SAR and the
 * rest stay in COUNTRY_CURRENCY and CURRENCY_META below — a Russian buyer still
 * pays in RUB, they just read the site in English.
 */
export const LOCALES = ["en", "es", "fr", "de", "pt-BR"] as const;

export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

/**
 * URL path prefix for a locale under localePrefix "as-needed" (2026-08-10):
 * "" for the default locale (en lives at the bare path — https://fivemcoach.com/),
 * "/es" | "/fr" | ... for everything else. EVERY internal URL builder
 * (proxy redirect targets, canonicals/hreflang, sitemap, auth pages, checkout
 * return URLs, member nav) must go through this one seam so the URL space
 * cannot drift per-builder. A "/en"-prefixed URL is a 308 redirect, never a
 * destination.
 */
export function localePathPrefix(locale: Locale | string): string {
  return locale === DEFAULT_LOCALE ? "" : `/${locale}`;
}

/**
 * Map the retired default-locale URL space onto the as-needed canonical path.
 * Only `/en` and `/en/*` are stripped; live non-default locale prefixes remain.
 */
export function stripDefaultLocalePrefix(pathname: string): string {
  if (pathname === `/${DEFAULT_LOCALE}`) return "/";
  if (pathname.startsWith(`/${DEFAULT_LOCALE}/`)) {
    return pathname.slice(DEFAULT_LOCALE.length + 1);
  }
  return pathname;
}

export interface LocaleMeta {
  label: string;
  nativeLabel: string;
  flag: string;
  rtl: boolean;
  intlLocale: string;
  stripeLocale: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en:      { label: "English",    nativeLabel: "English",    flag: "🇺🇸", rtl: false, intlLocale: "en-US", stripeLocale: "en" },
  es:      { label: "Spanish",    nativeLabel: "Español",    flag: "🇪🇸", rtl: false, intlLocale: "es-ES", stripeLocale: "es" },
  fr:      { label: "French",     nativeLabel: "Français",   flag: "🇫🇷", rtl: false, intlLocale: "fr-FR", stripeLocale: "fr" },
  de:      { label: "German",     nativeLabel: "Deutsch",    flag: "🇩🇪", rtl: false, intlLocale: "de-DE", stripeLocale: "de" },
  "pt-BR": { label: "Portuguese", nativeLabel: "Português",  flag: "🇧🇷", rtl: false, intlLocale: "pt-BR", stripeLocale: "pt-BR" },
};

/**
 * No current locale is RTL (ar was removed in the 2026-07-26 cut), so this is
 * always false today. Kept, along with its LocaleSync consumer, because the
 * mechanism is two lines and re-deriving it when an RTL locale is added back is
 * strictly more work than leaving it. Note that adding one needs more than a
 * flag: the <html dir> currently flips in a post-hydration effect, and no
 * systematic logical-property audit has been done.
 */
export const isRtl = (l: Locale): boolean => LOCALE_META[l].rtl;

/* ─── Country → Locale ────────────────────────────────────────────────
 * ISO-3166-1 alpha-2. Covers the 60+ countries where we expect meaningful
 * traffic. Unknowns fall to DEFAULT_LOCALE ("en").
 */
export const COUNTRY_LOCALE: Record<string, Locale> = {
  // English
  US: "en", GB: "en", IE: "en", AU: "en", NZ: "en", CA: "en", ZA: "en",
  IN: "en", SG: "en", PH: "en", NG: "en", KE: "en", MY: "en", HK: "en",
  // Spanish
  ES: "es", MX: "es", AR: "es", CL: "es", CO: "es", PE: "es", VE: "es",
  UY: "es", PY: "es", BO: "es", EC: "es", CR: "es", GT: "es", HN: "es",
  NI: "es", PA: "es", SV: "es", DO: "es", CU: "es", PR: "es",
  // French
  FR: "fr", BE: "fr", LU: "fr", MC: "fr", CH: "fr", CI: "fr", SN: "fr",
  CM: "fr", DZ: "fr", TN: "fr", MA: "fr",
  // German
  DE: "de", AT: "de", LI: "de",
  // Portuguese (BR variant default)
  BR: "pt-BR", PT: "pt-BR", AO: "pt-BR", MZ: "pt-BR",
  // Removed 2026-07-26 with the ru/nl/hu/ar locales: RU BY KZ KG UZ TJ MD ->
  // ru, NL SR -> nl, HU -> hu, and SA AE EG IQ JO KW LB LY OM QA SY YE BH PS
  // SD -> ar. Those countries now fall through to DEFAULT_LOCALE ("en") in
  // proxy.ts, which is what they were effectively getting anyway — the pages
  // rendered ~97% English. Their CURRENCIES are unaffected (see
  // COUNTRY_CURRENCY below: RU still gets RUB, SA still gets SAR).
};

/* ─── Country → Currency ──────────────────────────────────────────────
 * Tier-1 explicits = currencies we pre-write currency_options for in Stripe.
 * Tail entries seed the cookie; Stripe Adaptive Pricing does the FX at checkout.
 */
export type Currency = string; // 3-letter ISO-4217

export const COUNTRY_CURRENCY: Record<string, Currency> = {
  // USD
  US: "USD", EC: "USD", SV: "USD", PA: "USD", PR: "USD",
  // EUR (Eurozone members only)
  DE: "EUR", FR: "EUR", IT: "EUR", ES: "EUR", NL: "EUR", BE: "EUR", AT: "EUR",
  IE: "EUR", PT: "EUR", FI: "EUR", GR: "EUR", LU: "EUR", SK: "EUR", SI: "EUR",
  EE: "EUR", LV: "EUR", LT: "EUR", CY: "EUR", MT: "EUR", MC: "EUR", HR: "EUR",
  // Tier-1 explicits
  GB: "GBP", CA: "CAD", AU: "AUD", BR: "BRL", MX: "MXN", IN: "INR", PL: "PLN",
  AE: "AED", MA: "MAD", UA: "UAH", HU: "HUF",
  // Adaptive Pricing tail (cookie only; Stripe handles conversion)
  CH: "CHF", SE: "SEK", NO: "NOK", DK: "DKK", CZ: "CZK", RO: "RON", BG: "BGN",
  TR: "TRY", RU: "RUB", KZ: "KZT", ZA: "ZAR", NG: "NGN", KE: "KES", EG: "EGP",
  SA: "SAR", QA: "QAR", KW: "KWD", SG: "SGD", HK: "HKD", TW: "TWD", KR: "KRW",
  JP: "JPY", TH: "THB", ID: "IDR", PH: "PHP", VN: "VND", MY: "MYR", NZ: "NZD",
  IL: "ILS", AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN",
};

/* ─── Tier-1 currencies (written to Stripe currency_options) ─────────── */
export const TIER1_CURRENCIES = [
  "USD", "EUR", "GBP", "CAD", "AUD", "BRL", "MXN", "INR",
  "PLN", "AED", "MAD", "UAH", "HUF",
] as const;

export type Tier1Currency = (typeof TIER1_CURRENCIES)[number];

export const isTier1Currency = (c: string): c is Tier1Currency =>
  (TIER1_CURRENCIES as readonly string[]).includes(c);

/* ─── Currency formatting metadata ────────────────────────────────────
 * `zeroDecimal` mirrors Stripe's zero-decimal list: amounts are whole
 * units (HUF 3499 = 3,499 forints), NOT minor units.
 */
export interface CurrencyMeta {
  symbol: string;
  zeroDecimal: boolean;
  locale: string;
}

export const CURRENCY_META: Record<string, CurrencyMeta> = {
  USD: { symbol: "$",    zeroDecimal: false, locale: "en-US" },
  EUR: { symbol: "€",    zeroDecimal: false, locale: "de-DE" },
  GBP: { symbol: "£",    zeroDecimal: false, locale: "en-GB" },
  CAD: { symbol: "CA$",  zeroDecimal: false, locale: "en-CA" },
  AUD: { symbol: "A$",   zeroDecimal: false, locale: "en-AU" },
  BRL: { symbol: "R$",   zeroDecimal: false, locale: "pt-BR" },
  MXN: { symbol: "MX$",  zeroDecimal: false, locale: "es-MX" },
  INR: { symbol: "₹",    zeroDecimal: false, locale: "en-IN" },
  PLN: { symbol: "zł",   zeroDecimal: false, locale: "pl-PL" },
  AED: { symbol: "د.إ",  zeroDecimal: false, locale: "ar-AE" },
  MAD: { symbol: "د.م.", zeroDecimal: false, locale: "ar-MA" },
  UAH: { symbol: "₴",    zeroDecimal: false, locale: "uk-UA" },
  HUF: { symbol: "Ft",   zeroDecimal: true,  locale: "hu-HU" },
};

/* ─── Stripe zero-decimal currencies ──────────────────────────────────
 * Canonical list from Stripe docs. Amounts are passed in whole units.
 */
export const ZERO_DECIMAL_CURRENCIES = new Set([
  "BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG",
  "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF", "HUF",
]);

export const isZeroDecimal = (c: string): boolean =>
  ZERO_DECIMAL_CURRENCIES.has(c.toUpperCase());

/* ─── Cookie names (single source of truth) ──────────────────────────── */
export const COOKIE_LOCALE = "qu_locale";
export const COOKIE_CURRENCY = "qu_currency";
// Tracks whether the currency cookie came from geo-auto-detection ("auto")
// or an explicit user pick ("user"). Auto-sourced cookies are refreshed on
// every request if the country-mapped currency no longer matches.
export const COOKIE_CURRENCY_SOURCE = "qu_currency_src";
export type CurrencySource = "auto" | "user";
export const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

/* ─── Currencies the UI exposes for selection ────────────────────────
 * Full tier-1 list. Tail currencies are supported at checkout via
 * Adaptive Pricing but not offered for selection (would be 130+ entries).
 * The live control is the inline toggle in landing-v2/pricing/FcPricing.tsx;
 * there is no CurrencySwitcher/CurrencyPicker component (older comments here
 * referenced one that was never built).
 */
export const SUPPORTED_DISPLAY_CURRENCIES: readonly Currency[] = TIER1_CURRENCIES;

/* ─── Geo-gated currencies ────────────────────────────────────────────
 * These currencies carry PPP-adjusted prices (roughly -50% vs FX rate)
 * and are ONLY available when the buyer's detected country matches.
 * Prevents arbitrage where a buyer in a high-income country switches
 * the currency selector to INR/BRL/etc. to pay the discounted amount.
 *
 * Auto-applied by middleware via geo; any stale cookie pointing at a
 * gated currency from a non-matching country is reset to the country's
 * default (or USD if unknown). Any currency control must hide gated entries
 * for non-matching users via isCurrencyAllowedForCountry below.
 */
export const GEO_GATED_CURRENCIES: Record<string, readonly string[]> = {
  INR: ["IN"],
  BRL: ["BR"],
  MXN: ["MX"],
  MAD: ["MA"],
  UAH: ["UA"],
  HUF: ["HU"],
};

export function isCurrencyAllowedForCountry(
  currency: string,
  country: string | null | undefined,
): boolean {
  const allowed = GEO_GATED_CURRENCIES[currency.toUpperCase()];
  if (!allowed) return true;
  return country != null && allowed.includes(country.toUpperCase());
}

