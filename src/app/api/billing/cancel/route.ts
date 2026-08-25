import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  getStripeInstance,
  revokeSubscriptionAccess,
  syncSubscriptionStatus,
} from "@/lib/stripe";
import { reconcileUserRoles } from "@/lib/discord-roles";
import {
  assertCanonicalPublicRecurringPrice,
  CanonicalPublicPriceError,
} from "@/lib/canonical-subscription-price";

type CancelOutcome =
  | "cancelled"
  | "downgraded"
  | "paused"
  | "retained"
  | "path_switched";

interface CancelBody {
  reason: string;
  reasonText?: string;
  wouldHaveStayed?: string;
  outcome: CancelOutcome;
  newTierId?: string;
}

// POST /api/billing/cancel — process cancel flow outcome
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as CancelBody;
    const { reason, reasonText, wouldHaveStayed, outcome, newTierId } = body;

    if (!reason || !outcome) {
      return NextResponse.json(
        { error: "reason and outcome are required" },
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

    // Handle outcome
    switch (outcome) {
      case "cancelled": {
        // Cancel at period end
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
        break;
      }

      case "paused": {
        if (subscription.hasPaused) {
          return NextResponse.json(
            { error: "Subscription has already been paused once" },
            { status: 400 },
          );
        }

        const resumeDate = Math.floor(Date.now() / 1000) + 30 * 86400;

        await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
          pause_collection: {
            behavior: "mark_uncollectible",
            resumes_at: resumeDate,
          },
        });

        await db.subscription.update({
          where: { id: subscription.id },
          data: {
            hasPaused: true,
            pausedAt: new Date(),
            pauseResumeDate: new Date(resumeDate * 1000),
          },
        });
        break;
      }

      case "downgraded": {
        if (!newTierId) {
          return NextResponse.json(
            { error: "newTierId is required for downgrade" },
            { status: 400 },
          );
        }

        const newTier = await db.subscriptionTier.findFirst({
          where: { id: newTierId, isActive: true, visible: true },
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
            { error: "No Stripe price for target tier" },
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
          metadata: {
            userId: session.user.id,
            tierId: newTier.id,
            interval: subscription.interval,
          },
        });

        await db.subscription.update({
          where: { id: subscription.id },
          data: { tierId: newTier.id },
        });

        await syncSubscriptionStatus(subscription.stripeSubscriptionId);
        await revokeSubscriptionAccess(session.user.id);
        await reconcileUserRoles(session.user.id).catch(() => {});
        break;
      }

      case "retained":
      case "path_switched":
        // No subscription changes needed — just save feedback
        break;

      default: {
        return NextResponse.json(
          { error: "Invalid outcome" },
          { status: 400 },
        );
      }
    }

    // Save cancel feedback
    await db.cancelFeedback.create({
      data: {
        subscriptionId: subscription.id,
        reason,
        comment: [reasonText, wouldHaveStayed].filter(Boolean).join(" | "),
        offeredDiscount: outcome !== "cancelled",
        acceptedOffer: outcome !== "cancelled",
      },
    });

    const messages: Record<CancelOutcome, string> = {
      cancelled: "Your subscription has been cancelled. Access continues until the end of your billing period.",
      paused: "Your subscription has been paused for 30 days.",
      downgraded: "Your subscription has been updated.",
      retained: "Welcome back! Your membership continues.",
      path_switched: "Your path has been updated.",
    };

    return NextResponse.json({
      success: true,
      message: messages[outcome],
    });
  } catch (error) {
    console.error("POST /api/billing/cancel error:", error);
    if (error instanceof CanonicalPublicPriceError) {
      return NextResponse.json(
        { error: "This plan is temporarily unavailable.", detail: "price_configuration_mismatch" },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "Failed to process cancellation" },
      { status: 500 },
    );
  }
}
