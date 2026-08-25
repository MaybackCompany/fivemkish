import { NextRequest, NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";
import Stripe from "stripe";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance, getOrCreateCustomer, getCustomerPinnedCurrency } from "@/lib/stripe";
import { verifyLeadUpsell } from "@/lib/lead-upsell";
import { ensureGuestUser, backfillUserEmail } from "@/lib/guest-checkout";
import { linkReferralOnSignup } from "@/lib/referral";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { checkProductPurchasable } from "@/lib/product-fulfillment";
import { entitlementsFor } from "@/lib/access-control";
import { localizedAddonMinor } from "@/lib/pricing-matrix";
import { opinlyAnonIdMetadata } from "@/lib/opinly-purchase";
import { XRAY_SLUG, slotCopy } from "@/lib/xray-slots";
import { xraySlotStatus, recordXrayOverflow } from "@/lib/xray-slots-db";
import { decodeFirstTouch, FIRST_TOUCH_COOKIE } from "@/lib/attribution";
import { LOCALE_META } from "@/i18n/config";
import { normalizeLocale } from "@/lib/seo-meta";
import { ANALYTICS_CONSENT_COOKIE } from "@/lib/consent";
import { publicProductPresentation } from "@/lib/public-product-catalog";

// ---------------------------------------------------------------------------
// POST /api/billing/products/intent
//
// Creates a PaymentIntent for a one-time product purchase (guides / sessions).
// Mirrors the validation logic of the old Checkout-Session variant but returns
// a client_secret usable with Stripe Elements.
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  let stage = "init";
  try {
    stage = "session";
    const session = await getSession();
    let userId = session?.user?.id;
    let isGuestCheckout = false;

    stage = "parse_body";
    const body = await request.json();
    const analyticsConsentAccepted =
      request.cookies.get(ANALYTICS_CONSENT_COOKIE)?.value === "accepted";
    const { productId, leadUpsellToken, email: guestEmailRaw, locale: bodyLocale, anonId } = body as {
      productId?: string;
      leadUpsellToken?: string;
      email?: string;
      locale?: string;
      /** Opinly anonymous visitor id — see opinlyAnonIdMetadata. */
      anonId?: string;
    };

    if (!productId) {
      return NextResponse.json(
        { error: "productId is required" },
        { status: 400 },
      );
    }

    stage = "product_lookup";
    const product =
      (await db.product.findUnique({ where: { id: productId } })) ??
      (await db.product.findUnique({ where: { slug: productId } }));

    if (!product) {
      return NextResponse.json(
        { error: "Product not found or inactive" },
        { status: 404 },
      );
    }

    const presentedProduct = publicProductPresentation(product);
    if (!presentedProduct) {
      return NextResponse.json(
        { error: "Product not found or inactive", detail: "public_product_not_approved" },
        { status: 404 },
      );
    }

    // Hard invariant: a product may be charged only if it has a valid price AND
    // a real fulfillment path. A lead upsell is a discounted re-offer of THIS
    // product, so it inherits the same fulfillment requirement. Refusing here
    // means no client is ever charged for something we cannot deliver.
    const purchasableError = checkProductPurchasable(product);
    if (purchasableError) {
      console.error(
        `[products/intent] blocked '${product.slug}': ${purchasableError.code} — ${purchasableError.message}`,
      );
      return NextResponse.json(
        { error: purchasableError.message, detail: purchasableError.code },
        { status: purchasableError.code === "inactive" ? 404 : 400 },
      );
    }

    // T1.14: the X-Ray monthly cap CLOSES checkout, it is not decoration. The
    // cap is real because delivery is by hand, and a counter that lets an
    // eleventh sale through would make every other scarcity claim on the site
    // worthless. Checked server-side here so a stale page cannot sell a slot
    // that no longer exists.
    if (product.slug === XRAY_SLUG) {
      const slots = await xraySlotStatus();
      if (slots.full) {
        // The refusal is a sales surface, not an error: capture the intent
        // instead of bouncing it.
        await recordXrayOverflow({
          email: session?.user?.email ?? null,
          firstTouchSource:
            analyticsConsentAccepted
              ? decodeFirstTouch(request.cookies.get(FIRST_TOUCH_COOKIE)?.value)?.source ?? null
              : null,
        });
        const locale = normalizeLocale(typeof bodyLocale === "string" ? bodyLocale : "en");
        const tSlots = await getTranslations({ locale, namespace: "xraySlots" });
        const opensDate = slots.opensAt
          ? new Date(slots.opensAt).toLocaleDateString(LOCALE_META[locale].intlLocale, {
              month: "long",
              day: "numeric",
            })
          : "";
        const capacityCopy = slotCopy(slots, (key, values) =>
          key === "open"
            ? tSlots("open", { cap: values.cap, remaining: values.remaining })
            : tSlots("full", { cap: values.cap, opensAt: opensDate }),
        );
        return NextResponse.json(
          {
            error: capacityCopy,
            detail: "xray_month_full",
            opensAt: slots.opensAt,
            cap: slots.cap,
          },
          { status: 409 },
        );
      }
    }

    // Resolve a guest shell only after the requested product has passed every
    // public-sale and fulfillment check. Invalid product probes must not create
    // accounts or send transactional mail.
    if (!userId) {
      stage = "guest_resolve";
      const emailRaw = typeof guestEmailRaw === "string" ? guestEmailRaw.trim() : "";
      const rl = await checkAuthRateLimit("signup", authRateLimitKey(request));
      if (!rl.allowed) {
        return NextResponse.json(
          { error: "Too many attempts. Please wait a moment and try again." },
          { status: 429 },
        );
      }
      const guest = await ensureGuestUser(emailRaw);
      if (!guest.ok) {
        return NextResponse.json(
          guest.reason === "account_exists"
            ? { error: "An account with this email already exists. Please sign in to continue.", detail: "account_exists" }
            : { error: "Enter a valid email to continue to payment.", detail: "invalid_email" },
          { status: guest.reason === "account_exists" ? 409 : 400 },
        );
      }
      userId = guest.userId;
      isGuestCheckout = true;
      if (guest.created && analyticsConsentAccepted) {
        await linkReferralOnSignup(guest.userId);
      }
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

    const stripe = getStripeInstance();

    stage = "user_lookup";
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, displayName: true },
    });
    let resolvedEmail = user?.email?.trim() ?? "";
    if (!resolvedEmail) {
      // Authenticated user with no stored email — self-heal from the captured
      // billing email instead of dead-ending. Conflict → sign in.
      const provided = typeof body.email === "string" ? body.email : "";
      if (!provided.trim()) {
        return NextResponse.json(
          { error: "Add your billing email to continue.", detail: "user_email_missing" },
          { status: 422 },
        );
      }
      const filled = await backfillUserEmail(userId, provided);
      if (!filled.ok) {
        return NextResponse.json(
          filled.reason === "account_exists"
            ? { error: "An account with this email already exists. Please sign in to continue.", detail: "account_exists" }
            : { error: "Enter a valid billing email to continue.", detail: "user_email_missing" },
          { status: filled.reason === "account_exists" ? 409 : 422 },
        );
      }
      resolvedEmail = filled.email;
    }

    stage = "stripe_customer";
    const customerId = await getOrCreateCustomer(
      userId,
      resolvedEmail,
      user?.displayName ?? undefined,
    );

    // Resolve amount + currency. Upsell token applies a discounted one-off
    // amount in USD; otherwise read from the Stripe Price.
    stage = "resolve_amount";
    let amount: number;
    let currency: string;
    const productName = presentedProduct.title;

    // Stripe pins a customer to ONE currency after their first charge; a PI in a
    // different currency is rejected ("cannot combine currencies"), which used
    // to BLOCK returning non-USD buyers on the USD fallbacks below.
    const pinned = await getCustomerPinnedCurrency(customerId, userId);

    const pinnedLow = pinned ? pinned.toLowerCase() : null;

    if (appliedUpsell) {
      // Lead upsell amount is denominated in USD.
      amount = appliedUpsell.upsellCents;
      currency = "usd";
      if (pinnedLow && pinnedLow !== "usd") {
        // Pinned non-USD buyer: localize the USD upsell so we never charge a USD
        // number as a foreign currency.
        currency = pinnedLow;
        amount = localizedAddonMinor(appliedUpsell.upsellCents, pinnedLow);
      }
    } else if (product.stripePriceId) {
      const price = await stripe.prices.retrieve(product.stripePriceId, {
        expand: ["currency_options"],
      });
      amount = price.unit_amount ?? 0;
      currency = price.currency;
      // Honor the pinned currency. Prefer the Stripe Price's localized
      // currency_option; if the price has none (e.g. a USD-only addon price),
      // PPP-localize the USD base rather than charging USD cents AS the pinned
      // currency (the old "final guard" bug that mis-priced non-USD buyers).
      if (pinnedLow && pinnedLow !== currency) {
        const opt = price.currency_options?.[pinnedLow];
        if (opt?.unit_amount != null) {
          amount = opt.unit_amount;
          currency = pinnedLow;
        } else if (price.currency === "usd") {
          amount = localizedAddonMinor(price.unit_amount ?? 0, pinnedLow);
          currency = pinnedLow;
        }
        // else: non-USD base without a pinned option — leave as the price's own
        // currency; Stripe will surface a clear currency-mismatch error.
      }
    } else {
      // No Stripe Price object — charge the product's USD base, PPP-localized to
      // the buyer's pinned currency (Stripe rejects a USD amount on a non-USD
      // customer, and a flat USD number in a foreign currency mis-prices it).
      currency = pinnedLow ?? "usd";
      amount = localizedAddonMinor(product.price, currency);
    }

    if (amount < 50) {
      return NextResponse.json(
        { error: "This product has no price configured yet." },
        { status: 400 },
      );
    }

    const metadata: Record<string, string> = {
      userId,
      productId: product.id,
      source: "checkout_elements",
      locale: normalizeLocale(typeof bodyLocale === "string" ? bodyLocale : "en"),
      ...(isGuestCheckout ? { guestCheckout: "1" } : {}),
      ...opinlyAnonIdMetadata(anonId, analyticsConsentAccepted),
      ...(appliedUpsell
        ? {
            leadUpsell: "1",
            leadUpsellSource: appliedUpsell.sourceProductId,
          }
        : {}),
    };

    stage = "create_payment_intent";
    const paymentIntent = await stripe.paymentIntents.create({
      customer: customerId,
      amount,
      currency,
      // R7: pin card + link like every other rail. PayPal/BNPL deliberately
      // route through Whop (different refund/dispute handling); exposing them
      // here via automatic_payment_methods sent revenue to a rail the
      // fulfillment was not built for.
      payment_method_types: ["card", "link"],
      metadata,
      description: productName,
    });

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      intentType: "payment" as const,
      paymentIntentId: paymentIntent.id,
      amount,
      currency,
      productId: product.id,
      productSlug: product.slug,
      productTitle: presentedProduct.title,
      productDescription: presentedProduct.description ?? null,
    });
  } catch (error) {
    console.error(`POST /api/billing/products/intent error at stage=${stage}:`, error);
    if (error instanceof Stripe.errors.StripeError) {
      return NextResponse.json(
        {
          error: "Failed to initialise product checkout",
          detail: error.code ?? "stripe_error",
          stage,
        },
        { status: 502 },
      );
    }
    return NextResponse.json(
      { error: "Failed to initialise product checkout", detail: "server_error", stage },
      { status: 500 },
    );
  }
}
