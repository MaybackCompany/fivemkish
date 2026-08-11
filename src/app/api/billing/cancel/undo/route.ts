import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance } from "@/lib/stripe";

// POST /api/billing/cancel/undo — reverse a pending cancel-at-period-end.
// The plan keeps renewing; nothing is charged immediately.
export async function POST() {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const subscription = await db.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: { in: ["active", "trialing"] },
        cancelAtPeriodEnd: true,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!subscription?.stripeSubscriptionId) {
      return NextResponse.json(
        { error: "No pending cancellation found" },
        { status: 404 },
      );
    }

    const stripe = getStripeInstance();
    await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
      cancel_at_period_end: false,
    });

    await db.subscription.update({
      where: { id: subscription.id },
      data: { cancelAtPeriodEnd: false, canceledAt: null },
    });

    return NextResponse.json({
      success: true,
      message: "Cancellation undone. Your plan stays active.",
    });
  } catch (error) {
    console.error("POST /api/billing/cancel/undo error:", error);
    return NextResponse.json(
      { error: "Failed to undo cancellation" },
      { status: 500 },
    );
  }
}

