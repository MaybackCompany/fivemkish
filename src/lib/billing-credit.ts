// Upgrade-credit engine (commerce plan, Phase 1).
//
// Rule: when a member who bought a lifetime tier upgrades to a higher lifetime
// tier, the amount they ACTUALLY PAID is subtracted from the new tier's price,
// denominated in the ORIGINAL payment's currency (Stripe credits/coupons are
// per-currency; cross-currency math is where these systems silently break).
// Sub-to-sub upgrades keep Stripe proration and never touch this module.

import { db } from "@/lib/db";
import { PRICING } from "@/lib/pricing-matrix";

/** Lifetime upgrade chain. Enterprise sells dev hours, not a tier. */
const TIER_CHAIN = ["pro", "elite"] as const;
type ChainTier = (typeof TIER_CHAIN)[number];

export interface UpgradePreview {
  eligible: boolean;
  reason?: string;
  fromPurchaseId?: string;
  fromTierSlug?: string;
  fromTierName?: string;
  toTierSlug?: string;
  /** What the member originally paid, minor units in `currency`. */
  creditMinor?: number;
  /** Full price of the target lifetime in `currency`. */
  listMinor?: number;
  /** What the member pays now: max(0, list - credit). */
  payMinor?: number;
  currency?: string;
}

function isChainTier(slug: string): slug is ChainTier {
  return (TIER_CHAIN as readonly string[]).includes(slug);
}

/**
 * Find the member's active (non-superseded, non-refunded) lifetime tier
 * purchase and price the upgrade to `toTierSlug`.
 */
export async function lifetimeUpgradePreview(
  userId: string,
  toTierSlug: string,
): Promise<UpgradePreview> {
  if (!isChainTier(toTierSlug)) {
    return { eligible: false, reason: "Unknown target tier" };
  }

  // Lifetime purchases store the tier id in tierId and a grantedAccessJson
  // marker (see webhook handleLifetimePurchase).
  const purchases = await db.purchase.findMany({
    where: {
      userId,
      status: "completed",
      grantedAccessJson: { contains: '"lifetime"' },
    },
    orderBy: { createdAt: "desc" },
  });
  if (purchases.length === 0) {
    return { eligible: false, reason: "No lifetime purchase on file" };
  }

  // Resolve each purchase's tier slug; keep the highest chain position.
  const tiers = await db.subscriptionTier.findMany({
    where: { id: { in: purchases.map((p) => p.tierId).filter((id): id is string => Boolean(id)) } },
    select: { id: true, slug: true, name: true },
  });
  const tierById = new Map(tiers.map((t) => [t.id, t]));

  let best: { purchase: (typeof purchases)[number]; slug: ChainTier; name: string } | null = null;
  for (const p of purchases) {
    const tier = p.tierId ? tierById.get(p.tierId) : undefined;
    if (!tier || !isChainTier(tier.slug)) continue;
    if (!best || TIER_CHAIN.indexOf(tier.slug) > TIER_CHAIN.indexOf(best.slug)) {
      best = { purchase: p, slug: tier.slug, name: tier.name };
    }
  }
  if (!best) {
    return { eligible: false, reason: "No upgradable lifetime tier on file" };
  }
  if (TIER_CHAIN.indexOf(best.slug) >= TIER_CHAIN.indexOf(toTierSlug)) {
    return { eligible: false, reason: `Already on ${best.name} lifetime or higher` };
  }

  const currency = (best.purchase.currency || "USD").toUpperCase();
  const listRow = PRICING[toTierSlug].lifetime;
  const listMinor = listRow?.[currency as keyof typeof listRow];
  if (typeof listMinor !== "number") {
    return {
      eligible: false,
      reason: `No ${toTierSlug} lifetime price in ${currency}. Contact support for a manual upgrade.`,
    };
  }

  // Credit = what was actually charged (amountCharged matches the Stripe
  // charge exactly; `amount` is a legacy USD-equivalent field).
  const creditMinor = best.purchase.amountCharged > 0 ? best.purchase.amountCharged : best.purchase.amount;
  const payMinor = Math.max(0, listMinor - creditMinor);

  return {
    eligible: true,
    fromPurchaseId: best.purchase.id,
    fromTierSlug: best.slug,
    fromTierName: best.name,
    toTierSlug,
    creditMinor,
    listMinor,
    payMinor,
    currency,
  };
}

/**
 * Revoke lifetime access after refund/dispute abuse on an upgrade lineage.
 * Resets permissionLevel to the member's best remaining active subscription
 * (or 0 when none).
 */
export async function revokeLifetimeAccess(userId: string, why: string): Promise<void> {
  const activeSub = await db.subscription.findFirst({
    where: { userId, status: { in: ["active", "trialing"] }, interval: { not: "lifetime" } },
    include: { tier: { select: { permissionLevel: true } } },
    orderBy: { createdAt: "desc" },
  });
  await db.user.update({
    where: { id: userId },
    data: {
      isLifetime: false,
      permissionLevel: activeSub?.tier?.permissionLevel ?? 0,
    },
  });
  console.warn(`[billing-credit] lifetime revoked for ${userId}: ${why}`);
}

