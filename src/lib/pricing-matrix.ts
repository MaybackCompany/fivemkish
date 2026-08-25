/**
 * Pricing matrix — SINGLE SOURCE OF TRUTH.
 *
 * This file is imported by:
 *   1. `<Price />` component (display)
 *   2. `scripts/setup-stripe-currencies.ts` (Stripe currency_options)
 *
 * INVARIANT: the amount displayed to the user MUST equal the amount Stripe
 * charges. If this matrix drifts from Stripe, we commit fraud. Always run
 * `pnpm tsx scripts/setup-stripe-currencies.ts` after editing any row.
 *
 * All amounts are in MINOR UNITS (cents for 2-decimal currencies;
 * WHOLE UNITS for zero-decimal currencies like HUF).
 *
 * Rounding rules: PPP-adjusted, psychologically clean endings
 * ($54.99, €49.99, ¥4,999, Ft 19,900 — never .37 or .61).
 */

import {
  CURRENCY_META,
  isZeroDecimal,
  type Tier1Currency,
} from "@/i18n/config";

export type PriceRow = Record<Tier1Currency, number>;

export interface TierPricing {
  monthly: PriceRow;
  yearly: PriceRow;
  quarterly?: PriceRow;
  lifetime?: PriceRow;
}

/** Immutable public EUR offer. Legacy `pro`/`elite` slugs stay internal. */
export const PUBLIC_EUR_PRICING = {
  pro: { monthly: 4_900, yearly: 39_900 },
  elite: { monthly: 19_900, yearly: 166_900 },
} as const;

/* ─── Subscription tiers ──────────────────────────────────────────────
 * USD base prices MUST equal the Stripe-charged amount (DB-synced via stripePriceId).
 * The authoritative numbers live in the PRICING rows below — do NOT restate them
 * here, since a duplicated figure silently drifts the moment a row is repriced.
 * (yearly/lifetime USD likewise mirror the DB tier amounts.)
 * Other currencies are PPP-adjusted and rounded to local price points.
 * Membership/VIP monthly and yearly EUR are the approved public contract and
 * intentionally override the older PPP rows. The billing intent verifies those
 * four Stripe currency options before it creates a charge.
 * HUF is zero-decimal — stored in whole forints (19900 = 19,900 Ft).
 */
export const PRICING = {
  pro: {
    monthly: {
      USD: 4399, EUR: PUBLIC_EUR_PRICING.pro.monthly, GBP: 3299, CAD: 5999, AUD: 6799,
      BRL: 10099, MXN: 38099, INR: 158399, PLN: 16099, AED: 16336,
      MAD: 21999, UAH: 87999, HUF: 7700,
    },
    yearly: {
      USD: 34499, EUR: PUBLIC_EUR_PRICING.pro.yearly, GBP: 25799, CAD: 47299, AUD: 53499,
      BRL: 79299, MXN: 298399, INR: 1241999, PLN: 125899, AED: 128570,
      MAD: 172499, UAH: 689999, HUF: 60400,
    },
    quarterly: {
      USD: 11499, EUR: 9999, GBP: 8599, CAD: 15799, AUD: 17799,
      BRL: 26399, MXN: 99499, INR: 413999, PLN: 41999, AED: 42996,
      MAD: 57499, UAH: 229999, HUF: 20100,
    },
    lifetime: {
      USD: 40399, EUR: 34999, GBP: 30199, CAD: 55299, AUD: 62599,
      BRL: 92899, MXN: 349499, INR: 1454399, PLN: 147499, AED: 150496,
      MAD: 201999, UAH: 807999, HUF: 70700,
    },
  },
  elite: {
    monthly: {
      USD: 11499, EUR: PUBLIC_EUR_PRICING.elite.monthly, GBP: 8599, CAD: 15799, AUD: 17799,
      BRL: 26399, MXN: 99499, INR: 413999, PLN: 41999, AED: 42996,
      MAD: 57499, UAH: 229999, HUF: 20100,
    },
    // EUR is fixed by the clean-launch offer contract. Stripe currency options
    // are immutable, so production needs a separately authorized price rebuild;
    // until then the checkout server fails closed on any mismatch.
    yearly: {
      USD: 57699, EUR: PUBLIC_EUR_PRICING.elite.yearly, GBP: 43099, CAD: 78999, AUD: 89299,
      BRL: 132699, MXN: 498799, INR: 2075999, PLN: 210399, AED: 214996,
      MAD: 288499, UAH: 1152999, HUF: 100900,
    },
    quarterly: {
      USD: 31099, EUR: 26999, GBP: 23299, CAD: 42599, AUD: 48199,
      BRL: 71499, MXN: 268999, INR: 1119599, PLN: 113499, AED: 116096,
      MAD: 155499, UAH: 621999, HUF: 54400,
    },
    lifetime: {
      USD: 69199, EUR: 59999, GBP: 51799, CAD: 94799, AUD: 107299,
      BRL: 159199, MXN: 598599, INR: 2491199, PLN: 252599, AED: 257996,
      MAD: 345999, UAH: 1383999, HUF: 121100,
    },
  },
  archive: {
    monthly: {
      USD: 999, EUR: 899, GBP: 799, CAD: 1399, AUD: 1499,
      BRL: 2300, MXN: 8900, INR: 34900, PLN: 3900, AED: 3900,
      MAD: 4900, UAH: 19900, HUF: 1700,
    },
    yearly: {
      USD: 7999, EUR: 7499, GBP: 6499, CAD: 10999, AUD: 12499,
      BRL: 18900, MXN: 72900, INR: 299900, PLN: 29900, AED: 29900,
      MAD: 39900, UAH: 159900, HUF: 13900,
    },
  },
  enterprise: {
    monthly: {
      USD: 48999, EUR: 55599, GBP: 47799, CAD: 81899, AUD: 92699,
      BRL: 137499, MXN: 517299, INR: 2152799, PLN: 218299, AED: 219499,
      MAD: 298999, UAH: 1195999, HUF: 104600,
    },
    yearly: {
      USD: 479999, EUR: 557799, GBP: 479799, CAD: 821699, AUD: 929699,
      BRL: 1379499, MXN: 5188299, INR: 21592799, PLN: 2189299, AED: 2201299,
      MAD: 2998999, UAH: 11995999, HUF: 1049600,
    },
    quarterly: {
      USD: 159799, EUR: 148599, GBP: 127799, CAD: 218899, AUD: 247699,
      BRL: 367499, MXN: 1382299, INR: 5752799, PLN: 583299, AED: 586499,
      MAD: 798999, UAH: 3195999, HUF: 279600,
    },
    lifetime: {
      USD: 709999, EUR: 929799, GBP: 799799, CAD: 1369699, AUD: 1549699,
      BRL: 2299499, MXN: 8648299, INR: 35992799, PLN: 3649299, AED: 3669299,
      MAD: 4998999, UAH: 19995999, HUF: 1749600,
    },
  },
} as const satisfies Record<string, TierPricing>;

/** Amount a checkout is allowed to charge for a configured plan/currency. */
export function canonicalPlanPriceMinor(
  tier: string,
  interval: keyof TierPricing,
  currency: string,
): number | null {
  const tierPricing = PRICING[tier as keyof typeof PRICING] as TierPricing | undefined;
  const row = tierPricing?.[interval];
  const normalizedCurrency = currency.toUpperCase() as Tier1Currency;
  return row?.[normalizedCurrency] ?? null;
}

/* ─── PPP multipliers for services/products ──────────────────────────
 * Helper for pricing one-time items (services, standalone guides).
 * Multiply USD cents by the currency's multiplier, then round to
 * .99 ending (or whole forints for HUF).
 */
export const PPP_MULTIPLIER: Record<Tier1Currency, number> = {
  USD: 1.00,
  EUR: 0.93,
  GBP: 0.80,
  CAD: 1.37,
  AUD: 1.55,
  // Poor-region currencies: halved from FX rate to approximate PPP, so buyers
  // in these markets pay roughly what the product "feels like" locally. Keeps
  // parity with the PRICING matrix which is also halved for these currencies.
  BRL: 2.30,
  MXN: 8.65,
  INR: 36.0,
  PLN: 3.65,
  AED: 3.67,
  MAD: 5.00,
  UAH: 20.0,
  HUF: 1.75,
};

/**
 * Convert a USD cents amount to a tier-1 currency using PPP, with nice
 * rounding. For zero-decimal currencies (HUF), returns whole units.
 */
export function pppPrice(usdCents: number, currency: Tier1Currency): number {
  const rate = PPP_MULTIPLIER[currency];

  if (currency === "HUF") {
    // HUF: whole forints, round to nearest 100 with 99 ending unsupported
    // (use round-to-100)
    const hufRaw = (usdCents / 100) * rate * 100; // USD$ × rate = HUF forints
    return Math.max(100, Math.round(hufRaw / 100) * 100);
  }

  // Other tier-1: cents, round to nearest XX99
  const raw = usdCents * rate;
  const rounded = Math.round(raw / 100) * 100 - 1; // e.g. 5499 (= $54.99)
  return Math.max(99, rounded);
}

/**
 * Localize a one-time order-bump / addon amount (stored in USD minor units) to
 * the charge/display currency using the SAME PPP conversion as plans. Unknown
 * (non tier-1) currencies fall back to the USD base so nothing breaks. Used by
 * BOTH the checkout UI (the price shown on the bump) and the billing intent
 * (the amount charged), so the displayed price and the charged price always
 * agree — previously bumps were a flat number across currencies (a $49 kit
 * charged as 49 AED ≈ $13, or 49 EUR ≈ $53).
 */
export function localizedAddonMinor(usdCents: number, currency: string): number {
  const ccy = currency.toUpperCase();
  return ccy in PPP_MULTIPLIER ? pppPrice(usdCents, ccy as Tier1Currency) : usdCents;
}

/**
 * Build a PriceRow from a USD cents base.
 */
export function buildRowFromUSD(usdCents: number): PriceRow {
  return {
    USD: usdCents,
    EUR: pppPrice(usdCents, "EUR"),
    GBP: pppPrice(usdCents, "GBP"),
    CAD: pppPrice(usdCents, "CAD"),
    AUD: pppPrice(usdCents, "AUD"),
    BRL: pppPrice(usdCents, "BRL"),
    MXN: pppPrice(usdCents, "MXN"),
    INR: pppPrice(usdCents, "INR"),
    PLN: pppPrice(usdCents, "PLN"),
    AED: pppPrice(usdCents, "AED"),
    MAD: pppPrice(usdCents, "MAD"),
    UAH: pppPrice(usdCents, "UAH"),
    HUF: pppPrice(usdCents, "HUF"),
  };
}

/**
 * Per-seat price for team checkout: 30% of the plan amount, pretty-rounded to
 * a .99 ending (whole units for zero-decimal currencies). MUST mirror
 * applyThirtyPercent in scripts/rebuild-stripe-prices.ts — the Stripe seat
 * prices were generated with this exact math, and the checkout UI estimates
 * line items locally before the server confirms the charge.
 */
export function seatPriceMinor(planMinor: number, currency: string): number {
  const seat = planMinor * 0.3;
  if (isZeroDecimal(currency)) {
    return Math.max(100, Math.round(seat / 100) * 100);
  }
  return Math.max(99, Math.round(seat / 100) * 100 - 1);
}

export function minorUnitsToMajorAmount(
  amountMinor: number,
  currency: string,
): number {
  return isZeroDecimal(currency) ? amountMinor : amountMinor / 100;
}

export function formatMinorUnits(amountMinor: number, currency: string): string {
  const normalizedCurrency = currency.toUpperCase();
  const meta = CURRENCY_META[normalizedCurrency] ?? CURRENCY_META.USD;
  const major = minorUnitsToMajorAmount(amountMinor, normalizedCurrency);

  try {
    return new Intl.NumberFormat(meta.locale, {
      style: "currency",
      currency: normalizedCurrency,
      maximumFractionDigits: isZeroDecimal(normalizedCurrency) ? 0 : 2,
      minimumFractionDigits: isZeroDecimal(normalizedCurrency) ? 0 : 2,
    }).format(major);
  } catch {
    const formatted = isZeroDecimal(normalizedCurrency)
      ? Math.round(major).toLocaleString("en-US")
      : major.toFixed(2);
    return `${meta.symbol}${formatted}`;
  }
}
