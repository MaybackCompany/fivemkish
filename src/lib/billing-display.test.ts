import { describe, expect, it } from "vitest";
import { lifetimeBreakEvenMonths, yearlySavings } from "./billing-display";
import { PRICING } from "./pricing-matrix";
import type { Tier1Currency } from "@/i18n/config";

const TIERS = ["pro", "elite"] as const;
const CURRENCIES = Object.keys(PRICING.pro.monthly) as Tier1Currency[];

describe("yearlySavings", () => {
  it("matches the matrix math for every tier x currency", () => {
    for (const tier of TIERS) {
      for (const currency of CURRENCIES) {
        const monthly = PRICING[tier].monthly[currency];
        const yearly = PRICING[tier].yearly[currency];
        const s = yearlySavings(tier, currency);
        const raw = monthly * 12 - yearly;
        if (raw <= 0) {
          expect(s).toBeNull();
          continue;
        }
        expect(s).not.toBeNull();
        expect(s!.pct).toBe(Math.round((raw / (monthly * 12)) * 100));
        // Floored, never inflated.
        expect(s!.amountMinor).toBeLessThanOrEqual(raw);
        expect(raw - s!.amountMinor).toBeLessThan(100);
      }
    }
  });

  it("known anchors: Membership EUR saves 189 EUR, VIP EUR saves 719 EUR", () => {
    const builder = yearlySavings("pro", "EUR")!;
    // 49*12 = 588 - 399 = 189.
    expect(builder.amountMinor).toBe(18_900);
    expect(builder.pct).toBe(32);
    const elite = yearlySavings("elite", "EUR")!;
    // 199*12 = 2,388 - 1,669 = 719.
    expect(elite.pct).toBe(30);
    expect(elite.amountMinor).toBe(71_900);
  });

  it("formats without trailing zero cents", () => {
    const builder = yearlySavings("pro", "EUR")!;
    expect(builder.amountFormatted).not.toMatch(/[.,]00(?!\d)/);
  });
});

describe("lifetimeBreakEvenMonths", () => {
  it("cumulative monthly at N months covers the lifetime price, N-1 does not", () => {
    for (const tier of TIERS) {
      for (const currency of CURRENCIES) {
        const monthly = PRICING[tier].monthly[currency];
        const lifetime = PRICING[tier].lifetime?.[currency];
        const n = lifetimeBreakEvenMonths(tier, currency);
        if (!lifetime) {
          expect(n).toBeNull();
          continue;
        }
        expect(n).not.toBeNull();
        expect(monthly * n!).toBeGreaterThanOrEqual(lifetime);
        expect(monthly * (n! - 1)).toBeLessThan(lifetime);
      }
    }
  });

  it("known anchors: Membership EUR 8 months, VIP EUR 4 months", () => {
    // 349.99 / 49 = 7.14 -> 8; 599.99 / 199 = 3.02 -> 4.
    expect(lifetimeBreakEvenMonths("pro", "EUR")).toBe(8);
    expect(lifetimeBreakEvenMonths("elite", "EUR")).toBe(4);
  });
});
