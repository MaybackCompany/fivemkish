/**
 * PROOF: the resolve-price deep module reproduces the golden characterization
 * fixture byte-identical (ADR 0002, candidate 01b).
 *
 * price-characterization.test.ts (01a) froze today's price-derivation behavior
 * into src/lib/__fixtures__/price-golden.json by exercising the shipped
 * primitives directly. This test drives the SAME enumeration axes THROUGH the
 * new seam (resolvePrice / resolveEnterprisePackage / resolveAddon) and asserts
 * every field equals the committed golden values. If any combination diverges,
 * the MODULE is wrong — fix resolve-price.ts, never the golden.
 *
 * It reads the fixture as static JSON (the frozen source of truth), so it does
 * NOT recompute the golden and cannot drift with the generator.
 */

import { describe, it, expect } from "vitest";
import goldenFixture from "./__fixtures__/price-golden.json";
import {
  resolvePrice,
  resolveEnterprisePackage,
  resolveAddon,
  type PriceTier,
} from "./resolve-price";
import type { BillingInterval } from "./stripe-price-fields";
import { TIER1_CURRENCIES, type Tier1Currency } from "@/i18n/config";

// ---------------------------------------------------------------------------
// Golden fixture row shapes (mirror price-characterization.test.ts).
// ---------------------------------------------------------------------------

interface SubscriptionGoldenRow {
  tier: PriceTier;
  interval: BillingInterval;
  currency: Tier1Currency;
  seats: number;
  planMinor: number;
  planFormatted: string;
  seatUnitMinor: number;
  extraSeats: number;
  seatExtendedMinor: number;
  seatExtendedFormatted: string;
  stripePriceIdField: string;
  stripeSeatPriceIdField: string;
}

interface EnterpriseGoldenRow {
  slug: "base" | "branded" | "custom";
  hours: number;
  name: string;
  eurMinor: number;
  usdMinor: number;
  gbpMinor: number;
  aedMinor: number;
  stripePriceId: string | null;
  eurFormatted: string;
  usdFormatted: string;
  gbpFormatted: string;
  aedFormatted: string;
  stackTotalEur: number;
  savePercent: number;
}

interface AddonGoldenRow {
  usdBaseMinor: number;
  currency: Tier1Currency;
  localizedMinor: number;
  pppMinor: number;
  formatted: string;
}

const golden = goldenFixture as unknown as {
  meta: { counts: Record<string, number> };
  subscriptions: SubscriptionGoldenRow[];
  enterprise: EnterpriseGoldenRow[];
  addons: AddonGoldenRow[];
};

// ---------------------------------------------------------------------------
// 1. Subscriptions — 728 rows through resolvePrice.
// ---------------------------------------------------------------------------

describe("resolvePrice — reproduces the subscription golden byte-identical", () => {
  it("matches every committed subscription row", () => {
    expect(golden.subscriptions.length).toBe(
      golden.meta.counts.subscriptionRows,
    );

    for (const want of golden.subscriptions) {
      const got = resolvePrice({
        tier: want.tier,
        currency: want.currency,
        interval: want.interval,
        seats: want.seats,
      });

      const ctx = `${want.tier}/${want.interval}/${want.currency}/seats=${want.seats}`;

      // The golden only records rows the tier DEFINES, so every fixture row must
      // resolve to a defined price.
      expect(got.defined, ctx).toBe(true);

      // Amounts (minor units).
      expect(got.planMinor, `${ctx} planMinor`).toBe(want.planMinor);
      expect(got.seatUnitMinor, `${ctx} seatUnitMinor`).toBe(want.seatUnitMinor);
      expect(got.extraSeats, `${ctx} extraSeats`).toBe(want.extraSeats);
      expect(got.seatExtendedMinor, `${ctx} seatExtendedMinor`).toBe(
        want.seatExtendedMinor,
      );

      // Formatted strings (byte-identical display).
      expect(got.planFormatted, `${ctx} planFormatted`).toBe(want.planFormatted);
      expect(got.seatExtendedFormatted, `${ctx} seatExtendedFormatted`).toBe(
        want.seatExtendedFormatted,
      );

      // Stripe Price-ID FIELD selection.
      expect(got.stripePriceIdField, `${ctx} stripePriceIdField`).toBe(
        want.stripePriceIdField,
      );
      expect(got.stripeSeatPriceIdField, `${ctx} stripeSeatPriceIdField`).toBe(
        want.stripeSeatPriceIdField,
      );
    }
  });

  it("resolves archive's undefined intervals to defined:false (characterized absence)", () => {
    // archive defines only monthly + yearly. The golden simply has no row for
    // quarterly/lifetime; the seam must report that as `defined: false` with
    // null amounts rather than inventing a price.
    for (const interval of ["quarterly", "lifetime"] as const) {
      const got = resolvePrice({
        tier: "archive",
        currency: "USD",
        interval,
        seats: 1,
      });
      expect(got.defined, `archive/${interval}`).toBe(false);
      expect(got.planMinor).toBeNull();
      expect(got.planFormatted).toBeNull();
      expect(got.seatExtendedMinor).toBeNull();
      expect(got.seatExtendedFormatted).toBeNull();
    }
    // And the golden fixture indeed carries no archive quarterly/lifetime row.
    const archiveDefined = new Set(
      golden.subscriptions
        .filter((r) => r.tier === "archive")
        .map((r) => r.interval),
    );
    expect([...archiveDefined].sort()).toEqual(["monthly", "yearly"]);
  });
});

// ---------------------------------------------------------------------------
// 2. Enterprise packages — 3 rows through resolveEnterprisePackage, across all
//    four curated currencies (EUR/USD/GBP/AED).
// ---------------------------------------------------------------------------

describe("resolveEnterprisePackage — reproduces the enterprise golden byte-identical", () => {
  it("matches every package in every curated currency", () => {
    expect(golden.enterprise.length).toBe(golden.meta.counts.enterpriseRows);

    for (const want of golden.enterprise) {
      const cases = [
        { currency: "EUR" as const, minor: want.eurMinor, formatted: want.eurFormatted },
        { currency: "USD" as const, minor: want.usdMinor, formatted: want.usdFormatted },
        { currency: "GBP" as const, minor: want.gbpMinor, formatted: want.gbpFormatted },
        { currency: "AED" as const, minor: want.aedMinor, formatted: want.aedFormatted },
      ];

      for (const c of cases) {
        const got = resolveEnterprisePackage(want.slug, c.currency);
        const ctx = `${want.slug}/${c.currency}`;

        expect(got, ctx).not.toBeNull();
        if (!got) continue;

        expect(got.slug, `${ctx} slug`).toBe(want.slug);
        expect(got.hours, `${ctx} hours`).toBe(want.hours);
        expect(got.name, `${ctx} name`).toBe(want.name);
        expect(got.amountMinor, `${ctx} amountMinor`).toBe(c.minor);
        expect(got.formatted, `${ctx} formatted`).toBe(c.formatted);
        expect(got.stripePriceId, `${ctx} stripePriceId`).toBe(want.stripePriceId);
        expect(got.stackTotalEur, `${ctx} stackTotalEur`).toBe(want.stackTotalEur);
        expect(got.savePercent, `${ctx} savePercent`).toBe(want.savePercent);
      }
    }
  });

  it("returns null for an unknown slug (fail-soft at the seam)", () => {
    // @ts-expect-error — intentionally probing an out-of-domain slug.
    expect(resolveEnterprisePackage("nope", "EUR")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// 3. Addon PPP localization — 13 rows through resolveAddon.
// ---------------------------------------------------------------------------

describe("resolveAddon — reproduces the addon PPP golden byte-identical", () => {
  it("matches the localized $49 kit for every tier-1 currency", () => {
    expect(golden.addons.length).toBe(golden.meta.counts.addonRows);
    // Sanity: the golden covers exactly the tier-1 currency set.
    expect(golden.addons.map((a) => a.currency)).toEqual([...TIER1_CURRENCIES]);

    for (const want of golden.addons) {
      const got = resolveAddon(want.usdBaseMinor, want.currency);
      const ctx = `addon/${want.currency}`;

      expect(got.usdBaseMinor, `${ctx} usdBaseMinor`).toBe(want.usdBaseMinor);
      expect(got.localizedMinor, `${ctx} localizedMinor`).toBe(want.localizedMinor);
      expect(got.pppMinor, `${ctx} pppMinor`).toBe(want.pppMinor);
      expect(got.formatted, `${ctx} formatted`).toBe(want.formatted);
    }
  });
});

// ---------------------------------------------------------------------------
// 4. Combination count guard — prove the SAME 746 combos are driven through the
//    seam (728 subscriptions + 3 enterprise + 13 addons + 2 tier-stacks in the
//    golden; the seam covers the 744 that carry a resolve-* entry point).
// ---------------------------------------------------------------------------

describe("resolve-price proof — combination coverage", () => {
  it("drives the full golden combination set through the seam", () => {
    const { counts } = golden.meta;
    // Subscriptions + Enterprise (x4 currencies) + Addons all flow through
    // resolvePrice / resolveEnterprisePackage / resolveAddon respectively.
    expect(counts.subscriptionRows).toBe(728);
    expect(counts.enterpriseRows).toBe(3);
    expect(counts.addonRows).toBe(13);
    // Total golden rows (incl. the 2 tier-stack economics rows the enterprise
    // save% already folds in): 746.
    const total =
      counts.subscriptionRows +
      counts.enterpriseRows +
      counts.addonRows +
      counts.tierStackRows;
    expect(total).toBe(746);
  });
});

