// Discount engine for the multi-item store cart. Single source of truth shared
// by the server (POST /api/billing/cart-checkout) and the store UI so the
// displayed savings can never drift from the charged amount.
//
// Locked spec: docs/DECISIONS.md "Marketplace (2026-07-10 evening grill)".
// EXCLUSIVE-MAX: the applied discount is the LARGEST of {volume, member,
// promo} — never stacked. Capped at 30%. All amounts are minor units.

import { PPP_MULTIPLIER, localizedAddonMinor } from "./pricing-matrix";

export interface SubtotalTier {
  /** Eligible-subtotal threshold (currency minor units) that unlocks `rate`. */
  minMinor: number;
  /** Discount rate as a 0..1 fraction. */
  rate: number;
}

/**
 * Eligible-subtotal ladder (replaces the old item-count ladder). Thresholds
 * are authored in EUR-scale minor units — 199.99 / 399.99 / 699.99 — per the
 * marketplace grill. `subtotalTiersFor` re-derives the equivalent threshold in
 * any other charge currency using the SAME PPP table `localizedAddonMinor`
 * prices add-ons with, so an AED cart (~4x EUR nominal) doesn't mis-tier
 * against EUR-denominated thresholds.
 */
export const SUBTOTAL_TIERS: readonly SubtotalTier[] = [
  { minMinor: 19999, rate: 0.05 },
  { minMinor: 39999, rate: 0.1 },
  { minMinor: 69999, rate: 0.15 },
] as const;

const TIER_BASE_RATE = PPP_MULTIPLIER.EUR; // thresholds above are authored in EUR

/** Re-derive SUBTOTAL_TIERS in `currency`'s minor units via the shared PPP table. */
export function subtotalTiersFor(currency: string): SubtotalTier[] {
  const ccy = currency.toUpperCase();
  if (ccy === "EUR") return SUBTOTAL_TIERS.slice();
  // Recover the USD-cents equivalent of the EUR threshold, then localize it the
  // same way an add-on price would be (handles zero-decimal currencies too).
  return SUBTOTAL_TIERS.map((t) => ({
    minMinor: localizedAddonMinor(Math.round(t.minMinor / TIER_BASE_RATE), ccy),
    rate: t.rate,
  }));
}

/** Highest volume-discount rate (0..1) unlocked by `subtotalMinor` in `currency`. */
export function volumeRate(subtotalMinor: number, currency = "EUR"): number {
  return subtotalTiersFor(currency).reduce((r, t) => (subtotalMinor >= t.minMinor ? t.rate : r), 0);
}

const MEMBER_RATES: Readonly<Record<string, number>> = {
  pro: 0.05, // "Builder" tier (DB slug "pro")
  elite: 0.1,
  enterprise: 0.1,
};

/**
 * Member discount rate (0..1) for a signed-in buyer's tier. `isLifetime` is
 * accepted for call-site symmetry with `resolveBillingTier`'s shape — a
 * lifetime member gets the SAME rate as their tier, no separate schedule.
 */
export function memberRate(tierSlug: string | null | undefined, isLifetime: boolean): number {
  void isLifetime;
  if (!tierSlug) return 0;
  return MEMBER_RATES[tierSlug.toLowerCase()] ?? 0;
}

export type CartDiscountMethod = "volume" | "promo" | "member" | "none";

export interface CartDiscountOptions {
  /** Promo rate as a 0..1 fraction (Stripe percent_off, or amount_off/subtotal). */
  promoRate?: number;
  memberTierSlug?: string | null;
  isLifetime?: boolean;
  /** Charge currency; drives the subtotal-tier thresholds. Defaults to EUR. */
  currency?: string;
}

export interface CartDiscount {
  /** Applied discount in minor units. */
  discountMinor: number;
  method: CartDiscountMethod;
  /** Applied rate as a 0..1 fraction (post-cap). */
  rate: number;
}

/** Discount cap retained from the old top volume tier — no combo ever exceeds this. */
export const MAX_DISCOUNT_RATE = 0.3;

/**
 * Resolve the cart discount. EXCLUSIVE-MAX: applies whichever of
 * {volume, member, promo} is largest — never stacked — capped at 30%.
 */
export function applyCartDiscount(subtotalMinor: number, opts: CartDiscountOptions = {}): CartDiscount {
  const currency = opts.currency ?? "EUR";
  const candidates: { rate: number; method: CartDiscountMethod }[] = [
    { rate: volumeRate(subtotalMinor, currency), method: "volume" },
    { rate: memberRate(opts.memberTierSlug ?? null, opts.isLifetime ?? false), method: "member" },
    { rate: opts.promoRate ?? 0, method: "promo" },
  ];
  const best = candidates.reduce((a, b) => (b.rate > a.rate ? b : a), { rate: 0, method: "none" as CartDiscountMethod });
  const rate = Math.min(best.rate, MAX_DISCOUNT_RATE);
  const safeSubtotal = Math.max(0, subtotalMinor);
  const discountMinor = rate > 0 ? Math.round(safeSubtotal * rate) : 0;
  return { discountMinor, method: rate > 0 ? best.method : "none", rate };
}

export interface NextTierProgress {
  /** Rate (0..1) unlocked by reaching the next tier. */
  nextRate: number;
  /** Minor units still needed to reach it. */
  missingMinor: number;
}

/**
 * "Add X more to unlock Y%" progress — null once the top tier is unlocked, OR
 * once no remaining volume tier would BEAT `appliedRate` (the rate actually
 * charged right now — volume/member/promo, whichever EXCLUSIVE-MAX picked).
 * Without this a member already on a rate no volume tier can beat (e.g. Elite
 * 10% vs a 5% first tier) sees a false "spend more to unlock 5%" nudge.
 */
export function nextTierProgress(
  subtotalMinor: number,
  currency = "EUR",
  appliedRate = 0,
): NextTierProgress | null {
  const next = subtotalTiersFor(currency).find((t) => subtotalMinor < t.minMinor && t.rate > appliedRate);
  if (!next) return null;
  return { nextRate: next.rate, missingMinor: next.minMinor - subtotalMinor };
}

/**
 * Split `total` minor units across `weights` proportionally, so the parts sum
 * EXACTLY to `total` (the last part absorbs the rounding remainder). Used by the
 * cart webhook to record each Purchase row's real discounted share in the charge
 * currency, instead of the undiscounted list price. Zero/empty weights → zeros.
 */
export function allocateProportional(total: number, weights: number[]): number[] {
  const sum = weights.reduce((n, w) => n + w, 0);
  if (sum <= 0) return weights.map(() => 0);
  const out: number[] = [];
  let allocated = 0;
  for (let i = 0; i < weights.length; i++) {
    const share = i === weights.length - 1 ? total - allocated : Math.round((total * weights[i]) / sum);
    out.push(share);
    allocated += share;
  }
  return out;
}

