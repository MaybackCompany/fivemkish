import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance } from "@/lib/stripe";
import {
  paymentMethodBelongsToCustomer,
  resolveDefaultPaymentMethodId,
} from "@/lib/billing-payment-methods";

type RouteContext = { params: Promise<{ id: string }> };

const paramsSchema = z.object({
  id: z.string().min(1).regex(/^pm_[A-Za-z0-9]+$/),
});

function formatChargeDate(date: Date | null): string {
  if (!date) return "your next renewal";
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// DELETE /api/billing/payment-methods/[id] — detach a saved method.
// Guard: while a subscription is active, the default (or only) method
// cannot be removed; the error explains why with the next-charge date.
export async function DELETE(_req: NextRequest, { params }: RouteContext) {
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

    const activeSub = await db.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: { in: ["active", "trialing", "past_due"] },
      },
      orderBy: { createdAt: "desc" },
      select: { stripeSubscriptionId: true, currentPeriodEnd: true },
    });

    if (activeSub) {
      const [list, defaultId] = await Promise.all([
        stripe.customers.listPaymentMethods(user.stripeCustomerId, {
          limit: 20,
        }),
        resolveDefaultPaymentMethodId(
          stripe,
          user.stripeCustomerId,
          activeSub.stripeSubscriptionId,
        ),
      ]);

      const chargeDate = formatChargeDate(activeSub.currentPeriodEnd);

      if (list.data.length <= 1) {
        return NextResponse.json(
          {
            error: `This is your only payment method and your plan renews on ${chargeDate}. Add another card before removing this one.`,
          },
          { status: 409 },
        );
      }

      if (paymentMethodId === defaultId) {
        return NextResponse.json(
          {
            error: `This card pays your next charge on ${chargeDate}. Set another card as default before removing it.`,
          },
          { status: 409 },
        );
      }
    }

    await stripe.paymentMethods.detach(paymentMethodId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/billing/payment-methods/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to remove payment method" },
      { status: 500 },
    );
  }
}

