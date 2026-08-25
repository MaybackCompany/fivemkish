import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance, syncSubscriptionStatus } from "@/lib/stripe";
import { EmailSender } from "@/lib/email/sender";
import { authRateLimitKey, checkAuthRateLimit } from "@/lib/auth-rate-limit";
import {
  assertCanonicalPublicRecurringPrice,
  CanonicalPublicPriceError,
  configuredPriceAmountForCurrency,
} from "@/lib/canonical-subscription-price";
import { publicOfferNameForLegacyTier } from "@/lib/offer-pages";

// POST /api/billing/yearly-upgrade
//
// One-click conversion from monthly/quarterly to yearly billing on the user's
// active subscription. Uses Stripe's price-swap with prorations so the current
// period is credited and the yearly price takes over immediately.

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
      { error: rate.unavailable ? "Request protection is temporarily unavailable." : "Too many requests. Please try again later." },
      { status: rate.unavailable ? 503 : 429, headers: { "Retry-After": String(rate.retryAfter ?? 60) } },
    );
  }

  try {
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

    if (currentSub.interval === "yearly") {
      return NextResponse.json(
        { error: "You're already on yearly billing" },
        { status: 400 },
      );
    }

    if (!currentSub.tier.stripeYearlyPriceId) {
      return NextResponse.json(
        { error: "Yearly pricing not configured for your tier" },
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
      priceId: currentSub.tier.stripeYearlyPriceId,
      tierSlug: currentSub.tier.slug,
      cadence: "yearly",
      subscriptionCurrency: stripeSub.currency,
    });
    const yearlyPriceCents = priceValidation.validated
      ? priceValidation.amountMinor
      : await configuredPriceAmountForCurrency(
          stripe,
          currentSub.tier.stripeYearlyPriceId,
          stripeSub.currency,
        );
    if (yearlyPriceCents == null) {
      throw new Error("The configured yearly price has no amount for the subscription currency.");
    }

    await stripe.subscriptions.update(currentSub.stripeSubscriptionId, {
      items: [{ id: itemId, price: currentSub.tier.stripeYearlyPriceId }],
      proration_behavior: "create_prorations",
      metadata: {
        ...stripeSub.metadata,
        userId: session.user.id,
        tierId: currentSub.tier.id,
        interval: "yearly",
        conversionSource: "account_upgrade_cta",
      },
    });

    await db.subscription.update({
      where: { id: currentSub.id },
      data: { interval: "yearly" },
    });

    await syncSubscriptionStatus(currentSub.stripeSubscriptionId);

    // Fire-and-forget confirmation email. EmailLog dedups repeat conversions.
    void sendConversionEmail(
      session.user.id,
      currentSub.tier,
      stripeSub.currency,
      yearlyPriceCents,
    ).catch((err) =>
      console.error("[yearly-upgrade] confirmation email failed:", err),
    );

    return NextResponse.json({
      success: true,
      tierSlug: currentSub.tier.slug,
      message: "You're on yearly billing. The prorated credit applies to your next invoice.",
    });
  } catch (error) {
    console.error("POST /api/billing/yearly-upgrade error:", error);
    if (error instanceof CanonicalPublicPriceError) {
      return NextResponse.json(
        { error: "This plan is temporarily unavailable.", detail: "price_configuration_mismatch" },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "Failed to switch to yearly billing" },
      { status: 500 },
    );
  }
}

async function sendConversionEmail(
  userId: string,
  tier: { name: string; slug: string },
  currency: string,
  yearlyPriceCents: number,
): Promise<void> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, displayName: true, emailOptOut: true },
  });
  if (!user?.email || user.emailOptOut) return;

  const already = await db.emailLog.findUnique({
    where: { userId_template: { userId, template: "yearly_conversion" } },
  });
  if (already) return;

  const result = await EmailSender.send(
    "conversion.sendYearlyConversionConfirmation",
    { userId, email: user.email },
    {
      displayName: user.displayName,
      tierName: publicOfferNameForLegacyTier(tier.slug) ?? tier.name,
      yearlyPriceCents,
      currency,
    },
  );

  if (result.success) {
    await db.emailLog.create({
      data: { userId, template: "yearly_conversion" },
    });
  }
}
