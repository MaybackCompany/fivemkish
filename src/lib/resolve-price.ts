/**
 * resolve-price — the ONE deep module for price derivation (ADR 0002, cand 01).
 *
 * This is the single seam every price-showing surface will call (PricingPaths,
 * /for/*, QuizClient, LandingPage JSON-LD, checkout intent Price-ID selection —
 * migrated in 01c, NOT here). It answers, for a (tier, currency, interval, seats)
 * request: what base amount do we display, what is the seat-extended total, and
 * WHICH Stripe Price-ID column does the charge read.
 *
 * DEEP MODULE CONTRACT: this file owns NO math and NO switch logic of its own.
 * It composes the existing shipped primitives —
 *   - PRICING / formatMinorUnits / seatPriceMinor / localizedAddonMinor / pppPrice
 *     (src/lib/pricing-matrix.ts)
 *   - HOUR_PACKAGES / enterprisePackage (src/lib/enterprise-hours.ts)
 *   - ENTERPRISE_STACKS / stackTotalEur / savePercent (src/lib/offer-stack.ts)
 *   - priceIdField / seatPriceIdField (src/lib/stripe-price-fields.ts)
 * — so the derivation lives in exactly one place and stays byte-identical to
 * today's behavior (proven by the golden characterization fixture).
 *
 * EDGE / CLIENT SAFE: pure functions over the pricing libs only. It imports NO
 * Prisma, Stripe, next-auth, or node built-ins, so it can run in the Edge
 * runtime, in Server Components, and in the client bundle alike.
 *
 * CHARGED AMOUNTS live in Stripe (retrieved by Price ID + currency_options).
 * The amounts here are the DISPLAY copy that must mirror Stripe; the seam
 * returns the Price-ID FIELD selector so callers read the right DB column.
 */

import {
  PRICING,
  formatMinorUnits,
  seatPriceMinor,
  localizedAddonMinor,
  pppPrice,
  type TierPricing,
} from "./pricing-matrix";
import {
  ENTERPRISE_STACKS,
  stackTotalEur,
  savePercent,
} from "./offer-stack";
import {
  HOUR_PACKAGES,
  enterprisePackage,
  type HourPackage,
  type EnterprisePackageSlug,
} from "./enterprise-hours";
import {
  priceIdField,
  seatPriceIdField,
  type BillingInterval,
  type PriceIdField,
  type SeatPriceIdField,
} from "./stripe-price-fields";
import type { Tier1Currency } from "@/i18n/config";

// ---------------------------------------------------------------------------
// Subscription tiers that carry a PRICING row. `archive` defines only
// monthly + yearly (no quarterly/lifetime), which is itself part of the
// characterized behavior — resolvePrice reflects it via `defined`.
// ---------------------------------------------------------------------------
export type PriceTier = keyof typeof PRICING; // "pro" | "elite" | "archive" | "enterprise"

export interface ResolvePriceInput {
  tier: PriceTier;
  currency: Tier1Currency;
  interval: BillingInterval;
  /** Total seats (1 = solo, no extension). Values < 1 bill 0 extra seats. */
  seats: number;
}

export interface ResolvedPrice {
  tier: PriceTier;
  currency: Tier1Currency;
  interval: BillingInterval;
  seats: number;
  /**
   * Whether this tier defines this interval. `archive` has no quarterly/lifetime
   * row; when false, the amount fields are null and there is nothing to charge.
   */
  defined: boolean;
  /** Displayed base plan amount (minor units) from the PRICING matrix. */
  planMinor: number | null;
  /** Formatted base plan price (Intl currency). */
  planFormatted: string | null;
  /** Extra seats billed (max(0, seats - 1)). */
  extraSeats: number;
  /** Per-seat extension amount (minor units); 0 when there are no extra seats. */
  seatUnitMinor: number;
  /** plan + seatUnit * extraSeats (minor units) — the seat-extended total. */
  seatExtendedMinor: number | null;
  /** Formatted seat-extended total. */
  seatExtendedFormatted: string | null;
  /** SubscriptionTier column getStripePriceId reads for this interval. */
  stripePriceIdField: PriceIdField;
  /** SubscriptionTier column getSeatStripePriceId reads (meaningful when extraSeats>0). */
  stripeSeatPriceIdField: SeatPriceIdField;
}

/**
 * Derive the full price shape a caller needs for a (tier, currency, interval,
 * seats) request. Pure composition of the shipped pricing primitives — no math
 * is reimplemented here.
 *
 * Behavior notes preserved from the current surfaces:
 *  - extraSeats = max(0, seats - 1); solo (or 0) bills no seat extension.
 *  - seatUnitMinor is reported as 0 when there are no extra seats (mirrors the
 *    golden row: the per-seat figure only surfaces once a seat is actually
 *    billed), even though seatPriceMinor itself is always defined.
 *  - an undefined (tier, interval) pair (archive quarterly/lifetime) resolves to
 *    `defined: false` with null amounts — the app has no price to show/charge.
 */
export function resolvePrice(input: ResolvePriceInput): ResolvedPrice {
  const { tier, currency, interval, seats } = input;
  const tierPricing = PRICING[tier] as TierPricing;
  const row = tierPricing[interval];

  const extraSeats = Math.max(0, seats - 1);
  const stripePriceIdField = priceIdField(interval);
  const stripeSeatPriceIdField = seatPriceIdField(interval);

  if (!row) {
    return {
      tier,
      currency,
      interval,
      seats,
      defined: false,
      planMinor: null,
      planFormatted: null,
      extraSeats,
      seatUnitMinor: 0,
      seatExtendedMinor: null,
      seatExtendedFormatted: null,
      stripePriceIdField,
      stripeSeatPriceIdField,
    };
  }

  const planMinor = row[currency];
  const perSeatMinor = seatPriceMinor(planMinor, currency);
  const seatExtendedMinor = planMinor + perSeatMinor * extraSeats;

  return {
    tier,
    currency,
    interval,
    seats,
    defined: true,
    planMinor,
    planFormatted: formatMinorUnits(planMinor, currency),
    extraSeats,
    // Only surface the per-seat figure once a seat is actually billed (golden
    // parity); seatPriceMinor is always computable but the row reports 0 solo.
    seatUnitMinor: extraSeats > 0 ? perSeatMinor : 0,
    seatExtendedMinor,
    seatExtendedFormatted: formatMinorUnits(seatExtendedMinor, currency),
    stripePriceIdField,
    stripeSeatPriceIdField,
  };
}

// ---------------------------------------------------------------------------
// Enterprise one-time outcome packages (base / branded / custom).
// ---------------------------------------------------------------------------

export interface ResolvedEnterprisePackage {
  slug: EnterprisePackageSlug;
  hours: number;
  name: string;
  /** Owner-set outcome price (minor units) in the requested curated currency. */
  amountMinor: number;
  /** Formatted outcome price for that currency. */
  formatted: string;
  /** Concrete, importable Stripe Price ID (lives in code for Enterprise). */
  stripePriceId: string | null;
  /** Value-stack total (whole EUR) driving the card save%. */
  stackTotalEur: number;
  /** Save % vs the EUR pay price (the card's headline saving). */
  savePercent: number;
}

/** Enterprise packages expose curated amounts in these four currencies only. */
type EnterpriseCurrency = "EUR" | "USD" | "GBP" | "AED";

/** Map a curated Enterprise currency to its minor-units field on the package. */
function enterpriseAmountMinor(
  pkg: HourPackage,
  currency: EnterpriseCurrency,
): number {
  switch (currency) {
    case "EUR":
      return pkg.eurMinor;
    case "USD":
      return pkg.usdMinor;
    case "GBP":
      return pkg.gbpMinor;
    case "AED":
      return pkg.aedMinor;
  }
}

/**
 * Resolve an Enterprise outcome package (base | branded | custom) in one of its
 * curated currencies (EUR/USD/GBP/AED). Composes enterprisePackage +
 * ENTERPRISE_STACKS + stackTotalEur + savePercent; the save% mirrors the card's
 * math exactly (stackTotalEur vs the EUR pay price, regardless of the display
 * currency requested — the card headline saving is EUR-anchored).
 *
 * Returns null for an unknown slug so callers fail soft (no throw at the seam).
 */
export function resolveEnterprisePackage(
  slug: EnterprisePackageSlug,
  currency: EnterpriseCurrency,
): ResolvedEnterprisePackage | null {
  const pkg = enterprisePackage(slug);
  if (!pkg) return null;

  const stack = ENTERPRISE_STACKS[slug];
  const totalEur = stackTotalEur(stack);
  const payEur = pkg.eurMinor / 100; // stack totals are whole euros
  const amountMinor = enterpriseAmountMinor(pkg, currency);

  return {
    slug: pkg.slug,
    hours: pkg.hours,
    name: pkg.name,
    amountMinor,
    formatted: formatMinorUnits(amountMinor, currency),
    stripePriceId: pkg.stripePriceId,
    stackTotalEur: totalEur,
    savePercent: savePercent(payEur, totalEur),
  };
}

/** All Enterprise package slugs, in catalog order. */
export const ENTERPRISE_SLUGS: EnterprisePackageSlug[] = HOUR_PACKAGES.map(
  (p) => p.slug,
);

// ---------------------------------------------------------------------------
// One-time addon PPP localization (order bumps). Same seam so every price
// derivation goes through resolve-price.
// ---------------------------------------------------------------------------

export interface ResolvedAddon {
  /** USD minor-units base the addon is priced from. */
  usdBaseMinor: number;
  currency: Tier1Currency;
  /** Localized charge/display amount (minor units) via the shared PPP helper. */
  localizedMinor: number;
  /** Raw PPP-converted amount (minor units) — the primitive behind localizedMinor. */
  pppMinor: number;
  /** Formatted localized amount. */
  formatted: string;
}

/**
 * Resolve a one-time addon (order bump) priced from a USD minor-units base into
 * the requested tier-1 currency. Thin wrapper over localizedAddonMinor (the same
 * helper the checkout UI and billing intent use), so the shown price and the
 * charged price always agree. pppMinor is surfaced alongside for parity checks.
 */
export function resolveAddon(
  usdBaseMinor: number,
  currency: Tier1Currency,
): ResolvedAddon {
  const localizedMinor = localizedAddonMinor(usdBaseMinor, currency);
  return {
    usdBaseMinor,
    currency,
    localizedMinor,
    pppMinor: pppPrice(usdBaseMinor, currency),
    formatted: formatMinorUnits(localizedMinor, currency),
  };
}

