import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  finalizePaidPendingTierChange,
  getStripeInstance,
  revokeSubscriptionAccess,
  syncSubscriptionStatus,
} from "@/lib/stripe";
import { reconcileUserRoles } from "@/lib/discord-roles";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";
import {
  assertCanonicalPublicRecurringPrice,
  CanonicalPublicPriceError,
} from "@/lib/canonical-subscription-price";

function publicTierName(tier: { name: string; slug: string }): string {
  return (
    publicOfferNameForLegacyTier(tier.slug) ??
    publicOfferLabelForLegacyPlanLabel(tier.name)
  );
}

/** Shape returned under the top-level `lifetime` key when the user has no
 *  active subscription but does own a lifetime purchase. */
export interface LifetimeInfo {
  tierName: string;
  tierSlug: string;
  amountMinor: number;
  currency: string;
  purchasedAt: string;
  features: string[];
}

interface ResolvedCharge {
  currency: string;
  amountMinor: number;
}

/**
 * Resolve the real charge currency + recurring amount from Stripe.
 * Falls back to the locally synced currency/amountMinor when Stripe
 * is unreachable or the price is metered (no unit_amount).
 */
async function resolveChargeFromStripe(
  stripeSubscriptionId: string | null,
  fallback: ResolvedCharge,
): Promise<ResolvedCharge> {
  if (!stripeSubscriptionId) return fallback;
  try {
    const stripe = getStripeInstance();
    const stripeSub = await stripe.subscriptions.retrieve(stripeSubscriptionId);
    const total = stripeSub.items.data.reduce((sum, item) => {
      const unit = item.price.unit_amount;
      if (unit == null) return sum;
      return sum + unit * (item.quantity ?? 1);
    }, 0);
    if (total <= 0) {
      return { currency: stripeSub.currency.toUpperCase(), amountMinor: fallback.amountMinor };
    }
    return { currency: stripeSub.currency.toUpperCase(), amountMinor: total };
  } catch (error) {
    console.error("resolveChargeFromStripe error:", error);
    return fallback;
  }
}

// GET /api/billing/subscription — get current user's subscription + tier info
export async function GET() {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const subscription = await db.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: { in: ["active", "trialing", "past_due"] },
      },
      include: {
        tier: {
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            price: true,
            yearlyPrice: true,
            permissionLevel: true,
            featuresJson: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!subscription) {
      // No active subscription row — check for a lifetime purchase instead.
      // Mirror the filter used by lifetimeUpgradePreview: status=completed,
      // grantedAccessJson contains '"lifetime"'. Refunded/superseded rows must
      // NOT count (those statuses exclude them from "completed").
      const lifetimePurchases = await db.purchase.findMany({
        where: {
          userId: session.user.id,
          status: "completed",
          grantedAccessJson: { contains: '"lifetime"' },
          tierId: { not: null },
        },
        orderBy: { createdAt: "desc" },
      });

      if (lifetimePurchases.length === 0) {
        return NextResponse.json({ subscription: null, lifetime: null });
      }

      // Resolve tier info for each purchase; pick the one with the highest
      // chain position (same logic as billing-credit.ts lifetimeUpgradePreview).
      const tierIds = lifetimePurchases
        .map((p) => p.tierId)
        .filter((id): id is string => Boolean(id));

      const tiers = await db.subscriptionTier.findMany({
        where: { id: { in: tierIds } },
        select: {
          id: true,
          name: true,
          slug: true,
          permissionLevel: true,
          featuresJson: true,
        },
      });
      const tierById = new Map(tiers.map((t) => [t.id, t]));

      // Find the purchase whose tier has the highest permissionLevel.
      let bestPurchase = lifetimePurchases[0];
      let bestTier = bestPurchase.tierId ? tierById.get(bestPurchase.tierId) : undefined;

      for (const p of lifetimePurchases.slice(1)) {
        if (!p.tierId) continue;
        const t = tierById.get(p.tierId);
        if (!t) continue;
        if (!bestTier || t.permissionLevel > bestTier.permissionLevel) {
          bestPurchase = p;
          bestTier = t;
        }
      }

      if (!bestTier) {
        return NextResponse.json({ subscription: null, lifetime: null });
      }

      let features: string[] = [];
      try {
        const parsed: unknown = JSON.parse(bestTier.featuresJson);
        if (Array.isArray(parsed)) {
          features = parsed.filter((f): f is string => typeof f === "string");
        }
      } catch {
        features = [];
      }

      const lifetimeInfo: LifetimeInfo = {
        tierName: publicTierName(bestTier),
        tierSlug: bestTier.slug,
        amountMinor: bestPurchase.amountCharged > 0
          ? bestPurchase.amountCharged
          : bestPurchase.amount,
        currency: (bestPurchase.currency || "USD").toUpperCase(),
        purchasedAt: bestPurchase.createdAt.toISOString(),
        features,
      };

      return NextResponse.json({ subscription: null, lifetime: lifetimeInfo });
    }

    // Resolved charge currency + next-charge amount. Never assume USD:
    // Stripe is the source of truth, the locally synced row is the fallback.
    const charge = await resolveChargeFromStripe(
      subscription.stripeSubscriptionId,
      {
        currency: subscription.currency.toUpperCase(),
        amountMinor: subscription.amountMinor,
      },
    );

    return NextResponse.json({
      subscription: {
        id: subscription.id,
        status: subscription.status,
        interval: subscription.interval,
        currency: charge.currency,
        amountMinor: charge.amountMinor,
        nextChargeAt: subscription.cancelAtPeriodEnd
          ? null
          : subscription.currentPeriodEnd,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        canceledAt: subscription.canceledAt,
        tier: {
          ...subscription.tier,
          name: publicTierName(subscription.tier),
          features: JSON.parse(subscription.tier.featuresJson) as string[],
        },
      },
      lifetime: null,
    });
  } catch (error) {
    console.error("GET /api/billing/subscription error:", error);
    return NextResponse.json(
      { error: "Failed to fetch subscription" },
      { status: 500 },
    );
  }
}

// PUT /api/billing/subscription — upgrade/downgrade subscription
export async function PUT(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const putBodySchema = z.object({
      newTierId: z.string().min(1),
      newInterval: z.enum(["monthly", "yearly"]).optional(),
    });
    const parsed = putBodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "newTierId is required" },
        { status: 400 },
      );
    }
    const { newTierId, newInterval } = parsed.data;

    const currentSub = await db.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: { in: ["active", "trialing"] },
      },
      include: { tier: true },
    });

    if (!currentSub?.stripeSubscriptionId) {
      return NextResponse.json(
        { error: "No active subscription found" },
        { status: 404 },
      );
    }

    const newTier = await db.subscriptionTier.findUnique({
      where: { id: newTierId },
    });

    if (!newTier || !newTier.isActive) {
      return NextResponse.json(
        { error: "Target tier not found or inactive" },
        { status: 404 },
      );
    }

    const interval = newInterval ?? currentSub.interval;
    const newPriceId =
      interval === "yearly" ? newTier.stripeYearlyPriceId : newTier.stripePriceId;

    if (!newPriceId) {
      return NextResponse.json(
        { error: `No Stripe price configured for ${interval} interval on target tier` },
        { status: 400 },
      );
    }

    const stripe = getStripeInstance();
    const stripeSub = await stripe.subscriptions.retrieve(
      currentSub.stripeSubscriptionId,
    );
    const itemId = stripeSub.items.data[0]?.id;
    if (!itemId) {
      return NextResponse.json(
        { error: "No subscription items found" },
        { status: 400 },
      );
    }

    const isUpgrade = newTier.permissionLevel > currentSub.tier.permissionLevel;
    const isDowngrade = newTier.permissionLevel < currentSub.tier.permissionLevel;

    if (isDowngrade && !newTier.visible) {
      return NextResponse.json(
        { error: "Target tier is not an available public downgrade" },
        { status: 400 },
      );
    }

    await assertCanonicalPublicRecurringPrice(stripe, {
      priceId: newPriceId,
      tierSlug: newTier.slug,
      cadence: interval,
      subscriptionCurrency: stripeSub.currency,
    });

    const updatedStripeSub = await stripe.subscriptions.update(
      currentSub.stripeSubscriptionId,
      {
        items: [{ id: itemId, price: newPriceId }],
        proration_behavior: isUpgrade
          ? "always_invoice"
          : "create_prorations",
        ...(isUpgrade
          ? { payment_behavior: "pending_if_incomplete" as const }
          : {}),
        metadata: {
          userId: session.user.id,
          ...(isUpgrade
            ? {
                pendingTierId: newTier.id,
                pendingTierPriceId: newPriceId,
                pendingTierInterval: interval,
              }
            : { tierId: newTier.id, interval }),
        },
      },
    );

    await syncSubscriptionStatus(currentSub.stripeSubscriptionId);

    if (isUpgrade) {
      const finalized = await finalizePaidPendingTierChange(updatedStripeSub);
      if (!finalized.finalized) {
        return NextResponse.json(
          {
            status: "pending_payment",
            error:
              "Stripe has not confirmed the upgrade charge yet. Current access is unchanged.",
            message:
              "Upgrade pending payment. Current access remains unchanged until the charge is confirmed.",
          },
          { status: 402 },
        );
      }
    } else {
      await db.subscription.update({
        where: { id: currentSub.id },
        data: { tierId: newTier.id, interval },
      });

      // A grant-only sync cannot lower an existing permission level. Recompute
      // from every durable source, then strip stale managed Discord roles.
      await revokeSubscriptionAccess(session.user.id);
      await reconcileUserRoles(session.user.id).catch(() => {});
    }

    return NextResponse.json({
      message: isUpgrade
        ? "Subscription upgraded successfully"
        : "Subscription changed successfully",
    });
  } catch (error) {
    console.error("PUT /api/billing/subscription error:", error);
    if (error instanceof CanonicalPublicPriceError) {
      return NextResponse.json(
        { error: "This plan is temporarily unavailable.", detail: "price_configuration_mismatch" },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "Failed to update subscription" },
      { status: 500 },
    );
  }
}

// DELETE /api/billing/subscription — cancel at period end
export async function DELETE() {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const subscription = await db.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: { in: ["active", "trialing"] },
      },
    });

    if (!subscription?.stripeSubscriptionId) {
      return NextResponse.json(
        { error: "No active subscription found" },
        { status: 404 },
      );
    }

    const stripe = getStripeInstance();

    // Cancel at period end (not immediate deletion)
    await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: true,
    });

    await db.subscription.update({
      where: { id: subscription.id },
      data: {
        cancelAtPeriodEnd: true,
        canceledAt: new Date(),
      },
    });

    return NextResponse.json({
      message: "Subscription will be canceled at the end of the billing period",
      cancelAt: subscription.currentPeriodEnd,
    });
  } catch (error) {
    console.error("DELETE /api/billing/subscription error:", error);
    return NextResponse.json(
      { error: "Failed to cancel subscription" },
      { status: 500 },
    );
  }
}
