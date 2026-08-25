import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance, getOrCreateCustomer, getAppUrl } from "@/lib/stripe";
import { verifyLeadUpsell } from "@/lib/lead-upsell";
import { checkProductPurchasable } from "@/lib/product-fulfillment";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { entitlementsFor } from "@/lib/access-control";
import { publicProductPresentation } from "@/lib/public-product-catalog";

// POST /api/billing/products/checkout — create checkout for one-time product purchase
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    const userId = session?.user?.id;

    if (!userId) {
      return NextResponse.json(
        { error: "Authentication required for product checkout" },
        { status: 401 },
      );
    }

    const billingRate = await checkAuthRateLimit(
      "billing_write",
      authRateLimitKey(request, `user:${userId}`),
    );
    if (!billingRate.allowed) {
      return NextResponse.json(
        { error: "Too many billing attempts. Please wait before trying again." },
        {
          status: 429,
          headers: { "Retry-After": String(billingRate.retryAfter ?? 60) },
        },
      );
    }

    const body = await request.json();
    const { productId, leadUpsellToken } = body as {
      productId: string;
      leadUpsellToken?: string;
    };

    if (!productId) {
      return NextResponse.json(
        { error: "productId is required" },
        { status: 400 },
      );
    }

    // Support both id and slug lookups (landing page uses slugs in URLs)
    const product = await db.product.findUnique({
      where: { id: productId },
    }) ?? await db.product.findUnique({
      where: { slug: productId },
    });

    if (!product) {
      return NextResponse.json(
        { error: "Product not found or inactive" },
        { status: 404 },
      );
    }

    const presentedProduct = publicProductPresentation(product);
    if (!presentedProduct) {
      return NextResponse.json(
        { error: "Product not found or inactive", code: "public_product_not_approved" },
        { status: 404 },
      );
    }

    const purchasableError = checkProductPurchasable(product);
    if (purchasableError) {
      return NextResponse.json(
        { error: purchasableError.message, code: purchasableError.code },
        { status: 400 },
      );
    }

    // Verify lead-upsell token if present. When valid, this bypasses the
    // membership gate (the user earned access via the lead purchase) and
    // applies the discounted price through an inline price_data line item.
    let appliedUpsell: {
      upsellCents: number;
      sourceProductId: string;
    } | null = null;

    if (leadUpsellToken) {
      const payload = verifyLeadUpsell(leadUpsellToken);
      if (
        !payload ||
        payload.userId !== userId ||
        payload.targetProductId !== product.id
      ) {
        return NextResponse.json(
          { error: "Invalid or expired lead upsell token" },
          { status: 400 },
        );
      }
      appliedUpsell = {
        upsellCents: payload.upsellCents,
        sourceProductId: payload.sourceProductId,
      };
    }

    // Member-only services: use canonical entitlements so lifetime/admin/
    // Discord-synced access is honored and expired subscriptions are rejected.
    // Lead-upsell flow bypasses this gate — the lead purchase earned it.
    if (product.membershipRequired && !appliedUpsell) {
      const entitlements = await entitlementsFor(session);
      if (!entitlements.isMember) {
        return NextResponse.json(
          {
            error:
              "This service is for active members only. Start a plan to unlock.",
          },
          { status: 403 },
        );
      }
    }

    // Check if user already purchased this product (skip for guest checkout)
    if (userId) {
      const existingPurchase = await db.purchase.findFirst({
        where: {
          userId,
          productId: product.id,
          status: { in: ["completed", "pending"] },
        },
      });

      if (existingPurchase) {
        return NextResponse.json(
          { error: "You have already purchased this product" },
          { status: 409 },
        );
      }
    }

    const stripe = getStripeInstance();
    const appUrl = getAppUrl();

    // Resolve Stripe customer for authenticated user
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, displayName: true },
    });
    const customerId = await getOrCreateCustomer(
      userId,
      user?.email ?? "",
      user?.displayName ?? undefined,
    );

    // Always present reviewed copy. A legacy Stripe Price can still point to a
    // mutable Product name/description, so using it directly would bypass the
    // public-product contract on Stripe's hosted surface.
    const lineItem = {
      price_data: {
        currency: "usd",
        unit_amount: appliedUpsell?.upsellCents ?? product.price,
        product_data: {
          name: presentedProduct.title,
          ...(presentedProduct.description
            ? { description: presentedProduct.description.slice(0, 500) }
            : {}),
        },
      },
      quantity: 1,
    };

    const checkoutSession = await stripe.checkout.sessions.create({
      ui_mode: "embedded",
      mode: "payment",
      customer: customerId,
      line_items: [lineItem],
      return_url: `${appUrl}/api/billing/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
      metadata: {
        userId,
        productId: product.id,
        ...(appliedUpsell
          ? {
              leadUpsell: "1",
              leadUpsellSource: appliedUpsell.sourceProductId,
            }
          : {}),
      },
    });

    return NextResponse.json({ clientSecret: checkoutSession.client_secret });
  } catch (error) {
    console.error("POST /api/billing/products/checkout error:", error);
    return NextResponse.json(
      { error: "Failed to create product checkout session" },
      { status: 500 },
    );
  }
}
