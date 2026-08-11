/**
 * Fast catalog sanity check for `prebuild`.
 *
 *   node scripts/i18n-check.mjs
 *
 * A cheap subset of src/__tests__/i18n-parity.test.ts — orphan keys and ICU
 * placeholder parity only — so a malformed catalog cannot reach a deploy even
 * if `pnpm test` was skipped. The full parity suite (route-namespace coverage,
 * English-shadow ratchet) stays in vitest where it belongs.
 *
 * Placeholder parity is the one that matters most in a build gate: a
 * translation that drops `{small}` from a price sentence renders a literal
 * brace to a buyer, and nothing downstream notices.
 */

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MESSAGES = join(ROOT, "src", "messages");

const load = (locale) =>
  JSON.parse(readFileSync(join(MESSAGES, `${locale}.json`), "utf8"));

function leaves(obj, prefix = "", out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) leaves(v, key, out);
    else out[key] = String(v);
  }
  return out;
}

const placeholders = (text) =>
  [...text.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort().join(",");

const en = leaves(load("en"));
const locales = readdirSync(MESSAGES)
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""))
  .filter((l) => l !== "en");

const problems = [];

for (const locale of locales) {
  const raw = leaves(load(locale));
  for (const [key, value] of Object.entries(raw)) {
    if (!(key in en)) {
      // Unreachable forever: deepMerge (src/i18n/request.ts) layers en on top.
      problems.push(`${locale}: orphan key "${key}" (not in en.json)`);
      continue;
    }
    const want = placeholders(en[key]);
    const got = placeholders(value);
    if (want !== got) {
      problems.push(`${locale}: "${key}" placeholders {${got}} != en {${want}}`);
    }
  }
}

if (problems.length) {
  console.error("i18n-check: FAILED\n");
  for (const p of problems.slice(0, 40)) console.error(`  ${p}`);
  if (problems.length > 40) console.error(`  ...and ${problems.length - 40} more`);
  process.exit(1);
}

console.log(
  `i18n-check: ${locales.length} locale(s), ${Object.keys(en).length} en keys, 0 orphans, placeholders match`,
);

