import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance } from "@/lib/stripe";
import {
  resolveDefaultPaymentMethodId,
  summarizePaymentMethod,
} from "@/lib/billing-payment-methods";

// GET /api/billing/payment-methods — list saved methods (brand, last4, expiry, default)
export async function GET() {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { stripeCustomerId: true },
    });

    if (!user?.stripeCustomerId) {
      return NextResponse.json({
        methods: [],
        hasActiveSubscription: false,
        nextChargeAt: null,
      });
    }

    const activeSub = await db.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: { in: ["active", "trialing", "past_due"] },
      },
      orderBy: { createdAt: "desc" },
      select: { stripeSubscriptionId: true, currentPeriodEnd: true },
    });

    const stripe = getStripeInstance();
    const [list, defaultId] = await Promise.all([
      stripe.customers.listPaymentMethods(user.stripeCustomerId, { limit: 20 }),
      resolveDefaultPaymentMethodId(
        stripe,
        user.stripeCustomerId,
        activeSub?.stripeSubscriptionId ?? null,
      ),
    ]);

    const methods = list.data
      .filter((pm) => pm.type === "card" || pm.type === "link")
      .map((pm) => summarizePaymentMethod(pm, defaultId));

    return NextResponse.json({
      methods,
      hasActiveSubscription: Boolean(activeSub),
      nextChargeAt: activeSub?.currentPeriodEnd ?? null,
    });
  } catch (error) {
    console.error("GET /api/billing/payment-methods error:", error);
    return NextResponse.json(
      { error: "Failed to load payment methods" },
      { status: 500 },
    );
  }
}

