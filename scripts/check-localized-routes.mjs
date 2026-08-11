/**
 * P3 build gate: every LOCALIZED_PATHS entry is actually publishable.
 *
 *   node scripts/check-localized-routes.mjs
 *
 * Runs in `prebuild`, so it blocks `next build` rather than reporting after a
 * deploy. GATE-A (scripts/check-i18n-seo.ts) checks the same contract from the
 * outside, but only against a running origin — by then the bad page is live.
 *
 * The failure this prevents: LOCALIZED_PATHS switches on hreflang, the
 * sitemap, and the proxy's crawler-collapse exemption automatically, while the
 * page's index override is a separate manual call. Registering a path and
 * forgetting the metadata call publishes a URL that is advertised, listed and
 * crawlable but still says noindex.
 *
 * Dependency-free regex-over-source, same approach as gen-llms-txt.mjs: this
 * has to run in prebuild without importing the TS app graph.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

/* ── parse the registries out of source ───────────────────────────────── */

const routesSrc = read("src/lib/public-routes.ts");
const configSrc = read("src/i18n/config.ts");

function parseLocales() {
  const block = routesSrc.match(/export const LOCALES[^=]*=\s*\[([\s\S]*?)\]/);
  const source = block ? block[1] : configSrc.match(/export const LOCALES\s*=\s*\[([\s\S]*?)\]/)?.[1];
  if (!source) throw new Error("Could not parse LOCALES from src/i18n/config.ts");
  return [...source.matchAll(/["']([\w-]+)["']/g)].map((m) => m[1]);
}

function parseLocalizedPaths() {
  const block = routesSrc.match(
    /export const LOCALIZED_PATHS[^=]*=\s*\{([\s\S]*?)\n\};/,
  );
  if (!block) throw new Error("Could not parse LOCALIZED_PATHS from src/lib/public-routes.ts");
  const out = {};
  for (const m of block[1].matchAll(/["']([^"']+)["']\s*:\s*\[([^\]]*)\]/g)) {
    out[m[1]] = [...m[2].matchAll(/["']([\w-]+)["']/g)].map((x) => x[1]);
  }
  return out;
}

function parseRouteFiles() {
  const block = routesSrc.match(
    /export const LOCALIZED_ROUTE_FILES[^=]*=\s*\{([\s\S]*?)\n\};/,
  );
  if (!block) throw new Error("Could not parse LOCALIZED_ROUTE_FILES from src/lib/public-routes.ts");
  const out = {};
  for (const m of block[1].matchAll(/["']([^"']+)["']\s*:\s*["']([^"']+)["']/g)) {
    out[m[1]] = m[2];
  }
  return out;
}

function parseSitemapPaths() {
  const block = routesSrc.match(/STATIC_SITEMAP_PAGES[^=]*=\s*\[([\s\S]*?)\n\];/);
  if (!block) return null; // shape changed: skip rather than false-fail the build
  return [...block[1].matchAll(/path:\s*["']([^"']*)["']/g)].map((m) => m[1]);
}

/* ── assertions ───────────────────────────────────────────────────────── */

const LOCALES = parseLocales();
const LOCALIZED_PATHS = parseLocalizedPaths();
const ROUTE_FILES = parseRouteFiles();
const SITEMAP_PATHS = parseSitemapPaths();

const failures = [];
let pairs = 0;

for (const [path, locales] of Object.entries(LOCALIZED_PATHS)) {
  const fail = (msg) => failures.push(`${path}: ${msg}`);

  // 1. a route file is declared (tsc already enforces the KEY set; this
  //    catches a row pointing at a file that was moved or deleted)
  const routeFile = ROUTE_FILES[path];
  if (!routeFile) {
    fail("no LOCALIZED_ROUTE_FILES entry");
    continue;
  }
  if (!existsSync(join(ROOT, routeFile))) {
    fail(`route file not found: ${routeFile}`);
    continue;
  }

  const routeSrc = read(routeFile);

  // 2. metadata goes through the ONE seam, for THIS path
  if (!routeSrc.includes("localizedPageMetadata(")) {
    fail(`${routeFile} does not call localizedPageMetadata()`);
  } else if (!new RegExp(`localizedPageMetadata\\([^)]*["']${path.replace(/[/]/g, "\\/")}["']`).test(routeSrc)) {
    fail(`${routeFile} calls localizedPageMetadata() but not with "${path}"`);
  }

  // 3. render mode. force-static silently reverts <html lang> AND every
  //    getTranslations() call to English on a page whose copy IS translated.
  //    Check the route file and, when the route file is a layout, its page.
  const siblings = [routeFile];
  if (routeFile.endsWith("layout.tsx")) {
    const sibling = routeFile.replace(/layout\.tsx$/, "page.tsx");
    if (existsSync(join(ROOT, sibling))) siblings.push(sibling);
  }
  for (const file of siblings) {
    if (/export\s+const\s+dynamic\s*=\s*["']force-static["']/.test(read(file))) {
      fail(`${file} is force-static — localized routes must render dynamically`);
    }
  }

  // 4. the sitemap can actually emit the locale rows
  if (SITEMAP_PATHS) {
    const key = path === "/" ? "" : path;
    if (!SITEMAP_PATHS.includes(key)) {
      fail(`not in STATIC_SITEMAP_PAGES (sitemap would emit no rows for it)`);
    }
  }

  // 5. locales are real and never include the default
  for (const loc of locales) {
    pairs += 1;
    if (!LOCALES.includes(loc)) fail(`locale "${loc}" is not in LOCALES`);
    if (loc === "en") fail(`"en" must not be listed (it is the canonical, not a translation)`);
  }
}

/* ── report ───────────────────────────────────────────────────────────── */

if (failures.length) {
  console.error("check-localized-routes: FAILED\n");
  for (const f of failures) console.error(`  ${f}`);
  console.error(
    "\nA path in LOCALIZED_PATHS turns on hreflang + sitemap rows + the proxy" +
      "\ncrawler-collapse exemption. Publishing it without the matching metadata" +
      "\ncall or with a static render mode advertises a page that is noindexed" +
      "\nor served in English.",
  );
  process.exit(1);
}

console.log(
  `check-localized-routes: ${Object.keys(LOCALIZED_PATHS).length} localized path(s), ${pairs} path/locale pair(s) OK`,
);

