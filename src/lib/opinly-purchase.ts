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
/** Proves the server observed the explicit analytics-consent cookie. */
export const OPINLY_CONSENT_METADATA_KEY = "opinlyConsent";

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
 * call. Empty unless the request carries explicit analytics consent and a
 * valid client anon id. The marker lets the webhook reject legacy/untrusted
 * anon metadata rather than falling back to a buyer email.
 */
export function opinlyAnonIdMetadata(
  anonId: unknown,
  consentAccepted = false,
): Record<string, string> {
  if (!consentAccepted) return {};
  if (typeof anonId !== "string") return {};
  const trimmed = anonId.trim();
  if (!trimmed || trimmed.length > 200) return {};
  return {
    [OPINLY_ANON_ID_METADATA_KEY]: trimmed,
    [OPINLY_CONSENT_METADATA_KEY]: "accepted",
  };
}
