import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  getStripeInstance,
  syncSubscriptionStatus,
  grantSubscriptionAccess,
} from "@/lib/stripe";
import { EmailSender } from "@/lib/email/sender";

// POST /api/billing/tier-upgrade
//
// One-click upgrade from current subscription tier to a higher one. Swaps the
// Stripe price on the same subscription item with always_invoice proration so
// the user is charged the delta immediately. Same interval is preserved.
//
// Body: { targetTierSlug: string }

const INTERVAL_LABEL: Record<string, string> = {
  monthly: "month",
  quarterly: "quarter",
  yearly: "year",
  weekly: "week",
};

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { targetTierSlug?: string };
    const targetTierSlug = body.targetTierSlug;

    if (!targetTierSlug) {
      return NextResponse.json(
        { error: "targetTierSlug is required" },
        { status: 400 },
      );
    }

    const currentSub = await db.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: { in: ["active", "trialing"] },
      },
      include: { tier: true },
      orderBy: { createdAt: "desc" },
    });

    if (!currentSub?.stripeSubscriptionId) {
      return NextResponse.json(
        { error: "No active subscription found" },
        { status: 404 },
      );
    }

    const targetTier = await db.subscriptionTier.findUnique({
      where: { slug: targetTierSlug },
    });

    if (!targetTier || !targetTier.isActive) {
      return NextResponse.json(
        { error: "Target tier not found" },
        { status: 404 },
      );
    }

    if (targetTier.permissionLevel <= currentSub.tier.permissionLevel) {
      return NextResponse.json(
        { error: "Target tier is not an upgrade" },
        { status: 400 },
      );
    }

    const interval = currentSub.interval;
    const newPriceId =
      interval === "yearly"
        ? targetTier.stripeYearlyPriceId
        : interval === "quarterly"
          ? targetTier.stripeQuarterlyPriceId
          : targetTier.stripePriceId;

    if (!newPriceId) {
      return NextResponse.json(
        {
          error: `${targetTier.name} is not priced for ${interval} billing. Contact support.`,
        },
        { status: 400 },
      );
    }

    const newPriceAmount =
      interval === "yearly"
        ? targetTier.yearlyPrice
        : interval === "quarterly"
          ? targetTier.quarterlyPrice
          : targetTier.price;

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

    await stripe.subscriptions.update(currentSub.stripeSubscriptionId, {
      items: [{ id: itemId, price: newPriceId }],
      proration_behavior: "always_invoice",
      metadata: {
        ...stripeSub.metadata,
        userId: session.user.id,
        tierId: targetTier.id,
        interval,
        upgradeSource: "dashboard_tier_cta",
      },
    });

    await db.subscription.update({
      where: { id: currentSub.id },
      data: { tierId: targetTier.id },
    });

    await grantSubscriptionAccess(session.user.id, targetTier.id);
    await syncSubscriptionStatus(currentSub.stripeSubscriptionId);

    const fromTierName = currentSub.tier.name;
    const toTierName = targetTier.name;

    void (async () => {
      const user = await db.user.findUnique({
        where: { id: session.user.id },
        select: { email: true, displayName: true, emailOptOut: true },
      });
      if (!user?.email || user.emailOptOut) return;

      const template = `tier_upgrade_${targetTier.slug}`;
      const already = await db.emailLog.findUnique({
        where: { userId_template: { userId: session.user.id, template } },
      });
      if (already) return;

      const result = await EmailSender.send(
        "conversion.sendTierUpgradeConfirmation",
        { userId: session.user.id, email: user.email },
        {
          displayName: user.displayName,
          fromTierName,
          toTierName,
          newPriceCents: newPriceAmount ?? 0,
          intervalLabel: INTERVAL_LABEL[interval] ?? interval,
        },
      );
      if (result.success) {
        await db.emailLog.create({
          data: { userId: session.user.id, template },
        });
      }
    })().catch((err) =>
      console.error("[tier-upgrade] confirmation email failed:", err),
    );

    return NextResponse.json({
      success: true,
      fromTier: fromTierName,
      toTier: toTierName,
      message: `You're on ${toTierName}. The upgrade charge is on your next invoice.`,
    });
  } catch (error) {
    console.error("POST /api/billing/tier-upgrade error:", error);
    return NextResponse.json(
      { error: "Failed to upgrade tier" },
      { status: 500 },
    );
  }
}

