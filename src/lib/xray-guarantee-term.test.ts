/**
 * The X-Ray delivery term, guarded in the five places it can silently degrade.
 *
 * 2026-08-09: this file used to enforce the OPPOSITE of what it enforces now.
 * The term promised "your money back. Cash, not credit." and an assertion here
 * required the cash sentence to survive, citing it as an owner lock. The owner
 * withdrew the cash refund: the policy is that we work with the buyer until
 * they reach the agreed result, and no surface on this site promises money.
 * The assertion was therefore not deleted but inverted, because a rule that is
 * merely removed is a rule that comes back the next time someone reaches for a
 * risk reversal.
 *
 * Why this file exists at all: i18n-check (scripts/i18n-check.mjs:46-59) walks
 * the keys PRESENT in each locale. A key missing from de.json is never examined,
 * and deepMerge in src/i18n/request.ts then serves the English string in its
 * place. A missing translation is therefore invisible to every existing gate.
 * That mechanism is exactly what left this term monolingual while the build
 * stayed green, and it is the same mechanism that would let a cash promise
 * survive in one locale after being removed from the other four.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SERVICE_GUARANTEES } from "./service-guarantees";
import { XRAY_SLUG, XRAY_SLA_DAYS } from "./xray-slots";

const LOCALES = ["en", "es", "fr", "de", "pt-BR"] as const;
const HOME_V3_LOCALES = ["en", "es", "fr"] as const;

/**
 * Money-remedy vocabulary, in all five languages plus the credit variant.
 *
 * "No cash refunds" is a promise about substance, not about a phrase, so this
 * matches what a refund IS rather than what it is called. That is the 2026-08-08
 * lesson from `pricingPaths.seal.tooltip`, which spelled out the entire First
 * Fix promise in three locales without once containing the string "First Fix".
 *
 * Credit is banned alongside cash: the remedy is work, and "we owe you account
 * credit" is still a monetary remedy wearing a different noun.
 */
const MONEY_REMEDY: readonly RegExp[] = [
  /money back/i,
  /\bcash\b/i,
  /refund/i,
  /\bcredit\b/i,
  /reembols/i, // es/pt reembolso, reembolsar
  /\bdinero\b/i,
  /\bcr[ée]dito\b/i,
  /rembours/i, // fr remboursé, remboursement
  /\bargent\b/i,
  /\bcr[ée]dit\b/i,
  /Geld/i,
  /Guthaben/i,
  /\bdinheiro\b/i,
];

/** The exact strings this term carried until 2026-08-09. Kept as fixtures so
 *  the patterns above are proven able to fail, in every locale, on every run.
 *  A gate that has never returned non-zero is indistinguishable from one that
 *  does not work: three shipped green in this repo on 2026-08-07/08 alone. */
const RETIRED: Readonly<Record<(typeof LOCALES)[number], string>> = {
  en: "We deliver your X-Ray within {days} days or you get your money back. Cash, not credit.",
  es: "Entregamos tu X-Ray en {days} días o te devolvemos el dinero. Dinero, no crédito.",
  fr: "Nous livrons votre X-Ray sous {days} jours, sinon vous êtes remboursé. En argent, pas en crédit.",
  de: "Wir liefern deine X-Ray-Analyse innerhalb von {days} Tagen, sonst bekommst du dein Geld zurück. Echtes Geld, kein Guthaben.",
  "pt-BR":
    "Entregamos o seu X-Ray em até {days} dias ou devolvemos o seu dinheiro. Dinheiro de volta, não crédito.",
};

const moneyHit = (text: string): RegExp | null =>
  MONEY_REMEDY.find((p) => p.test(text)) ?? null;

function guaranteeNamespace(locale: string): Record<string, string> {
  const raw = readFileSync(
    join(process.cwd(), "src", "messages", `${locale}.json`),
    "utf8",
  );
  return JSON.parse(raw).guarantee ?? {};
}

function homeV3Faq(locale: string): Record<string, { question: string; answer: string }> {
  const raw = readFileSync(
    join(process.cwd(), "src", "messages", `${locale}.json`),
    "utf8",
  );
  return JSON.parse(raw).homeV3?.faq?.items ?? {};
}

describe("X-Ray refund term", () => {
  it("keeps the X-Ray entry on the localized branch", () => {
    // Without guaranteeKey the entry falls back to the hardcoded English
    // `guarantee` string in all five locales and nothing fails. That is the
    // degradation this asserts against: removing the key is silent today.
    const entry = SERVICE_GUARANTEES[XRAY_SLUG];
    expect(entry).toBeDefined();
    expect(entry.guaranteeKey).toBeTruthy();
  });

  it("resolves the term in every locale, not just the ones with translators", () => {
    const key = SERVICE_GUARANTEES[XRAY_SLUG].guaranteeKey!;
    const leaf = key.split(".").pop()!;
    for (const locale of LOCALES) {
      const ns = guaranteeNamespace(locale);
      expect(
        ns[leaf],
        `${locale}.json is missing guarantee.${leaf}; deepMerge would silently serve English`,
      ).toBeTruthy();
    }
  });

  it("never writes the deadline as a literal", () => {
    // The whole point of unifying the SLA on one constant. A hardcoded 7 here
    // survives a change to XRAY_SLA_DAYS and starts promising money against a
    // deadline the code no longer measures.
    const leaf = SERVICE_GUARANTEES[XRAY_SLUG].guaranteeKey!.split(".").pop()!;
    for (const locale of LOCALES) {
      const text = guaranteeNamespace(locale)[leaf] ?? "";
      expect(text, `${locale} hardcodes a number in the refund term`).not.toMatch(/\d/);
      expect(text, `${locale} lost the {days} placeholder`).toContain("{days}");
    }
  });

  it("promises work, never money, in every locale", () => {
    // Owner rule, 2026-08-09: there are no cash refunds anywhere on this site.
    // The remedy is that we keep working until the buyer has what they bought.
    // This is the assertion that used to require the opposite; inverting it
    // rather than deleting it is deliberate, because the pressure that put a
    // cash promise here once (three lost disputes) has not gone away.
    const leaf = SERVICE_GUARANTEES[XRAY_SLUG].guaranteeKey!.split(".").pop()!;
    const offenders: string[] = [];
    for (const locale of LOCALES) {
      const text = guaranteeNamespace(locale)[leaf] ?? "";
      const hit = moneyHit(text);
      if (hit) offenders.push(`${locale} matched ${hit}: "${text}"`);
    }
    expect(offenders, offenders.join("\n")).toEqual([]);

    // Same rule on the hardcoded English fallback, which renders wherever a
    // consumer has not migrated to guaranteeKey yet.
    const fallback = SERVICE_GUARANTEES[XRAY_SLUG].guarantee;
    expect(moneyHit(fallback), `en fallback promises money: "${fallback}"`).toBeNull();
  });

  it("keeps the delivery commitment as a second sentence", () => {
    // The deadline alone is a statement, not a promise. The sentence that says
    // what happens when we miss it is the one doing the work now, the same way
    // the cash sentence used to. Two sentences, never merged into one.
    const leaf = SERVICE_GUARANTEES[XRAY_SLUG].guaranteeKey!.split(".").pop()!;
    for (const locale of LOCALES) {
      const text = guaranteeNamespace(locale)[leaf] ?? "";
      const sentences = text.split(/(?<=\.)\s+/).filter(Boolean);
      expect(
        sentences.length,
        `${locale} dropped the remedy sentence and states only a deadline`,
      ).toBeGreaterThanOrEqual(2);
    }
  });

  it("can actually fail: the retired cash term is caught in all five locales", () => {
    // Liveness. Without this, a typo in MONEY_REMEDY would make the assertion
    // above pass on everything forever, and it would look exactly like a clean
    // run. Each retired string must be caught by at least one pattern.
    for (const locale of LOCALES) {
      const hit = moneyHit(RETIRED[locale]);
      expect(
        hit,
        `MONEY_REMEDY does not catch the retired ${locale} term: "${RETIRED[locale]}"`,
      ).not.toBeNull();
    }
    // And the current terms must NOT be caught, or the patterns are so broad
    // that the assertion above is unfalsifiable in the other direction.
    const leaf = SERVICE_GUARANTEES[XRAY_SLUG].guaranteeKey!.split(".").pop()!;
    for (const locale of LOCALES) {
      expect(moneyHit(guaranteeNamespace(locale)[leaf] ?? "")).toBeNull();
    }
  });

  it("protects every localized Home V3 FAQ answer from money remedies", () => {
    const offenders: string[] = [];
    for (const locale of HOME_V3_LOCALES) {
      const items = homeV3Faq(locale);
      expect(Object.keys(items), `${locale} Home V3 FAQ scope is empty`).toHaveLength(5);
      for (const [key, item] of Object.entries(items)) {
        const hit = moneyHit(item.answer);
        if (hit) offenders.push(`${locale}:homeV3.faq.items.${key} matched ${hit}`);
      }
    }
    expect(offenders, offenders.join("\n")).toEqual([]);
  });

  it("agrees with the deadline the webhook stamps", () => {
    // Guards the pairing rather than the number: if XRAY_SLA_DAYS moves, the
    // rendered term moves with it because it interpolates. This asserts the
    // constant is still the single source, and fails loudly if someone
    // reintroduces a second one.
    expect(XRAY_SLA_DAYS).toBeGreaterThan(0);
    expect(SERVICE_GUARANTEES[XRAY_SLUG].sla).toContain(String(XRAY_SLA_DAYS));
  });
});

