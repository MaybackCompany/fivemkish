import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  getStripeInstance,
  syncSubscriptionStatus,
  finalizePaidPendingTierChange,
} from "@/lib/stripe";
import { EmailSender } from "@/lib/email/sender";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import {
  assertCanonicalPublicRecurringPrice,
  CanonicalPublicPriceError,
  configuredPriceAmountForCurrency,
} from "@/lib/canonical-subscription-price";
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
  const rate = await checkAuthRateLimit(
    "billing_write",
    authRateLimitKey(request, `user:${session.user.id}`),
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many billing attempts. Please wait before trying again." },
      { status: rate.unavailable ? 503 : 429, headers: { "Retry-After": String(rate.retryAfter ?? 60) } },
    );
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

    const priceValidation = await assertCanonicalPublicRecurringPrice(stripe, {
      priceId: newPriceId,
      tierSlug: targetTier.slug,
      cadence: interval,
      subscriptionCurrency: stripeSub.currency,
    });
    const newPriceAmount = priceValidation.validated
      ? priceValidation.amountMinor
      : await configuredPriceAmountForCurrency(
          stripe,
          newPriceId,
          stripeSub.currency,
        );
    if (newPriceAmount == null) {
      throw new Error("The configured upgrade price has no amount for the subscription currency.");
    }

    const updatedStripeSub = await stripe.subscriptions.update(
      currentSub.stripeSubscriptionId,
      {
        items: [{ id: itemId, price: newPriceId }],
        proration_behavior: "always_invoice",
        payment_behavior: "pending_if_incomplete",
        metadata: {
          ...stripeSub.metadata,
          userId: session.user.id,
          // Do not replace the canonical tierId until Stripe has paid and
          // committed the pending update. Webhook/synchronous finalization checks
          // this intent against the exact live price before changing access.
          pendingTierId: targetTier.id,
          pendingTierPriceId: newPriceId,
          pendingTierInterval: interval,
          upgradeSource: "dashboard_tier_cta",
        },
      },
    );

    await syncSubscriptionStatus(currentSub.stripeSubscriptionId);
    const finalized = await finalizePaidPendingTierChange(updatedStripeSub);

    if (!finalized.finalized) {
      return NextResponse.json(
        {
          success: false,
          status: "pending_payment",
          error:
            "Stripe has not confirmed the upgrade charge yet. Your current access is unchanged.",
          fromTier: publicTierName(currentSub.tier),
          toTier: publicTierName(targetTier),
          message:
            "Your upgrade is pending payment. Your current access stays unchanged until Stripe confirms the charge.",
        },
        { status: 402 },
      );
    }

    const fromTierName = publicTierName(currentSub.tier);
    const toTierName = publicTierName(targetTier);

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
          newPriceCents: newPriceAmount,
          currency: stripeSub.currency,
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
      message: `You're now on ${toTierName}. Stripe confirmed the upgrade charge.`,
    });
  } catch (error) {
    console.error("POST /api/billing/tier-upgrade error:", error);
    if (error instanceof CanonicalPublicPriceError) {
      return NextResponse.json(
        { error: "This plan is temporarily unavailable.", detail: "price_configuration_mismatch" },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "Failed to upgrade tier" },
      { status: 500 },
    );
  }
}
