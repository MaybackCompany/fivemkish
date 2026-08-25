import { SHIP_IT_GUARANTEE } from "@/components/landing-v2/data";

export type CheckoutTier = "pro" | "elite" | "enterprise";

export function checkoutPurchaseTermsForTier(tier: CheckoutTier): string {
  const terms = tier === "pro"
    ? SHIP_IT_GUARANTEE.builder_promise
    : tier === "elite"
      ? SHIP_IT_GUARANTEE.vip_terms
      : SHIP_IT_GUARANTEE.enterprise_terms;

  return `${SHIP_IT_GUARANTEE.name}. ${terms}`;
}

export function checkoutProductPurchaseTerms(): string {
  return "The scope, delivery, and refund terms are shown before confirmation.";
}
