/**
 * P0 golden harness for the copy.ts -> src/messages migration (P8).
 *
 * The migration is a pure data move, so the golden is the fully-resolved
 * string set per locale, in canonical sorted-dotted-key order, plus the shape
 * of the optional sections. If BEFORE and AFTER hash the same, the move
 * changed nothing.
 *
 *   pnpm exec tsx scripts/i18n-golden.mjs --mode=before
 *   pnpm exec tsx scripts/i18n-golden.mjs --mode=after
 *   pnpm exec tsx scripts/i18n-golden.mjs --mode=before --check   (re-verify, no write)
 *
 * Why the resolution below mirrors the pages exactly:
 *   custom-fivem-scripts/page.tsx:83  copy = CUSTOM_SCRIPTS_COPY[locale] ?? .en
 *   custom-fivem-scripts/page.tsx:91  faq answers  -> fillSlots(a, priceSlots)
 *   custom-fivem-scripts/page.tsx:145 shortAnswer  -> fillSlots(s, priceSlots)
 *   custom-fivem-scripts/page.tsx:205 tier cta     -> fillSlots(c, {name: tier.name.toLowerCase()})
 *   hire-fivem-developer/page.tsx:35,61  copy = HIRE_DEV_COPY[locale] ?? .en   (no slots)
 *
 * Prices are a FIXED fixture, not a live SKU read: liveTierPrices() hits the
 * DB, and a golden that moves when pricing moves proves nothing about the
 * migration. Placeholder PRESERVATION is what we are locking here; the live
 * values are covered by the pricing goldens.
 *
 * F1 (the reason __sections exists): HireDevCopy.process/.visuals/.forSale
 * exist only on EN, and the page renders them conditionally at 6 sites. After
 * P8, deepMerge (src/i18n/request.ts) layers en under every locale, so t.has()
 * becomes permanently true and all four translated locales would silently
 * start rendering English sections on indexed URLs. __sections records the
 * per-locale section shape so that regression cannot pass unnoticed.
 *
 * P8 PREREQUISITE: --mode=after imports { deepMerge } from src/i18n/request.ts,
 * which is currently module-private. P8 must add the `export` keyword (a
 * zero-behaviour change) so the AFTER adapter exercises the REAL fallback
 * rather than a reimplementation of it that could drift.
 */

import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GOLDEN_DIR = join(ROOT, "src", "__tests__", "__goldens__");

/** Locales that have a copy.ts entry today. Deliberately NOT read from
 *  LOCALES: the golden must stay stable across the P4 locale cut. */
const LOCALES = ["en", "es", "fr", "de", "pt-BR"];

/** Fixed price fixture. See header for why this is not a live read. */
const PRICE_SLOTS = {
  small: "EUR 590",
  medium: "EUR 1,490",
  large: "EUR 2,990",
};

/** Page id -> where its copy lives before (module) and after (namespace). */
const PAGES = [
  {
    id: "customScripts",
    module: "../src/app/[locale]/custom-fivem-scripts/copy.ts",
    exportName: "CUSTOM_SCRIPTS_COPY",
    namespace: "customScripts",
  },
  {
    id: "hireDeveloper",
    module: "../src/app/[locale]/(marketing)/hire-fivem-developer/copy.ts",
    exportName: "HIRE_DEV_COPY",
    namespace: "hireDeveloper",
  },
];

/* ── helpers ──────────────────────────────────────────────────────────── */

/** Verbatim copy of fillSlots (custom-fivem-scripts/copy.ts:765). Duplicated
 *  on purpose: P8 DELETES that function, so the golden must keep its own copy
 *  to stay runnable on both sides of the migration. */
function fillSlots(text, slots) {
  return text.replace(/\{(\w+)\}/g, (_, key) => slots[key] ?? `{${key}}`);
}

/** Flatten to dotted keys. Arrays become numeric segments, matching the
 *  numbered-key schema P8 migrates into (paths.N, not JSON arrays). */
function flatten(value, prefix, out) {
  if (typeof value === "string") {
    out[prefix] = value;
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => flatten(v, prefix ? `${prefix}.${i}` : String(i), out));
    return out;
  }
  if (value && typeof value === "object") {
    for (const k of Object.keys(value)) {
      flatten(value[k], prefix ? `${prefix}.${k}` : k, out);
    }
    return out;
  }
  // Numbers/booleans/null are not expected in copy objects; surface loudly.
  if (value !== undefined) {
    throw new Error(`Non-string leaf at "${prefix}": ${JSON.stringify(value)}`);
  }
  return out;
}

/** Slots that apply to one key, mirroring the page's per-call-site usage. */
function slotsForKey(key, resolved) {
  const tierCta = key.match(/^builds\.tiers\.(\d+)\.cta$/);
  if (tierCta) {
    const tier = resolved?.builds?.tiers?.[Number(tierCta[1])];
    const name = typeof tier?.name === "string" ? tier.name.toLowerCase() : "";
    return { ...PRICE_SLOTS, name };
  }
  return PRICE_SLOTS;
}

/** Sorted list of top-level sections present for this locale. This is the F1
 *  guard: fr/es/de/pt-BR must NOT gain process/visuals/forSale. */
function sectionShape(resolved) {
  return Object.keys(resolved)
    .filter((k) => resolved[k] && typeof resolved[k] === "object")
    .sort();
}

function canonicalJson(record) {
  const sorted = {};
  for (const k of Object.keys(record).sort()) sorted[k] = record[k];
  return `${JSON.stringify(sorted, null, 2)}\n`;
}

function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function goldenPath(pageId, locale) {
  return join(GOLDEN_DIR, `copy-${pageId}-${locale}.json`);
}

/* ── BEFORE: resolve straight from the copy.ts modules ────────────────── */

async function buildBefore(page, locale) {
  const mod = await import(page.module);
  const map = mod[page.exportName];
  if (!map) throw new Error(`${page.module} does not export ${page.exportName}`);

  // Exactly the page expression: COPY[locale] ?? COPY.en
  const resolved = map[locale] ?? map.en;

  const flat = flatten(resolved, "", {});
  const out = { __sections: sectionShape(resolved) };
  for (const key of Object.keys(flat).sort()) {
    out[key] = fillSlots(flat[key], slotsForKey(key, resolved));
  }
  return out;
}

/* ── AFTER: resolve through the real next-intl stack ──────────────────── */

async function buildAfter(page, locale, goldenKeys) {
  const { createTranslator } = await import("use-intl");
  let deepMerge;
  try {
    ({ deepMerge } = await import("../src/i18n/request.ts"));
  } catch (err) {
    throw new Error(
      `Could not import deepMerge from src/i18n/request.ts: ${err.message}`,
    );
  }
  if (typeof deepMerge !== "function") {
    throw new Error(
      "src/i18n/request.ts does not export deepMerge.\n" +
        "P8 prerequisite: add the `export` keyword to the existing function so\n" +
        "the AFTER adapter exercises the real fallback, not a copy of it.",
    );
  }

  const en = JSON.parse(readFileSync(join(ROOT, "src/messages/en.json"), "utf8"));
  const messages =
    locale === "en"
      ? en
      : deepMerge(
          en,
          JSON.parse(readFileSync(join(ROOT, `src/messages/${locale}.json`), "utf8")),
        );

  if (!messages[page.namespace]) {
    throw new Error(
      `Namespace "${page.namespace}" missing from the ${locale} catalog. ` +
        `Run --mode=after only after P8 has landed.`,
    );
  }

  const t = createTranslator({ locale, messages, namespace: page.namespace });

  // Section shape comes from the explicit registry, NOT from key presence:
  // deepMerge makes every en key present in every locale, so presence-testing
  // the catalog would always report the en shape and defeat the F1 guard.
  const { OPTIONAL_SECTIONS } = await import("../src/lib/i18n-sections.ts");
  const optional = OPTIONAL_SECTIONS[page.id] ?? {};

  const nsRaw = messages[page.namespace];
  const sections = Object.keys(nsRaw)
    .filter((k) => nsRaw[k] && typeof nsRaw[k] === "object")
    .filter((k) => !(k in optional) || optional[k].includes(locale))
    .sort();

  const out = { __sections: sections };
  // Iterate the GOLDEN's key list, not the new catalog's: a key that vanished
  // in the migration must fail here, not be silently skipped.
  for (const key of goldenKeys) {
    const args = slotsForKey(key, null);
    const tierCta = key.match(/^builds\.tiers\.(\d+)\.cta$/);
    if (tierCta) {
      args.name = String(t(`builds.tiers.${tierCta[1]}.name`)).toLowerCase();
    }
    out[key] = t(key, args);
  }
  return out;
}

/* ── main ─────────────────────────────────────────────────────────────── */

async function main() {
  const args = process.argv.slice(2);
  const mode = (args.find((a) => a.startsWith("--mode=")) ?? "--mode=before").slice(7);
  const checkOnly = args.includes("--check");

  if (mode !== "before" && mode !== "after") {
    console.error("Usage: i18n-golden.mjs --mode=before|after [--check]");
    process.exit(2);
  }

  mkdirSync(GOLDEN_DIR, { recursive: true });

  let failures = 0;
  const hashes = [];

  for (const page of PAGES) {
    for (const locale of LOCALES) {
      const file = goldenPath(page.id, locale);
      let record;

      if (mode === "before") {
        record = await buildBefore(page, locale);
      } else {
        const prior = JSON.parse(readFileSync(file, "utf8"));
        const goldenKeys = Object.keys(prior).filter((k) => k !== "__sections");
        record = await buildAfter(page, locale, goldenKeys);
      }

      const text = canonicalJson(record);
      const hash = sha256(text);
      const rel = `copy-${page.id}-${locale}.json`;

      if (mode === "before" && !checkOnly) {
        writeFileSync(file, text, "utf8");
        const keyCount = Object.keys(record).length - 1;
        console.log(`  write ${rel.padEnd(34)} ${keyCount} keys  ${hash.slice(0, 16)}`);
      } else {
        const expected = readFileSync(file, "utf8");
        if (expected === text) {
          console.log(`  ok    ${rel.padEnd(34)} ${hash.slice(0, 16)}`);
        } else {
          failures += 1;
          console.error(`  FAIL  ${rel}`);
          const prior = JSON.parse(expected);
          for (const k of new Set([...Object.keys(prior), ...Object.keys(record)])) {
            const a = JSON.stringify(prior[k]);
            const b = JSON.stringify(record[k]);
            if (a !== b) console.error(`          ${k}\n            before ${a}\n            after  ${b}`);
          }
        }
      }
      hashes.push(`${rel}  ${hash}`);
    }
  }

  console.log(`\nsha256 (${mode}):`);
  for (const h of hashes) console.log(`  ${h}`);

  if (failures) {
    console.error(`\n${failures} golden(s) differ. The migration is NOT a no-op.`);
    process.exit(1);
  }
  console.log(`\n${PAGES.length * LOCALES.length} golden(s) ${mode === "before" && !checkOnly ? "written" : "verified"}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

