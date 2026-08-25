/**
 * GATE-A — a registered (route, locale) pair must actually be translated.
 *
 * Named in src/lib/public-routes.ts since 2026-07-14 as the condition de and
 * pt-BR would have to clear. It never existed. A gate that lives only in a
 * comment admits everything, which is how the homepage went live in es and fr
 * on machine translation whose review is still open a month later.
 *
 * WHY THE EXISTING GATES CANNOT DO THIS. i18n-check walks the keys PRESENT in a
 * locale (scripts/i18n-check.mjs:46-59), so a key missing from de.json is never
 * examined; deepMerge in src/i18n/request.ts then serves the English string in
 * its place. Every check stays green while the page reads English.
 *
 * SCOPE IS PER REGISTERED PAIR, deliberately. Requiring every locale to be
 * complete would fail the build today (de and pt-BR are at 5.7%) and stay failed
 * until 1,640 strings are translated, so the first thing anyone would do is
 * disable it — and a disabled gate still sits in the list looking like
 * protection. This one is silent about unregistered work and unforgiving about
 * anything published.
 *
 * DATA ASSERTIONS ONLY. The rendered-H1 half runs after the build, in the deploy
 * ritual (scripts/i18n-gate-a-render.mjs), because the registered paths are ISR
 * and do not exist as HTML at prebuild time.
 *
 *   node scripts/i18n-gate-a.mjs          # gate (exit 1 on failure)
 *   node scripts/i18n-gate-a.mjs --report # show status for every pair
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

/** Minimum word count before an identical-to-English value counts as untranslated.
 *  Measured before choosing: of the 48 identical values in es.json, 47 are one or
 *  two words (brand, labels) and the only longer one is "Tebex Legends Awards", a
 *  proper noun. A threshold below 4 would flag ~50 correct strings per locale,
 *  and a check that cries wolf gets suppressed. */
const PROSE_MIN_WORDS = 4;

function parseLocalizedPaths() {
  const src = read("src/lib/public-routes.ts");
  const block = src.match(/export const LOCALIZED_PATHS[^=]*=\s*\{([\s\S]*?)\n\}/);
  if (!block) throw new Error("Could not parse LOCALIZED_PATHS from src/lib/public-routes.ts");
  const out = {};
  for (const m of block[1].matchAll(/["']([^"']+)["']\s*:\s*\[([^\]]*)\]/g)) {
    out[m[1]] = [...m[2].matchAll(/["']([\w-]+)["']/g)].map((x) => x[1]);
  }
  return out;
}

/** route -> namespaces, from the existing transitive mapper. */
function routeNamespaces() {
  const json = execFileSync(
    process.execPath,
    [join(ROOT, "scripts", "i18n-route-namespaces.mjs"), "--json"],
    { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 },
  );
  return JSON.parse(json);
}

const leaves = (o, prefix = "", out = {}) => {
  for (const k of Object.keys(o)) {
    const v = o[k];
    const path = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[path] = v;
    else if (v && typeof v === "object") leaves(v, path, out);
  }
  return out;
};

const messages = (locale) => leaves(JSON.parse(read(`src/messages/${locale}.json`)));

function keysForNamespaces(all, namespaces) {
  return Object.keys(all).filter((k) =>
    namespaces.some((ns) => k === ns || k.startsWith(`${ns}.`)),
  );
}

const REPORT = process.argv.includes("--report");

const localizedPaths = parseLocalizedPaths();
const map = routeNamespaces();
const en = messages("en");

// The mapper keys by url path; normalise "/" which it may report as "/" or "".
const nsFor = (route) => {
  const entry = map[route] ?? map[route === "/" ? "" : route];
  if (!entry) return null;
  return Array.isArray(entry) ? entry : (entry.namespaces ?? null);
};

const problems = [];
const rows = [];

for (const [route, locales] of Object.entries(localizedPaths)) {
  const namespaces = nsFor(route);
  if (!namespaces) {
    problems.push(
      `${route}: registered in LOCALIZED_PATHS but absent from the route->namespace map. ` +
        `Either the route moved or the mapper cannot see it; a pair that cannot be measured cannot be published.`,
    );
    continue;
  }
  const keys = keysForNamespaces(en, namespaces);
  if (keys.length === 0) {
    problems.push(`${route}: resolves to zero message keys — the probe would pass on an empty set.`);
    continue;
  }

  for (const locale of locales) {
    const loc = messages(locale);
    const missing = keys.filter((k) => !(k in loc));
    const englishProse = keys.filter(
      (k) =>
        k in loc &&
        loc[k] === en[k] &&
        String(en[k]).trim().split(/\s+/).length >= PROSE_MIN_WORDS,
    );

    rows.push({ route, locale, total: keys.length, missing: missing.length, english: englishProse.length });

    for (const k of missing.slice(0, 5))
      problems.push(
        `${locale} ${route}: missing "${k}" — deepMerge will serve the English string and nothing will fail.`,
      );
    if (missing.length > 5)
      problems.push(`${locale} ${route}: ...and ${missing.length - 5} more missing keys.`);

    for (const k of englishProse.slice(0, 5))
      problems.push(
        `${locale} ${route}: "${k}" is identical to English (${String(en[k]).trim().split(/\s+/).length} words) — present but untranslated.`,
      );
    if (englishProse.length > 5)
      problems.push(`${locale} ${route}: ...and ${englishProse.length - 5} more untranslated values.`);
  }
}

if (REPORT || problems.length) {
  console.log("GATE-A  registered (route, locale) pairs:");
  for (const r of rows)
    console.log(
      `  ${r.locale.padEnd(6)} ${r.route.padEnd(24)} keys=${String(r.total).padStart(4)}  missing=${String(r.missing).padStart(3)}  english=${String(r.english).padStart(3)}`,
    );
  console.log("");
}

// English-first launches intentionally keep LOCALIZED_PATHS empty until a
// translation has complete, human-reviewed copy. That is a valid closed
// registry, not a vacuous multilingual pass. Once any route is registered,
// zero measured pairs remains a failure so parser/mapper regressions cannot
// silently disable this gate.
if (Object.keys(localizedPaths).length === 0) {
  console.log("GATE-A: English-first mode; zero localized routes are published.");
  process.exit(0);
}
if (rows.length === 0) {
  console.error("GATE-A: FAILED — localized routes are registered but zero pairs were measured.");
  process.exit(1);
}

if (problems.length) {
  console.error("GATE-A: FAILED\n");
  for (const p of problems.slice(0, 40)) console.error(`  ${p}`);
  if (problems.length > 40) console.error(`  ...and ${problems.length - 40} more`);
  console.error(
    `\nA route stays out of LOCALIZED_PATHS until its locale is complete. Registering it is publishing it.`,
  );
  process.exit(1);
}

console.log(
  `GATE-A: ${rows.length} registered pair(s) complete, no missing keys, no untranslated prose (>=${PROSE_MIN_WORDS} words).`,
);
