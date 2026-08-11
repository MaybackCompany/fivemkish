// Whop plan IDs for the inline embedded checkout (PayPal / Cash App / financing
// via @whop/checkout). These are NOT secret — each is a public plan reference.
//
// Routing rule (locked with the owner):
//   • Stripe  = card, Link, Apple Pay, Google Pay, and ALL recurring memberships.
//   • Whop    = one-time only — PayPal, Cash App, BNPL/financing, regional.
// So Whop is surfaced ONLY for one-time purchases (lifetime today; the one-time
// Enterprise "dev hours" product is pending its plan). Yearly/monthly are
// recurring → Stripe only, never Whop.

export const WHOP_PLANS: Record<string, { lifetime?: string }> = {
  pro: { lifetime: "plan_hNamsffmmQxeO" },
  elite: { lifetime: "plan_dkiIZM8im0yzZ" },
  // enterprise: one-time "dev hours" product — pending plan creation in Whop.
};

/** Whop plan id for a one-time purchase, or null if Whop shouldn't be offered. */
export function whopPlanId(tier: string, billing: string): string | null {
  // Whop only handles one-time. Recurring (monthly/quarterly/yearly) is Stripe.
  if (billing !== "lifetime") return null;
  return WHOP_PLANS[tier]?.lifetime ?? null;
}

/** Hosted-checkout URL (fallback / non-embed contexts). Null when not offered. */
export function whopCheckoutUrl(tier: string, billing: string): string | null {
  const id = whopPlanId(tier, billing);
  return id ? `https://whop.com/checkout/${id}` : null;
}

/** Reverse map: a Whop plan id back to our tier slug (for webhook fulfillment). */
export function tierFromWhopPlan(planId: string): "pro" | "elite" | null {
  for (const [tier, plans] of Object.entries(WHOP_PLANS)) {
    if (plans.lifetime === planId) return tier as "pro" | "elite";
  }
  return null;
}

// Whop is offered ONLY to buyers in the US and Europe (EU/EEA + UK + CH + the
// European micro-states). Whop has local acquiring in those regions, so its
// embed surfaces the most payment methods and converts cleanly; elsewhere
// (e.g. the Gulf) it mis-detects locale and shows fewer methods, so those
// buyers stay on the Stripe rail. Country comes from the Cloudflare
// `CF-IPCountry` header on the cloudflared tunnel. Unknown country → false
// (fail closed to Stripe, which always works).
const WHOP_ALLOWED_COUNTRIES = new Set<string>([
  "US",
  // EU 27
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK",
  "SI", "ES", "SE",
  // EEA + UK + Switzerland + European micro-states
  "GB", "CH", "IS", "LI", "NO", "MC", "AD", "SM", "VA", "GI",
]);

/** Is this buyer (by ISO-2 country) eligible for the Whop payment rail? */
export function isWhopAllowedCountry(country: string | null | undefined): boolean {
  if (!country) return false;
  return WHOP_ALLOWED_COUNTRIES.has(country.toUpperCase());
}

