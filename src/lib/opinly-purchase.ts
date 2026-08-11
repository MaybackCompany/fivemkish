// Shared, dependency-free plumbing for the Opinly `purchase` event. Imported by
// the checkout intent routes, the checkout return routes and the Stripe webhook,
// so it must NOT pull in the Opinly SDK (that lives in opinly-server.ts).
//
// Contract, in one place because both sides must agree exactly:
//   externalEventId = the Stripe PaymentIntent id.
// The browser fires `purchase` from the success page with that id; the webhook
// fires it again server-side with the same id. Opinly collapses matching ids
// into one event (server revenue wins), so a buyer who closes the tab is still
// counted and one who doesn't is not counted twice.

/** Stripe metadata key carrying the visitor's Opinly anonymous id. */
export const OPINLY_ANON_ID_METADATA_KEY = "opinlyAnonId";

// Stripe reports these currencies in whole units — dividing by 100 would report
// a JPY 5,000 order as 50. https://docs.stripe.com/currencies#zero-decimal
const ZERO_DECIMAL_CURRENCIES = new Set([
  "BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG",
  "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF",
]);

/** Stripe minor units to the major-unit value Opinly records as revenue. */
export function minorToMajor(minor: number, currency: string): number {
  if (!Number.isFinite(minor)) return 0;
  if (ZERO_DECIMAL_CURRENCIES.has(currency.toUpperCase())) return minor;
  return Math.round(minor) / 100;
}

/**
 * Metadata fragment to spread into a Stripe PaymentIntent/Subscription create
 * call. Empty when the client sent nothing (pixel blocked, or a purchase that
 * never went through the browser) — Stripe rejects undefined metadata values,
 * and the webhook falls back to email matching. Values are clamped to Stripe's
 * 500-character metadata limit and untrusted input is length-capped first.
 */
export function opinlyAnonIdMetadata(
  anonId: unknown,
): Record<string, string> {
  if (typeof anonId !== "string") return {};
  const trimmed = anonId.trim();
  if (!trimmed || trimmed.length > 200) return {};
  return { [OPINLY_ANON_ID_METADATA_KEY]: trimmed };
}

