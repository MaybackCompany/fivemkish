/**
 * GATE-A — multilingual SEO contract checker (MULTILINGUAL-ROLLOUT-PLAN-2026-07-14).
 *
 * For every LOCALIZED_PATHS[path][locale] this asserts the full SEO contract so a
 * registry row can never publish a half-wired localized URL (HR1/HR3/HR5 are prose
 * without this gate — Codex re-review 2026-07-14, new-gap #1):
 *
 *   per live-locale URL:  200 · canonical=self · NOT noindexed · translated
 *                         (title or h1 differs from /en) · hreflang block lists
 *                         en + every live locale + x-default, each alternate 200
 *   per path:             sitemap contains one entry per live locale
 *   per UNregistered loc: crawler-UA request 308s to /en (bot-collapse intact)
 *
 * Usage:
 *   npx tsx scripts/check-i18n-seo.ts                 # checks https://fivemcoach.com
 *   I18N_CHECK_BASE=http://localhost:3001 npx tsx scripts/check-i18n-seo.ts
 *
 * Request base and canonical base are SEPARATE: a production build served on
 * localhost correctly emits https://fivemcoach.com canonicals, so canonical
 * assertions compare against I18N_CANONICAL_BASE (default: the production
 * origin), never against the request origin.
 *
 * Exit 0 = all pairs pass. Exit 1 = one or more failures (blocks deploy).
 */
import { LOCALES, DEFAULT_LOCALE, type Locale } from "../src/i18n/config";
import { LOCALIZED_PATHS } from "../src/lib/public-routes";

const BASE = (process.env.I18N_CHECK_BASE ?? "https://fivemcoach.com").replace(/\/$/, "");
const CANONICAL_BASE = (process.env.I18N_CANONICAL_BASE ?? "https://fivemcoach.com").replace(/\/$/, "");
const GOOGLEBOT =
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const USER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";

type Result = { pair: string; ok: boolean; msgs: string[] };
const results: Result[] = [];

/**
 * Build the on-site URL for a locale + locale-stripped path.
 * localePrefix "as-needed" (2026-08-10): en is unprefixed ("/" => "/",
 * "/pricing" => "/pricing"); other locales keep their prefix.
 */
function urlFor(locale: string, path: string): string {
  if (locale === DEFAULT_LOCALE) {
    return path === "/" ? `${BASE}/` : `${BASE}${path}`;
  }
  const p = path === "/" ? "" : path;
  return `${BASE}/${locale}${p}`;
}

/** Expected canonical for the same page — always on the canonical origin. */
function canonicalFor(locale: string, path: string): string {
  if (locale === DEFAULT_LOCALE) {
    return path === "/" ? `${CANONICAL_BASE}/` : `${CANONICAL_BASE}${path}`;
  }
  const p = path === "/" ? "" : path;
  return `${CANONICAL_BASE}/${locale}${p}`;
}

async function get(url: string, ua = USER_UA) {
  const res = await fetch(url, { headers: { "user-agent": ua }, redirect: "manual" });
  const body = res.status < 300 ? await res.text() : "";
  return { status: res.status, location: res.headers.get("location") ?? "", body };
}

const rx = {
  canonical: /<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i,
  robots: /<meta[^>]+name="robots"[^>]+content="([^"]+)"/i,
  title: /<title[^>]*>([^<]*)<\/title>/i,
  h1: /<h1[^>]*>([\s\S]*?)<\/h1>/i,
};
const pick = (html: string, re: RegExp) => (html.match(re)?.[1] ?? "").trim();
const strip = (s: string) => s.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
function hreflangs(html: string): Set<string> {
  const out = new Set<string>();
  for (const m of html.matchAll(/hreflang="([^"]+)"/gi)) out.add(m[1].toLowerCase());
  return out;
}

async function checkPair(
  path: string,
  liveLocales: readonly string[],
  enHtml: string,
  sitemap: string,
) {
  const enTitle = pick(enHtml, rx.title);
  const enH1 = strip(pick(enHtml, rx.h1));

  // --- registered live locales: must self-canonicalize, index, be translated ---
  for (const loc of liveLocales) {
    const url = urlFor(loc, path);
    const msgs: string[] = [];
    const { status, body } = await get(url);

    if (status !== 200) msgs.push(`status ${status} (want 200)`);
    if (status === 200) {
      const canonical = pick(body, rx.canonical);
      const wantCanonical = canonicalFor(loc, path);
      if (canonical !== wantCanonical)
        msgs.push(`canonical=${canonical || "(none)"} want ${wantCanonical}`);

      const robots = pick(body, rx.robots).toLowerCase();
      if (robots.includes("noindex")) msgs.push(`robots noindex (want indexable)`);

      const title = pick(body, rx.title);
      const h1 = strip(pick(body, rx.h1));
      if (title === enTitle && h1 === enH1)
        msgs.push(`duplicate-English: title AND h1 identical to /en (stub/fallback?)`);

      // <html lang> must be the page's own locale. This is the force-static
      // tripwire: a prerendered locale route serves lang="en" AND resolves
      // every getTranslations() call to English, because the ROOT layout's
      // getLocale() runs before [locale]/layout's setRequestLocale. The
      // build-time gate (check-localized-routes.mjs) catches an explicit
      // `force-static`; this catches the page becoming static any other way.
      const htmlLang = (body.match(/<html[^>]*\slang="([^"]+)"/i)?.[1] ?? "").toLowerCase();
      if (htmlLang !== loc.toLowerCase())
        msgs.push(`<html lang="${htmlLang || "(none)"}"> (want "${loc}") — page may be prerendered`);

      // JSON-LD language consistency. The site-level #website node is
      // deliberately a stable "en" (one @id must not report three languages
      // depending on the URL you fetched it from); every OTHER inLanguage on a
      // live locale page must be that locale. A stray "en" here means a
      // hardcoded value on a page whose body and <html lang> are translated.
      const langs = [...body.matchAll(/"inLanguage"\s*:\s*"([^"]+)"/g)].map((m) => m[1]);
      const strayEn = langs.filter((l) => l.split("-")[0] === "en");
      // one "en" is expected (#website); more than one means a page-level node
      // is also hardcoded.
      if (strayEn.length > 1)
        msgs.push(`${strayEn.length} JSON-LD inLanguage="en" nodes (expect 1: the site-level #website)`);
      if (langs.length > 0 && !langs.some((l) => l.split("-")[0] === loc.split("-")[0]))
        msgs.push(`no JSON-LD inLanguage for ${loc} (found: ${langs.join(", ") || "none"})`);

      const hl = hreflangs(body);
      const want = ["x-default"];
      if (!hl.has("x-default")) msgs.push(`hreflang missing x-default`);
      // reciprocity: every live locale + en must be advertised (intlLocale forms vary,
      // so match on the language subtag prefix e.g. "es" in "es-es")
      for (const need of [DEFAULT_LOCALE, ...liveLocales]) {
        const found = [...hl].some((h) => h.split("-")[0] === need.split("-")[0]);
        if (!found) msgs.push(`hreflang missing locale ${need}`);
      }
      void want;

      // every alternate URL must resolve 200
      for (const alt of [DEFAULT_LOCALE, ...liveLocales]) {
        const altUrl = urlFor(alt, path);
        const a = await get(altUrl);
        if (a.status !== 200) msgs.push(`alternate ${altUrl} -> ${a.status}`);
      }
    }

    // The app always emits canonical production URLs in sitemap.xml, including
    // when the build is served from localhost for pre-deploy verification.
    const sitemapUrl = canonicalFor(loc, path);
    if (!sitemap.includes(`<loc>${sitemapUrl}</loc>`))
      msgs.push(`absent from sitemap.xml`);

    results.push({ pair: `${loc} ${path}`, ok: msgs.length === 0, msgs });
  }

  // --- EVERY unregistered locale must still collapse for crawlers (308 -> /en) ---
  // Was `.find()` (one sampled locale). A single sample cannot catch a
  // per-locale regression, and after the 9->5 cut there are at most 4 of these
  // per path, so checking all of them costs nothing.
  const unregisteredLocales = (LOCALES as readonly Locale[]).filter(
    (l) => l !== DEFAULT_LOCALE && !liveLocales.includes(l),
  );
  for (const unregistered of unregisteredLocales) {
    const url = urlFor(unregistered, path);
    const enUrl = urlFor(DEFAULT_LOCALE, path);
    const msgs: string[] = [];
    const { status, location } = await get(url, GOOGLEBOT);
    if (status !== 308) msgs.push(`crawler status ${status} (want 308 collapse)`);
    // Location may be relative ("/en/x") or absolute — compare on pathname.
    const enPath = new URL(enUrl).pathname;
    const locPath = location ? new URL(location, BASE).pathname : "";
    if (status === 308 && locPath !== enPath)
      msgs.push(`crawler 308 -> ${location} (want ${enPath})`);
    // and its canonical-origin equivalent must NOT be advertised in the sitemap
    if (sitemap.includes(`<loc>${canonicalFor(unregistered, path)}</loc>`))
      msgs.push(`unregistered locale present in sitemap`);
    results.push({ pair: `${unregistered} ${path} (unregistered)`, ok: msgs.length === 0, msgs });
  }
}

async function main() {
  console.log(`[i18n-seo] base = ${BASE}`);
  const sitemap = (await get(`${BASE}/sitemap.xml`)).body;
  if (!sitemap.includes("<urlset")) {
    console.error(`[i18n-seo] FATAL: could not read ${BASE}/sitemap.xml`);
    process.exit(1);
  }

  // Widened view: LOCALIZED_PATHS keeps a literal key union so
  // LOCALIZED_ROUTE_FILES can be compile-checked against it (public-routes.ts),
  // which means it cannot be indexed by a plain string.
  const registry: Readonly<Record<string, readonly string[]>> = LOCALIZED_PATHS;
  const paths = Object.keys(registry);
  console.log(`[i18n-seo] checking ${paths.length} registered path(s)\n`);

  for (const path of paths) {
    const live = registry[path];
    const enHtml = (await get(urlFor(DEFAULT_LOCALE, path))).body;
    await checkPair(path, live, enHtml, sitemap);
  }

  let failed = 0;
  for (const r of results) {
    if (r.ok) {
      console.log(`  PASS  ${r.pair}`);
    } else {
      failed++;
      console.log(`  FAIL  ${r.pair}`);
      for (const m of r.msgs) console.log(`          - ${m}`);
    }
  }
  console.log(`\n[i18n-seo] ${results.length - failed}/${results.length} pairs passed.`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("[i18n-seo] error:", e);
  process.exit(1);
});

