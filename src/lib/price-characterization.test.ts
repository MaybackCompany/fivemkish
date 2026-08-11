/**
 * GOLDEN CHARACTERIZATION HARNESS — price behavior (ADR 0002, candidate 01).
 *
 * Purpose: freeze TODAY'S price-derivation behavior as a byte-identical golden
 * table BEFORE the `resolvePrice(tier, currency, interval, seats)` refactor.
 * The later refactor must reproduce this fixture EXACTLY, proving the seam is
 * behavior-preserving.
 *
 * This test does NOT reimplement any price math. It exercises the CURRENT,
 * shipped functions:
 *   - PRICING matrix rows           (src/lib/pricing-matrix.ts)
 *   - formatMinorUnits              (display string)
 *   - seatPriceMinor                (per-seat 30% extension, pretty-rounded)
 *   - localizedAddonMinor / pppPrice (PPP one-time addon localization)
 *   - HOUR_PACKAGES + enterprise stacks (Enterprise one-time packages)
 *   - offer-stack save% math        (stackTotalEur / savePercent)
 *
 * Stripe Price-ID SELECTION (getStripePriceId in
 * src/app/api/billing/intent/route.ts): that route module cannot be imported
 * into a unit test without side effects (it constructs a Stripe client, imports
 * the Prisma db singleton, next-auth, discord, email, etc. at module load). AND
 * the concrete per-tier Price ID *strings* for pro/elite/archive do not live in
 * code at all — they are DB columns on the SubscriptionTier row
 * (stripePriceId / stripeQuarterlyPriceId / stripeYearlyPriceId /
 * stripeLifetimePriceId, + the parallel stripeSeatPrice* columns). So there is
 * nothing static to snapshot for those.
 *
 * What IS deterministic and IS captured here:
 *   1. The billing -> DB-field SELECTION MAPPING that getStripePriceId /
 *      getSeatStripePriceId use (re-derived below as pure functions that MUST
 *      stay identical to the route's switch statements — see PRICE_ID_FIELD /
 *      SEAT_PRICE_ID_FIELD). resolvePrice must return the same field selection.
 *   2. The concrete, importable Enterprise package Stripe Price ID strings
 *      (HOUR_PACKAGES[].stripePriceId), which DO live in code.
 *
 * FIRST RUN records the golden into src/lib/__fixtures__/price-golden.json.
 * SUBSEQUENT RUNS assert against it (fails on any drift). Regenerate with the
 * update flag documented at the bottom of this file.
 */

import { describe, it, expect } from "vitest";
import {
  PRICING,
  formatMinorUnits,
  seatPriceMinor,
  localizedAddonMinor,
  pppPrice,
  type TierPricing,
} from "./pricing-matrix";
import {
  HOUR_PACKAGES,
  type HourPackage,
} from "./enterprise-hours";
import {
  ENTERPRISE_STACKS,
  TIER_STACKS,
  stackTotalEur,
  savePercent,
} from "./offer-stack";
import { TIER1_CURRENCIES, type Tier1Currency } from "@/i18n/config";

// ---------------------------------------------------------------------------
// Enumeration axes
// ---------------------------------------------------------------------------

// Subscription tiers that carry a PRICING row. `archive` has no quarterly /
// lifetime rows (see PRICING); the table below only emits intervals a tier
// actually defines, which is itself part of the characterized behavior.
const SUB_TIERS = ["pro", "elite", "archive", "enterprise"] as const;
type SubTier = (typeof SUB_TIERS)[number];

const INTERVALS = ["monthly", "quarterly", "yearly", "lifetime"] as const;
type Interval = (typeof INTERVALS)[number];

// Representative seat counts: 0 (guard: below the 1-seat floor), 1 (solo, no
// extension), 2 (one extra seat), 5 (four extra seats).
const SEAT_COUNTS = [0, 1, 2, 5] as const;

// ---------------------------------------------------------------------------
// Stripe Price-ID SELECTION — re-derived pure mappings.
//
// These MUST stay byte-identical to the switch statements in
// src/app/api/billing/intent/route.ts (getStripePriceId + getSeatStripePriceId).
// They capture WHICH DB field a (tier, billing) pair selects. The concrete ID
// string is a DB value (not enumerable here); the SELECTION is the code
// behavior resolvePrice must preserve.
// ---------------------------------------------------------------------------

type PriceIdField =
  | "stripePriceId"
  | "stripeQuarterlyPriceId"
  | "stripeYearlyPriceId"
  | "stripeLifetimePriceId";

type SeatPriceIdField =
  | "stripeSeatPriceMonthly"
  | "stripeSeatPriceQuarterly"
  | "stripeSeatPriceYearly"
  | "stripeSeatPriceLifetime";

/** Mirror of getStripePriceId's switch (route.ts). */
function priceIdField(billing: Interval): PriceIdField {
  switch (billing) {
    case "monthly":
      return "stripePriceId";
    case "quarterly":
      return "stripeQuarterlyPriceId";
    case "yearly":
      return "stripeYearlyPriceId";
    case "lifetime":
      return "stripeLifetimePriceId";
  }
}

/** Mirror of getSeatStripePriceId's switch (route.ts). */
function seatPriceIdField(billing: Interval): SeatPriceIdField {
  switch (billing) {
    case "monthly":
      return "stripeSeatPriceMonthly";
    case "quarterly":
      return "stripeSeatPriceQuarterly";
    case "yearly":
      return "stripeSeatPriceYearly";
    case "lifetime":
      return "stripeSeatPriceLifetime";
  }
}

// ---------------------------------------------------------------------------
// Golden row shapes
// ---------------------------------------------------------------------------

interface SubscriptionGoldenRow {
  tier: SubTier;
  interval: Interval;
  currency: Tier1Currency;
  seats: number;
  /** Displayed base plan amount (minor units) from the PRICING matrix. */
  planMinor: number;
  /** Formatted plan price string (Intl currency). */
  planFormatted: string;
  /** Per-seat extension amount (minor units); 0 when no extra seats. */
  seatUnitMinor: number;
  /** Extra seats billed (max(0, seats-1)). */
  extraSeats: number;
  /** plan + seatUnit*extraSeats (minor units) — the seat-extended total. */
  seatExtendedMinor: number;
  /** Formatted seat-extended total. */
  seatExtendedFormatted: string;
  /** DB field getStripePriceId selects for this interval. */
  stripePriceIdField: PriceIdField;
  /** DB field getSeatStripePriceId selects (only meaningful when extraSeats>0). */
  stripeSeatPriceIdField: SeatPriceIdField;
}

interface EnterpriseGoldenRow {
  slug: HourPackage["slug"];
  hours: number;
  name: string;
  /** Owner-set outcome prices, minor units, per curated currency. */
  eurMinor: number;
  usdMinor: number;
  gbpMinor: number;
  aedMinor: number;
  /** Concrete, importable Stripe Price ID (lives in code, unlike sub tiers). */
  stripePriceId: string | null;
  /** Formatted curated prices. */
  eurFormatted: string;
  usdFormatted: string;
  gbpFormatted: string;
  aedFormatted: string;
  /** Value-stack economics driving the card save%. */
  stackTotalEur: number;
  savePercent: number;
}

/** One-time addon PPP localization (order bumps): $49 kit across currencies. */
interface AddonGoldenRow {
  usdBaseMinor: number;
  currency: Tier1Currency;
  localizedMinor: number;
  pppMinor: number;
  formatted: string;
}

// ---------------------------------------------------------------------------
// Table builders (pure — call the SHIPPED functions only)
// ---------------------------------------------------------------------------

function buildSubscriptionTable(): SubscriptionGoldenRow[] {
  const rows: SubscriptionGoldenRow[] = [];
  for (const tier of SUB_TIERS) {
    const tierPricing = PRICING[tier] as TierPricing;
    for (const interval of INTERVALS) {
      const row = tierPricing[interval];
      // Skip intervals a tier does not define (archive: no quarterly/lifetime).
      // That the row is absent is itself characterized (it simply produces no
      // golden entry, exactly as the app has no price to show/charge).
      if (!row) continue;
      for (const currency of TIER1_CURRENCIES) {
        const planMinor = row[currency];
        const seatUnitMinor = seatPriceMinor(planMinor, currency);
        for (const seats of SEAT_COUNTS) {
          const extraSeats = Math.max(0, seats - 1);
          const seatExtendedMinor = planMinor + seatUnitMinor * extraSeats;
          rows.push({
            tier,
            interval,
            currency,
            seats,
            planMinor,
            planFormatted: formatMinorUnits(planMinor, currency),
            seatUnitMinor: extraSeats > 0 ? seatUnitMinor : 0,
            extraSeats,
            seatExtendedMinor,
            seatExtendedFormatted: formatMinorUnits(seatExtendedMinor, currency),
            stripePriceIdField: priceIdField(interval),
            stripeSeatPriceIdField: seatPriceIdField(interval),
          });
        }
      }
    }
  }
  return rows;
}

function buildEnterpriseTable(): EnterpriseGoldenRow[] {
  return HOUR_PACKAGES.map((pkg) => {
    const stack = ENTERPRISE_STACKS[pkg.slug];
    const totalEur = stackTotalEur(stack);
    // Enterprise cards derive save% from stackTotalEur vs the EUR pay price
    // (eurMinor is minor units; the stack total is whole euros).
    const payEur = pkg.eurMinor / 100;
    return {
      slug: pkg.slug,
      hours: pkg.hours,
      name: pkg.name,
      eurMinor: pkg.eurMinor,
      usdMinor: pkg.usdMinor,
      gbpMinor: pkg.gbpMinor,
      aedMinor: pkg.aedMinor,
      stripePriceId: pkg.stripePriceId,
      eurFormatted: formatMinorUnits(pkg.eurMinor, "EUR"),
      usdFormatted: formatMinorUnits(pkg.usdMinor, "USD"),
      gbpFormatted: formatMinorUnits(pkg.gbpMinor, "GBP"),
      aedFormatted: formatMinorUnits(pkg.aedMinor, "AED"),
      stackTotalEur: totalEur,
      savePercent: savePercent(payEur, totalEur),
    };
  });
}

function buildAddonTable(): AddonGoldenRow[] {
  // The canonical order-bump base is a $49 kit (USD minor units). Characterize
  // its PPP localization across every tier-1 currency (both the charge path and
  // the checkout UI use localizedAddonMinor).
  const usdBaseMinor = 4900;
  return TIER1_CURRENCIES.map((currency) => ({
    usdBaseMinor,
    currency,
    localizedMinor: localizedAddonMinor(usdBaseMinor, currency),
    pppMinor: pppPrice(usdBaseMinor, currency),
    formatted: formatMinorUnits(localizedAddonMinor(usdBaseMinor, currency), currency),
  }));
}

/** Subscription-tier value-stack economics (Builder/Elite card save%). */
function buildTierStackTable(): { tier: "pro" | "elite"; stackTotalEur: number }[] {
  return (Object.keys(TIER_STACKS) as ("pro" | "elite")[]).map((tier) => ({
    tier,
    stackTotalEur: stackTotalEur(TIER_STACKS[tier]),
  }));
}

// ---------------------------------------------------------------------------
// The golden table + assertion
// ---------------------------------------------------------------------------

describe("price characterization — golden baseline", () => {
  const subscriptionTable = buildSubscriptionTable();
  const enterpriseTable = buildEnterpriseTable();
  const addonTable = buildAddonTable();
  const tierStackTable = buildTierStackTable();

  const golden = {
    // A short header documenting how the table was produced. Bump `version`
    // ONLY on an intentional, reviewed behavior change to the price engine.
    meta: {
      version: 1,
      description:
        "Golden characterization of current price-derivation behavior (ADR 0002 candidate 01). " +
        "resolvePrice must reproduce this byte-identical.",
      axes: {
        tiers: SUB_TIERS,
        intervals: INTERVALS,
        currencies: TIER1_CURRENCIES,
        seatCounts: SEAT_COUNTS,
        enterprisePackages: HOUR_PACKAGES.map((p) => p.slug),
      },
      counts: {
        subscriptionRows: subscriptionTable.length,
        enterpriseRows: enterpriseTable.length,
        addonRows: addonTable.length,
        tierStackRows: tierStackTable.length,
      },
      priceIdSelectionNote:
        "Concrete Stripe Price ID strings for pro/elite/archive live in the " +
        "SubscriptionTier DB row (not in code); only the billing->field " +
        "SELECTION is captured. Enterprise package IDs are captured concretely.",
    },
    subscriptions: subscriptionTable,
    enterprise: enterpriseTable,
    addons: addonTable,
    tierStacks: tierStackTable,
  };

  it("matches the committed golden fixture (byte-identical)", async () => {
    // toMatchFileSnapshot writes the fixture on first run / with -u, and
    // asserts equality thereafter. Deterministic JSON (stable key order via the
    // object literal above; arrays in enumeration order) => stable diff.
    await expect(JSON.stringify(golden, null, 2) + "\n").toMatchFileSnapshot(
      "./__fixtures__/price-golden.json",
    );
  });

  // Belt-and-suspenders guards so an accidental empty/partial enumeration can
  // never silently record an empty golden.
  it("enumerates the expected number of subscription combinations", () => {
    // pro/elite/enterprise each define all 4 intervals; archive defines 2
    // (monthly, yearly). rows = definedIntervals x 13 currencies x 4 seatCounts.
    const definedIntervalCount =
      /* pro    */ 4 +
      /* elite  */ 4 +
      /* archive*/ 2 +
      /* enterp */ 4;
    const expected =
      definedIntervalCount * TIER1_CURRENCIES.length * SEAT_COUNTS.length;
    expect(subscriptionTable.length).toBe(expected);
  });

  it("captures every enterprise package", () => {
    expect(enterpriseTable.length).toBe(HOUR_PACKAGES.length);
    for (const row of enterpriseTable) {
      // The importable concrete Price IDs are the thing sub tiers lack.
      expect(row.stripePriceId).toMatch(/^price_/);
    }
  });

  it("captures the PPP addon localization for every tier-1 currency", () => {
    expect(addonTable.length).toBe(TIER1_CURRENCIES.length);
  });
});

