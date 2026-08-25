import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripeInstance } from "@/lib/stripe";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { validatePromotionCampaign } from "../school15";

// ---------------------------------------------------------------------------
// POST /api/billing/promo/validate
//
// Validates a user-entered promotion code against Stripe. Returns the coupon
// shape so the UI can render the discount preview before the user commits.
//
// This is read-only — the code is re-applied server-side in /api/billing/intent
// when the actual subscription/PaymentIntent is created. Never trust the
// returned discount amount from the client; always re-resolve at intent time.
// ---------------------------------------------------------------------------

interface Body {
  code?: string;
  // The tier/billing context is used to reject codes that don't apply to the
  // current cart (e.g. a 50% off code restricted to Elite shouldn't validate
  // for a Builder subscription). Stripe validates this at apply time, but giving
  // the user a clear message up front saves a round-trip.
  tierSlug?: string;
  billing?: "monthly" | "quarterly" | "yearly" | "lifetime";
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Body;
    const raw = typeof body.code === "string" ? body.code.trim() : "";

    if (!raw) {
      return NextResponse.json(
        { valid: false, error: "Please enter a code." },
        { status: 400 },
      );
    }

    const rate = await checkAuthRateLimit(
      "billing_write",
      authRateLimitKey(request, "promo_validate"),
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { valid: false, error: "Too many promo attempts. Please wait before trying again." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfter ?? 60) },
        },
      );
    }

    const stripe = getStripeInstance();

    // `code` is case-sensitive in Stripe, so try the exact form first, then
    // upper-case as a fallback — most promos are issued uppercase.
    const candidates = Array.from(new Set([raw, raw.toUpperCase()]));

    let matched: Stripe.PromotionCode | null = null;
    let coupon: Stripe.Coupon | null = null;
    for (const code of candidates) {
      const { data } = await stripe.promotionCodes.list({
        code,
        active: true,
        limit: 1,
        expand: ["data.promotion.coupon"],
      });
      if (data.length > 0) {
        matched = data[0];
        coupon =
          typeof matched.promotion.coupon === "object"
            ? (matched.promotion.coupon as Stripe.Coupon)
            : null;
        break;
      }
    }

    if (!matched || !coupon) {
      return NextResponse.json(
        { valid: false, error: "That code isn't active." },
        { status: 404 },
      );
    }

    if (!coupon.valid) {
      return NextResponse.json(
        { valid: false, error: "That code has expired." },
        { status: 410 },
      );
    }

    const now = Math.floor(Date.now() / 1000);
    if (matched.expires_at && matched.expires_at < now) {
      return NextResponse.json(
        { valid: false, error: "That code has expired." },
        { status: 410 },
      );
    }
    if (
      matched.max_redemptions &&
      matched.times_redeemed >= matched.max_redemptions
    ) {
      return NextResponse.json(
        { valid: false, error: "That code has been fully redeemed." },
        { status: 410 },
      );
    }
    if (coupon.redeem_by != null && coupon.redeem_by <= now) {
      return NextResponse.json(
        { valid: false, error: "That code has expired." },
        { status: 410 },
      );
    }
    if (
      coupon.max_redemptions != null &&
      coupon.times_redeemed >= coupon.max_redemptions
    ) {
      return NextResponse.json(
        { valid: false, error: "That code has been fully redeemed." },
        { status: 410 },
      );
    }

    const campaign = validatePromotionCampaign({
      code: matched.code,
      tierSlug: body.tierSlug,
      billing: body.billing,
      coupon: {
        valid: coupon.valid,
        percentOff: coupon.percent_off ?? null,
        duration: coupon.duration,
      },
    });
    if (!campaign.ok) {
      return NextResponse.json(
        { valid: false, error: campaign.error, detail: campaign.detail },
        { status: campaign.status },
      );
    }

    // Describe the discount for the UI in a neutral currency-agnostic way.
    // The client renders the actual dollar amount from its own cart math
    // (percent_off * cartTotal), since we can't know the cart here.
    const description = (() => {
      if (campaign.campaign === "school15") {
        return "15% off your first invoice";
      }
      if (coupon.percent_off) return `${coupon.percent_off}% off`;
      if (coupon.amount_off && coupon.currency) {
        const amount = (coupon.amount_off / 100).toFixed(2);
        return `${coupon.currency.toUpperCase()} ${amount} off`;
      }
      return coupon.name ?? "Discount applied";
    })();

    return NextResponse.json({
      valid: true,
      code: matched.code,
      promotionCodeId: matched.id,
      percentOff: coupon.percent_off ?? null,
      amountOff: coupon.amount_off ?? null,
      currency: coupon.currency ?? null,
      duration: coupon.duration,
      durationInMonths: coupon.duration_in_months ?? null,
      firstInvoiceOnly: campaign.firstInvoiceOnly,
      description,
    });
  } catch (err) {
    console.error("POST /api/billing/promo/validate error:", err);
    if (err instanceof Stripe.errors.StripeError) {
      return NextResponse.json(
        { valid: false, error: "Unable to verify code right now." },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { valid: false, error: "Unable to verify code right now." },
      { status: 500 },
    );
  }
}
