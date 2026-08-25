// Plan tier names, descriptions, and schema amount derivation for JSON-LD.
// Amounts derive from the public offer registry or the Enterprise package seam
// so schema == card ==
// charged, in the crawler-deterministic EUR. Membership and VIP include only
// the monthly and yearly cadences declared in the public offer registry.
// Enterprise is NOT sold as a
// subscription: the visible offers are the one-time outcome packages (Server
// Base / Branded / Custom); the PRICING.enterprise subscription matrix is
// never rendered, and sourcing schema from it produced a phantom highPrice
// (EUR 9,297.99) no crawler could reconcile with the page.

import { minorUnitsToMajorAmount } from "./pricing-matrix";
import { PUBLIC_PLAN_PAGES, publicPlanFeatureSummary } from "./offer-pages";
import {
  ENTERPRISE_SLUGS,
  resolveEnterprisePackage,
} from "./resolve-price";

export const SCHEMA_CURRENCY = "EUR";

export const TIER_PLANS = [
  {
    tier: "pro",
    slug: "builder",
    name: "Membership",
    description: publicPlanFeatureSummary("membership", 5),
  },
  {
    tier: "elite",
    slug: "elite",
    name: "VIP",
    description:
      "Membership plus private onboarding, a personal roadmap, two mentorship calls per month, recurring reviews, and priority guidance.",
  },
  {
    tier: "enterprise",
    slug: "enterprise",
    name: "Enterprise",
    description:
      "Qualified, scoped FiveMCoach implementation for teams that need configuration, installation, debugging, planning, or custom work.",
  },
] as const;

export type SchemaPlanTier = (typeof TIER_PLANS)[number]["tier"];

export function schemaPrice(amountMinor: number): string {
  return minorUnitsToMajorAmount(amountMinor, SCHEMA_CURRENCY).toFixed(2);
}

export function tierVisibleAmounts(tier: SchemaPlanTier): number[] {
  if (tier === "enterprise") {
    return ENTERPRISE_SLUGS.flatMap((slug) => {
      const pkg = resolveEnterprisePackage(slug, SCHEMA_CURRENCY);
      return pkg ? [pkg.amountMinor] : [];
    });
  }
  const price = PUBLIC_PLAN_PAGES[tier === "pro" ? "membership" : "vip"].price;
  return [price?.monthlyMinor, price?.annualMinor].filter(
    (amount): amount is number => typeof amount === "number",
  );
}
