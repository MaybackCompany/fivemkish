/**
 * Stripe Price-ID FIELD selection — the single source of truth for WHICH
 * SubscriptionTier column a (billing-interval) pair reads.
 *
 * The concrete Price ID *strings* for pro/elite/archive are DB values on the
 * SubscriptionTier row (stripePriceId / stripeQuarterlyPriceId / ...); they are
 * not enumerable in code. What IS code behavior is the SELECTION: given a
 * billing interval, which column do we read? That mapping lived inline as two
 * switch statements in src/app/api/billing/intent/route.ts (getStripePriceId /
 * getSeatStripePriceId). This module extracts it so the price-derivation seam
 * (src/lib/resolve-price.ts) and — later, in ADR 0002 candidate 01c — the intent
 * route both import ONE definition instead of two copies drifting apart.
 *
 * Edge/client-safe: pure data + pure functions. No Prisma, Stripe, next-auth, or
 * node built-ins.
 */

/** The four billing intervals a subscription tier can carry. */
export type BillingInterval = "monthly" | "quarterly" | "yearly" | "lifetime";

/** SubscriptionTier column holding the plan Price ID for an interval. */
export type PriceIdField =
  | "stripePriceId"
  | "stripeQuarterlyPriceId"
  | "stripeYearlyPriceId"
  | "stripeLifetimePriceId";

/** SubscriptionTier column holding the per-seat extension Price ID. */
export type SeatPriceIdField =
  | "stripeSeatPriceMonthly"
  | "stripeSeatPriceQuarterly"
  | "stripeSeatPriceYearly"
  | "stripeSeatPriceLifetime";

/**
 * Which SubscriptionTier column getStripePriceId reads for `billing`.
 * MUST stay byte-identical to getStripePriceId's switch (intent route).
 */
export function priceIdField(billing: BillingInterval): PriceIdField {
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

/**
 * Which SubscriptionTier column getSeatStripePriceId reads for `billing`.
 * MUST stay byte-identical to getSeatStripePriceId's switch (intent route).
 */
export function seatPriceIdField(billing: BillingInterval): SeatPriceIdField {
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

/**
 * Read the concrete plan Price ID string off a SubscriptionTier row for
 * `billing`, using the shared field selection. Equivalent to the intent route's
 * getStripePriceId — kept here so the route (01c) can call one definition.
 */
export function selectStripePriceId(
  tier: Record<PriceIdField, string | null>,
  billing: BillingInterval,
): string | null {
  return tier[priceIdField(billing)];
}

/**
 * Read the concrete per-seat Price ID string off a SubscriptionTier row for
 * `billing`. Equivalent to the intent route's getSeatStripePriceId.
 */
export function selectSeatStripePriceId(
  tier: Record<SeatPriceIdField, string | null>,
  billing: BillingInterval,
): string | null {
  return tier[seatPriceIdField(billing)];
}

