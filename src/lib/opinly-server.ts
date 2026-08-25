import { createOpinlyClient } from "@opinly/backend";
import {
  OPINLY_ANON_ID_METADATA_KEY,
  OPINLY_CONSENT_METADATA_KEY,
  minorToMajor,
} from "@/lib/opinly-purchase";

// Opinly Analytics — SERVER side. Payments are confirmed by the Stripe webhook,
// so the browser's `purchase` event on the success page is best-effort: buyers
// close the tab, 3DS redirects fail, ad blockers eat the pixel. This module is
// the authoritative half for consented checkouts. A PaymentIntent reports only
// when its metadata carries both the consent marker and anonymous id.
//
// Server-only: the secret key must never reach the client bundle, so nothing
// here may be imported from a "use client" module.

/**
 * Secret (`sk-`) key. `OPINLY_API_KEY` is already set for the headless blog
 * client (src/lib/opinly.ts) and both hit the same sdk.opinly.ai account, so it
 * is the default. `OPINLY_ANALYTICS_API_KEY` overrides it if analytics ever
 * needs its own credential. Absent → tracking is dormant, never a 500.
 */
function analyticsApiKey(): string | null {
  return (
    process.env.OPINLY_ANALYTICS_API_KEY ?? process.env.OPINLY_API_KEY ?? null
  );
}

type OpinlyBackendClient = ReturnType<typeof createOpinlyClient>;

let client: OpinlyBackendClient | null = null;

function getClient(): OpinlyBackendClient | null {
  const apiKey = analyticsApiKey();
  if (!apiKey) return null;
  if (!client) client = createOpinlyClient({ apiKey });
  return client;
}

export interface OpinlyPurchaseInput {
  /** Dedup key — the Stripe PaymentIntent id. Must match the browser's. */
  orderId: string;
  /** Amount actually charged, in Stripe MINOR units. */
  amountMinor: number;
  /** ISO currency code (any case). */
  currency: string;
  /** Opinly anonymous visitor id, from Stripe metadata. */
  anonId?: string | null;
  /** Buyer email, sent only alongside a consent-gated anonId. */
  email?: string | null;
}

/**
 * Report a completed purchase. Never throws and never rejects: analytics must
 * not be able to fail a Stripe webhook and trigger a retry storm. Call it with
 * `void` from the webhook.
 */
export async function trackOpinlyPurchase(
  input: OpinlyPurchaseInput,
): Promise<void> {
  const { orderId, amountMinor, currency, anonId, email } = input;
  // No email-only fallback: anonId is written to Stripe only when the request
  // also carried the explicit analytics-consent cookie.
  if (!orderId || !anonId) return;
  if (!Number.isFinite(amountMinor) || amountMinor <= 0) return;

  const opinly = getClient();
  if (!opinly) return;

  const upperCurrency = currency.toUpperCase();

  try {
    await opinly.track(
      "purchase",
      { value: minorToMajor(amountMinor, upperCurrency), currency: upperCurrency },
      {
        externalEventId: orderId,
        ...(anonId ? { anonId } : {}),
        ...(email ? { email } : {}),
      },
    );
  } catch (err) {
    console.error(`[opinly] purchase ${orderId} failed to report:`, err);
  }
}

/** Read the visitor's anonymous id back off Stripe metadata. */
export function anonIdFromStripeMetadata(
  metadata: Record<string, string> | null | undefined,
): string | null {
  if (metadata?.[OPINLY_CONSENT_METADATA_KEY] !== "accepted") return null;
  const raw = metadata?.[OPINLY_ANON_ID_METADATA_KEY];
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}
