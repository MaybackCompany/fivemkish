// Approximate FX for DISPLAY ONLY. Never used to compute a charge — the charge
// currency is always what Stripe pins/creates. This exists so a customer whose
// Stripe account is pinned to one currency (e.g. AED) can preview roughly what
// they are paying in USD / EUR / GBP. The buyer's bank sets the real conversion,
// so every surface using this MUST label it "approximate".
//
// Base = USD. AED is pegged to USD at 3.6725, so AED<->USD is effectively exact;
// EUR/GBP are round approximations and will drift a few percent. Update if they
// ever drift enough to mislead (they only affect a preview line, never a charge).

/** Value of one major unit of the currency in USD. */
const USD_PER_UNIT: Record<string, number> = {
  USD: 1,
  AED: 1 / 3.6725, // pegged
  EUR: 1.08,
  GBP: 1.27,
};

export const APPROX_CURRENCIES = ["USD", "EUR", "GBP", "AED"] as const;

/** True when we can offer an approximate preview between these two currencies. */
export function canApprox(from: string, to: string): boolean {
  return USD_PER_UNIT[from?.toUpperCase()] != null && USD_PER_UNIT[to?.toUpperCase()] != null;
}

/**
 * Convert a minor-unit amount from one currency to another, approximately.
 * Minor units (cents/fils/pence are all 1/100) so the ratio works directly.
 * Returns rounded minor units in `to`. Display only — never charge with this.
 */
export function approxConvertMinor(amountMinor: number, from: string, to: string): number {
  const f = USD_PER_UNIT[from?.toUpperCase()];
  const t = USD_PER_UNIT[to?.toUpperCase()];
  if (!f || !t) return amountMinor;
  return Math.round((amountMinor * f) / t);
}

