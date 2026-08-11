import { describe, it, expect } from "vitest";
import {
  SUBTOTAL_TIERS,
  subtotalTiersFor,
  volumeRate,
  memberRate,
  applyCartDiscount,
  nextTierProgress,
  allocateProportional,
} from "./cart-pricing";

describe("subtotal volume ladder (EUR)", () => {
  it("hits the exact tier edges", () => {
    expect(volumeRate(19998)).toBe(0);
    expect(volumeRate(19999)).toBe(0.05);
    expect(volumeRate(39998)).toBe(0.05);
    expect(volumeRate(39999)).toBe(0.1);
    expect(volumeRate(69998)).toBe(0.1);
    expect(volumeRate(69999)).toBe(0.15);
    expect(volumeRate(999999)).toBe(0.15);
  });

  it("is zero below the first tier / for an empty cart", () => {
    expect(volumeRate(0)).toBe(0);
    expect(volumeRate(1)).toBe(0);
  });
});

describe("subtotalTiersFor currency conversion", () => {
  it("returns the authored EUR thresholds unchanged", () => {
    expect(subtotalTiersFor("EUR")).toEqual(SUBTOTAL_TIERS);
  });

  it("scales thresholds for a non-EUR currency using the shared PPP table (AED)", () => {
    const aed = subtotalTiersFor("AED");
    // AED prices ~3.95x EUR nominal per PPP_MULTIPLIER (AED 3.67 / EUR 0.93) —
    // never the raw EUR-scale numbers, and always in the same tier order.
    expect(aed).toHaveLength(3);
    expect(aed[0].minMinor).toBeGreaterThan(SUBTOTAL_TIERS[0].minMinor * 3);
    expect(aed[0].minMinor).toBeLessThan(SUBTOTAL_TIERS[0].minMinor * 5);
    expect(aed[0].rate).toBe(0.05);
    expect(aed[1].minMinor).toBeGreaterThan(aed[0].minMinor);
    expect(aed[2].minMinor).toBeGreaterThan(aed[1].minMinor);
  });

  it("volumeRate against AED-scale amounts uses the AED thresholds, not the EUR ones", () => {
    const aedFirst = subtotalTiersFor("AED")[0].minMinor;
    expect(volumeRate(aedFirst - 1, "AED")).toBe(0);
    expect(volumeRate(aedFirst, "AED")).toBe(0.05);
    // The same minor-unit amount under EUR thresholds is well past the first tier.
    expect(volumeRate(aedFirst, "EUR")).toBeGreaterThan(0.05);
  });

  it("zero-decimal currencies (HUF) get whole-unit thresholds, not cents-scale ones", () => {
    const huf = subtotalTiersFor("HUF");
    // HUF minor units ARE whole forints (no *100), so thresholds must be small
    // integers in that scale, not blown up 100x like a 2-decimal currency would be.
    expect(huf[0].minMinor).toBeGreaterThan(1000);
    expect(huf[0].minMinor).toBeLessThan(100000);
  });
});

describe("memberRate", () => {
  it("resolves the locked per-tier rates", () => {
    expect(memberRate("pro", false)).toBe(0.05);
    expect(memberRate("elite", false)).toBe(0.1);
    expect(memberRate("enterprise", false)).toBe(0.1);
  });

  it("lifetime members get the same rate as their tier", () => {
    expect(memberRate("pro", true)).toBe(0.05);
    expect(memberRate("elite", true)).toBe(0.1);
  });

  it("is zero for null/unknown tiers", () => {
    expect(memberRate(null, false)).toBe(0);
    expect(memberRate("nope", false)).toBe(0);
  });
});

describe("applyCartDiscount — EXCLUSIVE-MAX", () => {
  it("empty/zero cart discounts to nothing", () => {
    expect(applyCartDiscount(0)).toEqual({ discountMinor: 0, method: "none", rate: 0 });
  });

  it("picks volume when it's the largest", () => {
    // 69999 subtotal → 15% volume vs a 10% elite member vs no promo.
    const r = applyCartDiscount(69999, { memberTierSlug: "elite", promoRate: 0.05 });
    expect(r).toEqual({ discountMinor: Math.round(69999 * 0.15), method: "volume", rate: 0.15 });
  });

  it("picks member when it's the largest", () => {
    // 10000 subtotal → 0% volume, elite 10% member, no promo.
    const r = applyCartDiscount(10000, { memberTierSlug: "elite" });
    expect(r).toEqual({ discountMinor: 1000, method: "member", rate: 0.1 });
  });

  it("picks promo when it's the largest", () => {
    const r = applyCartDiscount(10000, { memberTierSlug: "pro", promoRate: 0.25 });
    expect(r).toEqual({ discountMinor: 2500, method: "promo", rate: 0.25 });
  });

  it("never stacks — ties go to the first candidate checked (volume)", () => {
    // 19999 subtotal → 5% volume == 5% pro member.
    const r = applyCartDiscount(19999, { memberTierSlug: "pro" });
    expect(r.method).toBe("volume");
    expect(r.rate).toBe(0.05);
  });

  it("caps combined intent at 30% even if a promo tries to exceed it", () => {
    const r = applyCartDiscount(100000, { promoRate: 0.5 });
    expect(r.rate).toBe(0.3);
    expect(r.discountMinor).toBe(30000);
    expect(r.method).toBe("promo");
  });

  it("never drops below zero on a negative subtotal", () => {
    expect(applyCartDiscount(-500, { promoRate: 0.5 }).discountMinor).toBe(0);
  });
});

describe("nextTierProgress", () => {
  it("reports the next unlock and how much is missing", () => {
    expect(nextTierProgress(0)).toEqual({ nextRate: 0.05, missingMinor: 19999 });
    expect(nextTierProgress(19999)).toEqual({ nextRate: 0.1, missingMinor: 20000 });
    expect(nextTierProgress(69999)).toBeNull();
    expect(nextTierProgress(100000)).toBeNull();
  });

  describe("appliedRate — no nudge when no volume tier would beat what's already applied", () => {
    it("an Elite member (10%) already beats the first (5%) tier, so it's skipped for the second (10% vs 10%, not a beat)", () => {
      // 0 subtotal: tier1 5% doesn't beat 10% applied, tier2 10% doesn't BEAT
      // (not strictly greater than) 10% applied either, only tier3 15% does.
      expect(nextTierProgress(0, "EUR", 0.1)).toEqual({ nextRate: 0.15, missingMinor: 69999 });
    });

    it("returns null once even the top volume tier can't beat the applied rate", () => {
      // Builder member locked at a rate above the top volume tier (30% cap
      // scenario aside) — nothing left to nudge toward.
      expect(nextTierProgress(0, "EUR", 0.2)).toBeNull();
    });

    it("defaults appliedRate to 0, matching the pre-existing (no-member) behavior", () => {
      expect(nextTierProgress(0, "EUR")).toEqual({ nextRate: 0.05, missingMinor: 19999 });
    });

    it("a rate strictly below a reachable tier still nudges normally", () => {
      // 5% member applied, 10000 subtotal: tier1 (5%) doesn't beat 5%, tier2
      // (10%) does.
      expect(nextTierProgress(10000, "EUR", 0.05)).toEqual({ nextRate: 0.1, missingMinor: 29999 });
    });
  });
});

describe("allocateProportional", () => {
  it("splits exactly to the total, last part absorbs the remainder", () => {
    const parts = allocateProportional(1000, [1, 1, 1]); // 333.33 each
    expect(parts.reduce((a, b) => a + b, 0)).toBe(1000);
    expect(parts).toEqual([333, 333, 334]);
  });

  it("is proportional to weights", () => {
    expect(allocateProportional(900, [100, 200])).toEqual([300, 600]);
  });

  it("handles zero/empty weights without dividing by zero", () => {
    expect(allocateProportional(500, [0, 0])).toEqual([0, 0]);
    expect(allocateProportional(500, [])).toEqual([]);
  });
});

