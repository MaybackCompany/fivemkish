// Plan tier names + descriptions + schema amount derivation for JSON-LD.
// ONE definition consumed by the homepage (LandingPage courseList) and
// /pricing (Product nodes) so the two surfaces can never describe the same
// tier differently. Amounts derive from the ONE price-derivation seam
// (resolvePrice / resolveEnterprisePackage, ADR 0002) so schema == card ==
// charged, in the crawler-deterministic EUR. Enterprise is NOT sold as a
// subscription: the visible offers are the one-time outcome packages (Server
// Base / Branded / Custom); the PRICING.enterprise subscription matrix is
// never rendered, and sourcing schema from it produced a phantom highPrice
// (EUR 9,297.99) no crawler could reconcile with the page.

import { minorUnitsToMajorAmount } from "./pricing-matrix";
import {
  ENTERPRISE_SLUGS,
  resolveEnterprisePackage,
  resolvePrice,
} from "./resolve-price";

export const SCHEMA_CURRENCY = "EUR";

const VISIBLE_INTERVALS = ["monthly", "yearly", "lifetime"] as const;

export const TIER_PLANS = [
  {
    tier: "pro",
    slug: "builder",
    name: "Builder",
    description:
      "Self-serve build paths, playbooks, templates, roadmap resources, and the operator community for owners building their FiveM server.",
  },
  {
    tier: "elite",
    slug: "elite",
    name: "Elite",
    description:
      "Live access to the operators: diagnostic, roadmap, project reviews, setup or Tebex audits, private guidance, and answers from the team under 24h Mon-Fri.",
  },
  {
    tier: "enterprise",
    slug: "enterprise",
    name: "Enterprise",
    description:
      "Scoped Quasar execution for owners who need implementation, configuration, installation, planning, or custom work.",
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
  return VISIBLE_INTERVALS.flatMap((interval) => {
    const resolved = resolvePrice({ tier, currency: SCHEMA_CURRENCY, interval, seats: 1 });
    return resolved.defined && resolved.planMinor != null ? [resolved.planMinor] : [];
  });
}

