/**
 * GATE-A, render half. Sixth check of the deploy ritual.
 *
 * The data half (scripts/i18n-gate-a.mjs) proves the strings exist and differ
 * from English in the message files. This proves the visitor actually receives
 * them, which is not the same claim: a route can be registered, fully
 * translated, and still serve English because it was built force-static without
 * setRequestLocale, or because a provider higher up resolved the wrong locale.
 * That exact bug is why /pricing was switched from force-static to ISR.
 *
 * It runs here rather than in prebuild because every registered path is ISR or
 * dynamic — none of them exist as prerendered HTML for a build-time check to
 * read. Assertions go against rendered output wherever a render exists; this is
 * where it exists.
 *
 * Compares each localized H1 against the English H1 for the same route. Equal
 * means the locale fell through to English, whatever the JSON says.
 *
 *   node scripts/i18n-gate-a-render.mjs                  # against localhost
 *   node scripts/i18n-gate-a-render.mjs https://host     # against a deployed origin
 */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

const argOrigin = process.argv.slice(2).find((a) => a.startsWith("http"));
const port =
  read("ecosystem.config.js").match(/start -p (\d+)/)?.[1] ?? "3001";
const ORIGIN = argOrigin ?? `http://localhost:${port}`;

function parseLocalizedPaths() {
  const src = read("src/lib/public-routes.ts");
  const block = src.match(/export const LOCALIZED_PATHS[^=]*=\s*\{([\s\S]*?)\n\}/);
  if (!block) throw new Error("Could not parse LOCALIZED_PATHS");
  const out = {};
  for (const m of block[1].matchAll(/["']([^"']+)["']\s*:\s*\[([^\]]*)\]/g)) {
    out[m[1]] = [...m[2].matchAll(/["']([\w-]+)["']/g)].map((x) => x[1]);
  }
  return out;
}

const h1 = (html) => {
  const m = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (!m) return null;
  return m[1]
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&[a-z#0-9]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

async function get(path) {
  const res = await fetch(`${ORIGIN}${path}`, { redirect: "follow" });
  return { status: res.status, html: res.ok ? await res.text() : "" };
}

// localePrefix "as-needed" (2026-08-10): en is unprefixed — the gate must
// assert the CANONICAL URL space, not a /en redirect that fetch would follow.
const urlFor = (locale, route) =>
  locale === "en" ? route : `/${locale}${route === "/" ? "" : route}`;

const pairs = Object.entries(parseLocalizedPaths()).flatMap(([route, locales]) =>
  locales.map((locale) => ({ route, locale })),
);

if (pairs.length === 0) {
  console.error("GATE-A render: FAILED — zero registered pairs. Nothing is being checked.");
  process.exit(1);
}

const problems = [];
const enH1 = new Map();

for (const route of new Set(pairs.map((p) => p.route))) {
  const { status, html } = await get(urlFor("en", route));
  if (status !== 200) {
    problems.push(`en ${route}: HTTP ${status} — cannot establish the English baseline to compare against.`);
    continue;
  }
  const h = h1(html);
  if (!h) problems.push(`en ${route}: no <h1> found; the comparison would be vacuous.`);
  else enH1.set(route, h);
}

for (const { route, locale } of pairs) {
  const baseline = enH1.get(route);
  if (!baseline) continue;
  const { status, html } = await get(urlFor(locale, route));
  if (status !== 200) {
    problems.push(`${locale} ${route}: HTTP ${status}`);
    continue;
  }
  const h = h1(html);
  if (!h) {
    problems.push(`${locale} ${route}: no <h1> rendered.`);
    continue;
  }
  if (h === baseline) {
    problems.push(
      `${locale} ${route}: H1 is identical to English ("${h.slice(0, 60)}") — the locale fell through to English at render time, whatever the message file says.`,
    );
  }
}

if (problems.length) {
  console.error(`GATE-A render: FAILED against ${ORIGIN}\n`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}

console.log(
  `GATE-A render: ${pairs.length} registered pair(s) serve a localized H1 at ${ORIGIN}.`,
);

