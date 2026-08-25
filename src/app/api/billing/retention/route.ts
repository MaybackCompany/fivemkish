import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  getStripeInstance,
  revokeSubscriptionAccess,
  syncSubscriptionStatus,
} from "@/lib/stripe";
import { reconcileUserRoles } from "@/lib/discord-roles";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import {
  assertCanonicalPublicRecurringPrice,
  CanonicalPublicPriceError,
} from "@/lib/canonical-subscription-price";

// POST /api/billing/retention — apply retention offer (discount/pause/downgrade)
export async function POST(request: NextRequest) {
  try {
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

    const body = await request.json();
    const { offerType, couponId, downgradeTierId } = body as {
      offerType: "discount" | "pause" | "downgrade";
      couponId?: string;
      downgradeTierId?: string;
    };

    if (!offerType || !["discount", "pause", "downgrade"].includes(offerType)) {
      return NextResponse.json(
        { error: "Invalid offerType. Must be: discount, pause, or downgrade" },
        { status: 400 },
      );
    }

    const subscription = await db.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: { in: ["active", "trialing"] },
      },
      include: { tier: true },
    });

    if (!subscription?.stripeSubscriptionId) {
      return NextResponse.json(
        { error: "No active subscription found" },
        { status: 404 },
      );
    }

    const stripe = getStripeInstance();

    switch (offerType) {
      case "discount": {
        // Coupon id stays server-side: the client just requests "discount" and we
        // apply the configured retention coupon (RETENTION_COUPON_IDS). An explicit
        // couponId is still honored but MUST be in the allowlist — no arbitrary
        // coupon application.
        const allowedCoupons = (process.env.RETENTION_COUPON_IDS ?? "")
          .split(",")
          .map((c) => c.trim())
          .filter(Boolean);
        if (allowedCoupons.length === 0) {
          console.error("[retention] RETENTION_COUPON_IDS not configured — rejecting coupon");
          return NextResponse.json(
            { error: "Retention offers not configured" },
            { status: 503 },
          );
        }
        const coupon = couponId ?? allowedCoupons[0];
        if (!allowedCoupons.includes(coupon)) {
          return NextResponse.json(
            { error: "Invalid retention offer" },
            { status: 400 },
          );
        }

        await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
          discounts: [{ coupon }],
        });

        // Un-cancel if it was scheduled for cancellation
        if (subscription.cancelAtPeriodEnd) {
          await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
            cancel_at_period_end: false,
          });
          await db.subscription.update({
            where: { id: subscription.id },
            data: { cancelAtPeriodEnd: false, canceledAt: null },
          });
        }

        // Record that user accepted the offer
        await db.cancelFeedback.updateMany({
          where: {
            subscriptionId: subscription.id,
            acceptedOffer: false,
          },
          data: {
            offeredDiscount: true,
            acceptedOffer: true,
          },
        });

        return NextResponse.json({ message: "Discount applied successfully" });
      }

      case "pause": {
        const resumeDate = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60; // 30 days
        await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
          pause_collection: {
            behavior: "mark_uncollectible",
            resumes_at: resumeDate,
          },
        });

        await db.subscription.update({
          where: { id: subscription.id },
          data: { status: "paused", hasPaused: true },
        });

        // Un-cancel if it was scheduled for cancellation
        if (subscription.cancelAtPeriodEnd) {
          await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
            cancel_at_period_end: false,
          });
          await db.subscription.update({
            where: { id: subscription.id },
            data: { cancelAtPeriodEnd: false, canceledAt: null },
          });
        }

        return NextResponse.json({ message: "Subscription paused successfully" });
      }

      case "downgrade": {
        if (!downgradeTierId) {
          return NextResponse.json(
            { error: "downgradeTierId is required for downgrade offers" },
            { status: 400 },
          );
        }

        const newTier = await db.subscriptionTier.findFirst({
          where: { id: downgradeTierId, isActive: true, visible: true },
        });

        if (!newTier) {
          return NextResponse.json(
            { error: "Target tier is not an available public tier" },
            { status: 404 },
          );
        }

        if (newTier.permissionLevel >= subscription.tier.permissionLevel) {
          return NextResponse.json(
            { error: "Target tier must be lower than the current tier" },
            { status: 400 },
          );
        }

        const newPriceId =
          subscription.interval === "yearly"
            ? newTier.stripeYearlyPriceId
            : newTier.stripePriceId;

        if (!newPriceId) {
          return NextResponse.json(
            { error: "No Stripe price configured for the target tier" },
            { status: 400 },
          );
        }

        const stripeSub = await stripe.subscriptions.retrieve(
          subscription.stripeSubscriptionId,
        );

        await assertCanonicalPublicRecurringPrice(stripe, {
          priceId: newPriceId,
          tierSlug: newTier.slug,
          cadence: subscription.interval,
          subscriptionCurrency: stripeSub.currency,
        });

        await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
          items: [
            {
              id: stripeSub.items.data[0].id,
              price: newPriceId,
            },
          ],
          proration_behavior: "create_prorations",
          cancel_at_period_end: false,
        });

        await db.subscription.update({
          where: { id: subscription.id },
          data: {
            tierId: downgradeTierId,
            cancelAtPeriodEnd: false,
            canceledAt: null,
          },
        });

        await syncSubscriptionStatus(subscription.stripeSubscriptionId);
        await revokeSubscriptionAccess(session.user.id);
        await reconcileUserRoles(session.user.id).catch(() => {});

        return NextResponse.json({ message: "Subscription downgraded successfully" });
      }

      default:
        return NextResponse.json(
          { error: "Unknown offer type" },
          { status: 400 },
        );
    }
  } catch (error) {
    console.error("POST /api/billing/retention error:", error);
    if (error instanceof CanonicalPublicPriceError) {
      return NextResponse.json(
        { error: "This plan is temporarily unavailable.", detail: "price_configuration_mismatch" },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "Failed to apply retention offer" },
      { status: 500 },
    );
  }
}
