// billing-display — derived savings figures for the pricing cards.
//
// Every number here is DERIVED from resolvePrice (the one price seam, ADR 0002),
// never hardcoded, so the savings copy can never disagree with the displayed or
// charged price. Display-only: nothing in this file touches charging.
//
// Rounding stance: savings amounts round DOWN to whole currency units and
// break-even months round UP, so the copy always under-claims. A slightly
// smaller "save X" is defensible; an inflated one is not.

import { resolvePrice, type PriceTier } from "./resolve-price";
import { formatMinorUnits } from "./pricing-matrix";
import { isZeroDecimal, type Tier1Currency } from "@/i18n/config";

/** Subscription tiers the pricing cards sell (enterprise is one-time packages). */
export type SubscriptionTier = Extract<PriceTier, "pro" | "elite">;

export interface YearlySavings {
  /** Percent saved vs paying monthly for 12 months (rounded to nearest int). */
  pct: number;
  /** Money saved per year vs 12x monthly, minor units, floored to whole units. */
  amountMinor: number;
  /** amountMinor formatted without trailing .00 (whole-unit figure). */
  amountFormatted: string;
}

/** Strip a whole-unit currency string of its zero cents ("156,00 €" -> "156 €"). */
function stripZeroCents(formatted: string): string {
  return formatted.replace(/[.,]00(?!\d)/, "");
}

/** Floor a minor-units amount to whole currency units (no-op for zero-decimal). */
function floorToWholeUnits(minor: number, currency: Tier1Currency): number {
  return isZeroDecimal(currency) ? minor : Math.floor(minor / 100) * 100;
}

/** Seat-extended plan amount for a cadence (falls back to the base amount). */
function amountMinorFor(
  tier: SubscriptionTier,
  currency: Tier1Currency,
  interval: "monthly" | "yearly" | "lifetime",
  seats: number,
): number | null {
  const r = resolvePrice({ tier, currency, interval, seats });
  return r.seatExtendedMinor ?? r.planMinor;
}

/**
 * Yearly vs 12x monthly (seat-extended, so team pricing stays honest), both
 * read from resolvePrice. Returns null when either cadence is undefined or
 * there is nothing saved.
 */
export function yearlySavings(
  tier: SubscriptionTier,
  currency: Tier1Currency,
  seats: number = 1,
): YearlySavings | null {
  const monthly = amountMinorFor(tier, currency, "monthly", seats);
  const yearly = amountMinorFor(tier, currency, "yearly", seats);
  if (!monthly || !yearly) return null;
  const rawSaved = monthly * 12 - yearly;
  if (rawSaved <= 0) return null;
  const pct = Math.round((rawSaved / (monthly * 12)) * 100);
  const amountMinor = floorToWholeUnits(rawSaved, currency);
  return {
    pct,
    amountMinor,
    amountFormatted: stripZeroCents(formatMinorUnits(amountMinor, currency)),
  };
}

/**
 * First month where cumulative monthly payments meet or pass the lifetime
 * price — "pays for itself in N months". Null when either price is missing.
 */
export function lifetimeBreakEvenMonths(
  tier: SubscriptionTier,
  currency: Tier1Currency,
  seats: number = 1,
): number | null {
  const monthly = amountMinorFor(tier, currency, "monthly", seats);
  const lifetime = amountMinorFor(tier, currency, "lifetime", seats);
  if (!monthly || !lifetime) return null;
  return Math.ceil(lifetime / monthly);
}

