import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getOrCreateCustomer, getStripeInstance } from "@/lib/stripe";

// POST /api/billing/payment-methods/setup-intent — SetupIntent for the
// existing Stripe customer. The add-card dialog mounts PaymentElement
// against this client secret (never the legacy CardElement).
export async function POST() {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { email: true, name: true },
    });

    if (!user?.email) {
      return NextResponse.json(
        { error: "No billing account found. Please subscribe first." },
        { status: 404 },
      );
    }

    const customerId = await getOrCreateCustomer(
      session.user.id,
      user.email,
      user.name ?? undefined,
    );

    const stripe = getStripeInstance();
    const setupIntent = await stripe.setupIntents.create({
      customer: customerId,
      usage: "off_session",
      automatic_payment_methods: { enabled: true },
      metadata: { userId: session.user.id, source: "billing-hub" },
    });

    return NextResponse.json({ clientSecret: setupIntent.client_secret });
  } catch (error) {
    console.error("POST /api/billing/payment-methods/setup-intent error:", error);
    return NextResponse.json(
      { error: "Failed to start card setup" },
      { status: 500 },
    );
  }
}

