import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { memberRate } from "@/lib/cart-pricing";

/**
 * This file has always locked pricing-comparison copy against the owner's
 * discount decisions. On 2026-08-06 the decision it encoded changed, so the
 * lock changed with it rather than being deleted.
 *
 * What it used to assert: the `scriptsPricing` row printed 5% / 15% / 15% off
 * Quasar Store scripts. That row is gone. The standing lock in
 * src/lib/offer-stack.ts says Quasar Store partner discounts are not printed
 * until the percentage program is signed and wired, and it never was. The
 * catalogues did not even agree with each other on the number: en said 15% for
 * Elite, fr said 10%, the checkout said "50% off anticheat, bots and tools".
 * Three numbers, one promise, no system behind any of them.
 *
 * What it asserts now:
 *   1. no locale catalogue reintroduces a Quasar Store discount row or badge
 *   2. the member percentages that ARE printed are ones the cart really grants
 *
 * When the partner program is signed, this test is the place to record the
 * agreed rates, in one direction, for every locale at once.
 */

const MESSAGES_DIR = __dirname;
const LOCALES = readdirSync(MESSAGES_DIR)
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""));

function catalogue(locale: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(MESSAGES_DIR, `${locale}.json`), "utf8"));
}

/**
 * 2026-08-06 SUPERSESSION (owner): the discount is real after all — a flat 15%
 * for every paying member, redeemed with a code issued in Discord. The keys
 * this file briefly banned are back.
 *
 * What must never come back is the shape that caused the damage: a PER-TIER
 * rate. The old row gave each tier its own value and drifted to 5/15/15 in en
 * against 5/10/10 in es and fr. So the row now carries the rate in its single
 * `label`, and the per-tier value keys are what this test forbids.
 */
const FORBIDDEN_ROW_KEYS = ["l", "b", "s"] as const;
const AGREED_RATE = "15";

describe("pricing discount copy", () => {
  it("has locales to check (guards against a rename emptying this test)", () => {
    expect(LOCALES.length).toBeGreaterThan(0);
    expect(LOCALES).toContain("en");
  });

  for (const locale of LOCALES) {
    it(`${locale}: states the Quasar Store rate once, never per tier`, () => {
      const row = (catalogue(locale) as {
        pricingPaths?: { compare?: { rows?: Record<string, Record<string, string>> } };
      }).pricingPaths?.compare?.rows?.scriptsPricing;

      // Stub locales (de, pt-BR) have no pricingPaths tree yet. Absent is fine;
      // wrong is not.
      if (!row) return;

      const perTier = FORBIDDEN_ROW_KEYS.filter((k) => k in row);
      expect(
        perTier.join(", "),
        "One promise, one number: the rate lives in `label`. Per-tier values are " +
          "how en drifted to 5/15/15 while es and fr said 5/10/10.",
      ).toBe("");

      expect(row.label, `${locale} scriptsPricing label must state the rate`).toContain(
        `${AGREED_RATE}%`,
      );
    });
  }

  it("the member badges printed on /pricing are rates the cart applies", () => {
    const fc = (catalogue("en") as { pricingPaths: { fc: { badges: Record<string, string> } } })
      .pricingPaths.fc.badges;

    // "pro" is Builder's DB slug; elite and enterprise share a rate.
    expect(fc.off5).toBe(`${Math.round(memberRate("pro", false) * 100)}% off`);
    expect(fc.off10).toBe(`${Math.round(memberRate("elite", false) * 100)}% off`);
    expect(memberRate("enterprise", false)).toBe(memberRate("elite", false));
  });
});

