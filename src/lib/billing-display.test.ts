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

  it("known anchors: Builder EUR saves 156 EUR (34%), Elite EUR saves 58%", () => {
    const builder = yearlySavings("pro", "EUR")!;
    // 37.99*12 = 455.88 - 299.00 = 156.88 -> floored 156
    expect(builder.amountMinor).toBe(15600);
    expect(builder.pct).toBe(34);
    const elite = yearlySavings("elite", "EUR")!;
    // 2026-07-10 reprice: 99.99*12 = 1199.88 - 499.99 = 699.89 -> 58%
    expect(elite.pct).toBe(58);
    expect(elite.amountMinor).toBe(69900);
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

  it("known anchors: Builder EUR 10 months, Elite EUR 7 months", () => {
    // 349.99 / 37.99 = 9.21 -> 10; 599.99 / 99.99 = 6.0005 -> 7
    expect(lifetimeBreakEvenMonths("pro", "EUR")).toBe(10);
    expect(lifetimeBreakEvenMonths("elite", "EUR")).toBe(7);
  });
});

