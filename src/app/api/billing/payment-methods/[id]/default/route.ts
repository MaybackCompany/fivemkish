import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance } from "@/lib/stripe";
import { paymentMethodBelongsToCustomer } from "@/lib/billing-payment-methods";

type RouteContext = { params: Promise<{ id: string }> };

const paramsSchema = z.object({
  id: z.string().min(1).regex(/^pm_[A-Za-z0-9]+$/),
});

// POST /api/billing/payment-methods/[id]/default — make this method the
// one Stripe charges for renewals (customer invoice default + any active
// subscription's explicit default).
export async function POST(_req: NextRequest, { params }: RouteContext) {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const parsed = paramsSchema.safeParse(await params);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payment method" },
        { status: 400 },
      );
    }
    const paymentMethodId = parsed.data.id;

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { stripeCustomerId: true },
    });

    if (!user?.stripeCustomerId) {
      return NextResponse.json(
        { error: "No billing account found" },
        { status: 404 },
      );
    }

    const stripe = getStripeInstance();
    const pm = await paymentMethodBelongsToCustomer(
      stripe,
      paymentMethodId,
      user.stripeCustomerId,
    );
    if (!pm) {
      return NextResponse.json(
        { error: "Payment method not found" },
        { status: 404 },
      );
    }

    await stripe.customers.update(user.stripeCustomerId, {
      invoice_settings: { default_payment_method: paymentMethodId },
    });

    // If an active subscription pins its own default, repoint it too so the
    // next renewal actually uses the new method.
    const activeSubs = await db.subscription.findMany({
      where: {
        userId: session.user.id,
        status: { in: ["active", "trialing", "past_due"] },
        stripeSubscriptionId: { not: null },
      },
      select: { stripeSubscriptionId: true },
    });

    await Promise.all(
      activeSubs.map(async (sub) => {
        if (!sub.stripeSubscriptionId) return;
        const stripeSub = await stripe.subscriptions.retrieve(
          sub.stripeSubscriptionId,
        );
        if (stripeSub.default_payment_method) {
          await stripe.subscriptions.update(sub.stripeSubscriptionId, {
            default_payment_method: paymentMethodId,
          });
        }
      }),
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("POST /api/billing/payment-methods/[id]/default error:", error);
    return NextResponse.json(
      { error: "Failed to update default payment method" },
      { status: 500 },
    );
  }
}

