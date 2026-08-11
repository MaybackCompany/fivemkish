import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LOCALES, type Locale } from "@/i18n/config";
import { LOCALIZED_PATHS } from "@/lib/public-routes";

/**
 * The file that enforces translation parity.
 *
 * Registering a path in LOCALIZED_PATHS makes it indexable, hreflang-advertised
 * and sitemap-listed in that locale. Nothing previously checked that the copy
 * actually EXISTS — and it frequently did not, because deepMerge
 * (src/i18n/request.ts) silently fills every missing key from English. A
 * half-translated page therefore renders fine, ships, and gets indexed as an
 * English duplicate on a Spanish URL.
 *
 * Every assertion below reads the RAW locale files. Reading the merged view
 * would assert nothing at all: after the merge, every key exists in every
 * locale by construction.
 */

const MESSAGES_DIR = join(process.cwd(), "src", "messages");

type Json = { [k: string]: Json | string | number | boolean | null };

function loadRaw(locale: string): Json {
  return JSON.parse(readFileSync(join(MESSAGES_DIR, `${locale}.json`), "utf8"));
}

function leaves(obj: Json, prefix = "", out: Record<string, string> = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) leaves(v as Json, key, out);
    else out[key] = String(v);
  }
  return out;
}

/** ICU placeholder multiset, e.g. "Costs {small} to {large}" -> [large, small]. */
function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort();
}

const en = loadRaw("en");
const enLeaves = leaves(en);
const translated = LOCALES.filter((l) => l !== "en");
const rawByLocale = new Map<Locale, Json>(
  translated.map((l) => [l, loadRaw(l)] as const),
);

describe("i18n catalog parity", () => {
  it("no orphan keys: every locale key exists in en", () => {
    // A key that is not in en is unreachable forever — deepMerge layers en on
    // top of it. 37 such keys sat in each stub locale (a stale `hero` block
    // from a schema change) until the 2026-07-26 prune.
    const orphans: string[] = [];
    for (const [locale, raw] of rawByLocale) {
      for (const key of Object.keys(leaves(raw))) {
        if (!(key in enLeaves)) orphans.push(`${locale}: ${key}`);
      }
    }
    expect(orphans).toEqual([]);
  });

  it("ICU placeholders match en exactly", () => {
    // The likeliest machine-translation failure. A translator dropping {small}
    // from a price sentence renders a literal brace to a buyer, and nothing
    // else in the stack notices.
    const mismatches: string[] = [];
    for (const [locale, raw] of rawByLocale) {
      for (const [key, value] of Object.entries(leaves(raw))) {
        const want = placeholders(enLeaves[key] ?? "");
        const got = placeholders(value);
        if (want.join(",") !== got.join(",")) {
          mismatches.push(`${locale} ${key}: en{${want}} vs {${got}}`);
        }
      }
    }
    expect(mismatches).toEqual([]);
  });

  it("registered locales carry real copy for the namespaces their page renders", () => {
    // The core assertion. For every LOCALIZED_PATHS pair, the namespaces that
    // path renders must be present in that locale's RAW file.
    //
    // Namespaces per path come from the route walker
    // (scripts/i18n-route-namespaces.mjs). They are inlined rather than
    // imported so this test stays a pure unit test; the walker is the tool for
    // refreshing them when a page's imports change.
    const NAMESPACES_BY_PATH: Record<string, readonly string[]> = {
      "/": [
        "bentoPerks", "commandCenter", "faq", "faqSection", "finalCta",
        "helpLevel", "hero", "landingNav", "nav", "onboarding", "planFinder",
        "pricingPaths", "proofStrip", "quasarSystem", "stickyBuyBar",
        "teamPartner", "testimonials", "vsl",
      ],
      "/pricing": ["landingNav", "nav", "pricingPaths"],
      "/for/server-owners": ["forServerOwners", "landingNav", "nav"],
      "/for/developers": ["forDevelopers", "landingNav", "nav"],
      // Body copy for these two lives in a colocated copy.ts, not the catalog,
      // so only the shared chrome is checked here.
      "/custom-fivem-scripts": ["landingNav", "nav"],
      "/hire-fivem-developer": ["landingNav", "nav"],
    };

    const missing: string[] = [];
    for (const [path, locales] of Object.entries(LOCALIZED_PATHS)) {
      const namespaces = NAMESPACES_BY_PATH[path];
      if (!namespaces) {
        missing.push(`${path}: no namespace list — refresh via scripts/i18n-route-namespaces.mjs`);
        continue;
      }
      for (const locale of locales) {
        const raw = rawByLocale.get(locale as Locale);
        if (!raw) {
          missing.push(`${path}: locale "${locale}" has no message file`);
          continue;
        }
        const rawLeaves = leaves(raw);
        for (const ns of namespaces) {
          const wanted = Object.keys(enLeaves).filter((k) => k === ns || k.startsWith(`${ns}.`));
          const absent = wanted.filter((k) => !(k in rawLeaves));
          if (absent.length) {
            missing.push(
              `${locale} ${path} [${ns}]: ${absent.length}/${wanted.length} keys missing (e.g. ${absent[0]})`,
            );
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("English-shadow count only ratchets down", () => {
    // Keys whose "translation" is byte-identical to English. Brand names and
    // numerals legitimately match, so this is a ratchet, not a zero-assertion:
    // it may fall, never rise. This is the check that would have caught de and
    // pt-BR being registered while their catalogs were still English.
    // Measured 2026-07-26 after the dead-namespace prune and the de/pt-BR
    // landingNav backfill. Lower it whenever a batch of translations lands;
    // never raise it.
    const BASELINE: Record<string, number> = { es: 51, fr: 56, de: 83, "pt-BR": 83 };

    const actual: Record<string, number> = {};
    for (const [locale, raw] of rawByLocale) {
      actual[locale] = Object.entries(leaves(raw)).filter(
        ([k, v]) => enLeaves[k] === v,
      ).length;
    }

    const risen = Object.entries(actual).filter(
      ([locale, count]) => count > (BASELINE[locale] ?? 0),
    );
    expect(
      risen.map(([l, c]) => `${l}: ${c} > baseline ${BASELINE[l]}`),
    ).toEqual([]);
  });
});

