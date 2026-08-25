import { db } from "@/lib/db";
import type { Cadence } from "@/lib/discord-roles";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";

function publicTierName(tier: { name: string; slug: string }): string {
  return (
    publicOfferNameForLegacyTier(tier.slug) ??
    publicOfferLabelForLegacyPlanLabel(tier.name)
  );
}

/**
 * The real, live billing tier for a user — derived from the source of truth
 * (active Subscription, then a lifetime Purchase fallback). This fixes the
 * membership bug where lifetime buyers (who have NO Subscription row, since
 * grantLifetimeAccess cancels subs) showed as "Free account": we mirror the
 * Purchase fallback from /api/billing/subscription so the real tier name +
 * cadence surface everywhere.
 *
 * Returns null only when the user has neither an active subscription nor a
 * completed lifetime purchase (a genuine non-member).
 */
export interface BillingTierInfo {
  /** Public tier name e.g. "VIP", "Enterprise" (never a legacy label). */
  tierName: string;
  /** Tier slug e.g. "elite". */
  tierSlug: string;
  /** Tier permission level (0-5) used to rank/derive the ladder tier. */
  permissionLevel: number;
  /** Billing cadence for the live plan label. */
  cadence: Cadence;
  /** True when this entitlement comes from a lifetime purchase. */
  isLifetime: boolean;
  /** Subscription status when sub-derived; "lifetime" for lifetime purchases. */
  status: string;
  /** Next billing date (subscriptions only; null for lifetime). */
  nextBillingDate: Date | null;
}

/** Normalise a Subscription.interval string into a Cadence. */
function cadenceFromInterval(interval: string | null | undefined): Cadence {
  switch ((interval ?? "").toLowerCase()) {
    case "yearly":
    case "annual":
      return "yearly";
    case "lifetime":
      return "lifetime";
    default:
      return "monthly";
  }
}

/**
 * Resolve the live billing tier. Order:
 *   1. active/trialing/past_due Subscription (with tier) → use its interval.
 *   2. completed lifetime Purchase (grantedAccessJson contains "lifetime") →
 *      pick the tier with the highest permissionLevel.
 * Mirrors GET /api/billing/subscription so the two never disagree.
 */
export async function resolveBillingTier(
  userId: string,
): Promise<BillingTierInfo | null> {
  const [subscription, lifetimePurchases] = await Promise.all([
    db.subscription.findFirst({
      where: { userId, status: { in: ["active", "trialing", "past_due"] } },
      include: {
        tier: { select: { name: true, slug: true, permissionLevel: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.purchase.findMany({
      where: {
        userId,
        status: "completed",
        grantedAccessJson: { contains: '"lifetime"' },
        tierId: { not: null },
      },
      orderBy: { createdAt: "desc" },
      select: {
        tier: { select: { name: true, slug: true, permissionLevel: true } },
      },
    }),
  ]);

  if (subscription) {
    return {
      tierName: publicTierName(subscription.tier),
      tierSlug: subscription.tier.slug,
      permissionLevel: subscription.tier.permissionLevel,
      cadence: cadenceFromInterval(subscription.interval),
      isLifetime: false,
      status: subscription.status,
      nextBillingDate: subscription.cancelAtPeriodEnd
        ? null
        : subscription.currentPeriodEnd,
    };
  }

  if (lifetimePurchases.length === 0) return null;

  let bestTier = lifetimePurchases[0].tier ?? undefined;
  for (const p of lifetimePurchases.slice(1)) {
    const t = p.tier;
    if (!t) continue;
    if (!bestTier || t.permissionLevel > bestTier.permissionLevel) bestTier = t;
  }
  if (!bestTier) return null;

  return {
    tierName: publicTierName(bestTier),
    tierSlug: bestTier.slug,
    permissionLevel: bestTier.permissionLevel,
    cadence: "lifetime",
    isLifetime: true,
    status: "lifetime",
    nextBillingDate: null,
  };
}
