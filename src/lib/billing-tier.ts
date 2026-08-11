import { db } from "@/lib/db";
import type { Cadence } from "@/lib/discord-roles";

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
  /** Real tier name e.g. "Elite", "Enterprise" (never a stale string). */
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
  const subscription = await db.subscription.findFirst({
    where: { userId, status: { in: ["active", "trialing", "past_due"] } },
    include: {
      tier: { select: { name: true, slug: true, permissionLevel: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  if (subscription) {
    return {
      tierName: subscription.tier.name,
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

  // Lifetime Purchase fallback (mirror /api/billing/subscription).
  const lifetimePurchases = await db.purchase.findMany({
    where: {
      userId,
      status: "completed",
      grantedAccessJson: { contains: '"lifetime"' },
      tierId: { not: null },
    },
    orderBy: { createdAt: "desc" },
  });
  if (lifetimePurchases.length === 0) return null;

  const tierIds = lifetimePurchases
    .map((p) => p.tierId)
    .filter((id): id is string => Boolean(id));
  const tiers = await db.subscriptionTier.findMany({
    where: { id: { in: tierIds } },
    select: { id: true, name: true, slug: true, permissionLevel: true },
  });
  const tierById = new Map(tiers.map((t) => [t.id, t]));

  let bestTier = lifetimePurchases[0].tierId
    ? tierById.get(lifetimePurchases[0].tierId)
    : undefined;
  for (const p of lifetimePurchases.slice(1)) {
    if (!p.tierId) continue;
    const t = tierById.get(p.tierId);
    if (!t) continue;
    if (!bestTier || t.permissionLevel > bestTier.permissionLevel) bestTier = t;
  }
  if (!bestTier) return null;

  return {
    tierName: bestTier.name,
    tierSlug: bestTier.slug,
    permissionLevel: bestTier.permissionLevel,
    cadence: "lifetime",
    isLifetime: true,
    status: "lifetime",
    nextBillingDate: null,
  };
}

