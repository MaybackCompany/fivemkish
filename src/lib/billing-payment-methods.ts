import type Stripe from "stripe";

/**
 * Shared helpers for the billing payment-method routes.
 * Server-side only. Never exposes anything beyond brand + last4 + expiry.
 */

export interface PaymentMethodSummary {
  id: string;
  type: string;
  brand: string;
  last4: string;
  expMonth: number | null;
  expYear: number | null;
  isDefault: boolean;
}

export function summarizePaymentMethod(
  pm: Stripe.PaymentMethod,
  defaultId: string | null,
): PaymentMethodSummary {
  if (pm.type === "card" && pm.card) {
    return {
      id: pm.id,
      type: "card",
      brand: pm.card.brand,
      last4: pm.card.last4,
      expMonth: pm.card.exp_month,
      expYear: pm.card.exp_year,
      isDefault: pm.id === defaultId,
    };
  }
  return {
    id: pm.id,
    type: pm.type,
    brand: pm.type === "link" ? "Link" : pm.type,
    last4: "",
    expMonth: null,
    expYear: null,
    isDefault: pm.id === defaultId,
  };
}

/**
 * Resolve the payment method Stripe will charge next: the subscription's
 * explicit default wins, then the customer's invoice default.
 */
export async function resolveDefaultPaymentMethodId(
  stripe: Stripe,
  customerId: string,
  stripeSubscriptionId: string | null,
): Promise<string | null> {
  if (stripeSubscriptionId) {
    try {
      const sub = await stripe.subscriptions.retrieve(stripeSubscriptionId);
      const subDefault = sub.default_payment_method;
      if (typeof subDefault === "string") return subDefault;
      if (subDefault?.id) return subDefault.id;
    } catch (error) {
      console.error("resolveDefaultPaymentMethodId subscription error:", error);
    }
  }
  const customer = await stripe.customers.retrieve(customerId);
  if (customer.deleted) return null;
  const custDefault = customer.invoice_settings?.default_payment_method;
  if (typeof custDefault === "string") return custDefault;
  return custDefault?.id ?? null;
}

/**
 * Confirm a payment method belongs to the given customer before acting on it.
 */
export async function paymentMethodBelongsToCustomer(
  stripe: Stripe,
  paymentMethodId: string,
  customerId: string,
): Promise<Stripe.PaymentMethod | null> {
  try {
    const pm = await stripe.paymentMethods.retrieve(paymentMethodId);
    const owner = typeof pm.customer === "string" ? pm.customer : pm.customer?.id;
    return owner === customerId ? pm : null;
  } catch (error) {
    console.error("paymentMethodBelongsToCustomer error:", error);
    return null;
  }
}

