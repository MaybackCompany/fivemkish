/**
 * Product purchasability + fulfillment invariants — the ONE place that decides
 * whether a store product may be sold through checkout, and whether buying it
 * actually delivers something.
 *
 * The billing audit found products that were charge-able but granted nothing
 * (empty accessGrants + a non-delivery channel): the buyer paid and received
 * only a generic confirmation email. The brief is explicit — never allow silent
 * non-charging or silent non-fulfillment. Every checkout entry point
 * (products/intent, cart-checkout, order bumps) must run `checkProductPurchasable`
 * BEFORE creating a Stripe charge, and the webhook uses `productHasFulfillment`
 * as a defense-in-depth alarm.
 */

const STRIPE_MIN_MINOR = 50; // Stripe rejects charges below 50 minor units.

/** Channels whose fulfillment is a human/ticket delivery the webhook handles. */
export const DELIVERY_CHANNELS = new Set(["ticket", "discord"]);

export interface FulfillableProduct {
  slug: string;
  isActive: boolean;
  price: number | null;
  stripePriceId: string | null;
  accessGrantsJson: string | null;
  deliveryChannel: string;
}

function parseGrants(json: string | null | undefined): unknown[] {
  try {
    const v = JSON.parse(json ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/**
 * Does buying this product actually deliver something? True when it grants
 * access (course / permissionLevel via accessGrantsJson) OR routes to a
 * ticket/discord delivery the webhook opens. A bundle/consultation/service with
 * empty grants and an "instant"/"digital" channel delivers NOTHING.
 */
export function productHasFulfillment(p: FulfillableProduct): boolean {
  return parseGrants(p.accessGrantsJson).length > 0 || DELIVERY_CHANNELS.has(p.deliveryChannel);
}

export type PurchasableError =
  | { code: "inactive"; message: string }
  | { code: "no_price"; message: string }
  | { code: "below_min"; message: string }
  | { code: "no_fulfillment"; message: string };

/**
 * Returns an error describing why this product MUST NOT be sold through
 * checkout, or null when it is safe to charge. Callers should 400 with the
 * message + code on a non-null result.
 */
export function checkProductPurchasable(p: FulfillableProduct): PurchasableError | null {
  if (!p.isActive) {
    return { code: "inactive", message: "This product is not available." };
  }
  const hasPrice = Boolean(p.stripePriceId) || (p.price ?? 0) > 0;
  if (!hasPrice) {
    return { code: "no_price", message: "This product has no price configured yet." };
  }
  if (!p.stripePriceId && (p.price ?? 0) < STRIPE_MIN_MINOR) {
    return { code: "below_min", message: "This product has no valid price configured yet." };
  }
  if (!productHasFulfillment(p)) {
    return {
      code: "no_fulfillment",
      message: "This product can't be purchased right now (delivery isn't configured). Please contact support.",
    };
  }
  return null;
}

