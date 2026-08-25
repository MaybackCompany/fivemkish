import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance, getOrCreateCustomer, getCustomerPinnedCurrency } from "@/lib/stripe";
import { COOKIE_CURRENCY, TIER1_CURRENCIES, type Tier1Currency } from "@/i18n/config";
import { formatMinorUnits, localizedAddonMinor } from "@/lib/pricing-matrix";
import { ensureGuestUser, backfillUserEmail } from "@/lib/guest-checkout";
import { linkReferralOnSignup } from "@/lib/referral";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { applyCartDiscount } from "@/lib/cart-pricing";
import { resolveBillingTier } from "@/lib/billing-tier";
import { checkProductPurchasable } from "@/lib/product-fulfillment";
import { entitlementsFor, ACCESS_LEVEL } from "@/lib/access-control";
import { opinlyAnonIdMetadata } from "@/lib/opinly-purchase";
import { isSchool15Code } from "../promo/school15";
import { ANALYTICS_CONSENT_COOKIE } from "@/lib/consent";
import { publicProductPresentation } from "@/lib/public-product-catalog";
import { normalizeLocale } from "@/lib/seo-meta";

// ---------------------------------------------------------------------------
// POST /api/billing/cart-checkout
//
// Multi-item ONE-TIME product cart → a single PaymentIntent (Stripe Elements,
// same confirm flow as /api/billing/intent). Memberships are NOT handled here
// (they ride the subscription flow). Server is authoritative on price and
// discount; the client total is never trusted.
//
// Volume discount by eligible subtotal: 199.99→5%, 399.99→10%, 699.99+→15%
// (EUR-scale thresholds, re-derived per charge currency; capped 30%).
// EXCLUSIVE-MAX: the applied discount is the LARGEST of {volume, member,
// promo} — never stacked (see cart-pricing). Member rate is resolved
// server-side via resolveBillingTier; guests get none. Charge currency
// follows the buyer's cookie/pinned currency (PPP via localizedAddonMinor,
// the same helper the store + order bumps use).
//
// Fulfillment: the webhook (payment_intent.succeeded, md.kind === "cart") loops
// fulfillProductPurchaseCore over md.cartItems and accrues affiliate commission
// on the discounted total.
// ---------------------------------------------------------------------------

const MAX_DISTINCT = 14; // keeps the cartItems metadata value under Stripe's 500-char limit
const MAX_QTY = 20;
// Services / 1:1 calls fulfill one deliverable per purchase, so qty is forced to 1
// (qty>1 would charge per unit but the webhook grants once). Guides stack freely.
const QTY1_TYPES = new Set(["service", "consultation"]);

interface CartItemInput {
  productId?: unknown;
  qty?: unknown;
}
interface CartRequestBody {
  items?: CartItemInput[];
  promotionCode?: string;
  email?: string;
  locale?: string;
  /** Opinly anonymous visitor id — see opinlyAnonIdMetadata. */
  anonId?: string;
}

function resolveChargeCurrency(cookieCurrency: string | undefined): Tier1Currency {
  const up = (cookieCurrency ?? "").toUpperCase();
  // AED is the price base; non-curated currencies charge AED and let Stripe
  // Adaptive Pricing present the buyer's local currency. One-time products
  // (like lifetime) have full currency_options, so INR needs no special-case.
  return (TIER1_CURRENCIES as readonly string[]).includes(up) ? (up as Tier1Currency) : "AED";
}

export async function POST(request: NextRequest) {
  let stage = "init";
  try {
    stage = "session";
    const session = await getSession();
    let userId = session?.user?.id;
    let isGuestCheckout = false;

    stage = "parse_body";
    const body: CartRequestBody = await request.json();
    const analyticsConsentAccepted =
      request.cookies.get(ANALYTICS_CONSENT_COOKIE)?.value === "accepted";
    const rawPromo =
      typeof body.promotionCode === "string" ? body.promotionCode.trim() : "";
    // SCHOOL15 is an application-owned subscription campaign. Reject it
    // before creating a guest, customer or PaymentIntent so a crafted cart
    // request cannot extend the School offer to one-time purchases.
    if (rawPromo && isSchool15Code(rawPromo)) {
      return NextResponse.json(
        {
          error: "SCHOOL15 is only available for Membership or VIP subscriptions.",
          detail: "school15_cart_ineligible",
        },
        { status: 400 },
      );
    }

    // Consolidate duplicate ids BEFORE clamping. A normal UI cart is a Record
    // keyed by id so it can't produce duplicates, but a crafted request body
    // can repeat the same id across multiple array entries — summing first
    // means the per-line qty=1 clamp (QTY1_TYPES below) can't be bypassed by
    // splitting one service across several duplicate lines.
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const summedQtyById = new Map<string, number>();
    for (const i of rawItems) {
      const id = typeof i.productId === "string" ? i.productId : "";
      if (!id) continue;
      const qty = Math.floor(Number(i.qty) || 0);
      if (qty <= 0) continue;
      summedQtyById.set(id, (summedQtyById.get(id) ?? 0) + qty);
    }

    // Clamp the consolidated cart. qty is a positive int; cart size is capped
    // so a tampered payload can't create a huge intent.
    const norm = Array.from(summedQtyById, ([id, qty]) => ({
      id,
      qty: Math.max(1, Math.min(MAX_QTY, qty)),
    })).slice(0, MAX_DISTINCT);

    if (norm.length === 0) {
      return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
    }

    // Validate the complete product set before resolving a guest identity.
    // This keeps arbitrary product IDs from creating user rows or mail side
    // effects, while retaining the same authoritative DB price/fulfillment row.
    stage = "preflight_products";
    const ids = norm.map((i) => i.id);
    const products = await db.product.findMany({
      where: { id: { in: ids } },
      select: {
        id: true, slug: true, title: true, price: true, type: true,
        description: true, outcomePromise: true,
        isActive: true, stripePriceId: true, accessGrantsJson: true, deliveryChannel: true,
        membershipRequired: true,
      },
    });
    const found = new Map(products.map((product) => [product.id, product]));
    const presentedById = new Map<string, (typeof products)[number]>();
    for (const item of norm) {
      const product = found.get(item.id);
      const presented = product ? publicProductPresentation(product) : null;
      const blocked = product ? checkProductPurchasable(product) : null;
      if (!product || !presented || blocked) {
        return NextResponse.json(
          {
            error: "Some items in your cart can't be purchased.",
            detail: "lines_rejected",
            rejected: [{
              id: item.id,
              reason: !product
                ? "unknown"
                : !presented
                  ? "public_product_not_approved"
                  : blocked!.code,
            }],
          },
          { status: 400 },
        );
      }
      presentedById.set(item.id, presented);
    }

    // Guest checkout: resolve a passwordless user from the email so the rest of
    // the flow matches a logged-in buyer (mirrors /api/billing/intent).
    if (!userId) {
      stage = "guest_resolve";
      const emailRaw = typeof body.email === "string" ? body.email.trim() : "";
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

    // Member discount + membership-gated line eligibility both need the
    // caller's real tier, resolved server-side (never trusted from the
    // client). Hoisted above load_products so the line-eligibility check
    // below can use it. Guests (no userId-backed tier) get none.
    stage = "member_resolve";
    let billingTier = await resolveBillingTier(userId);
    // Enterprise packages are one-time (no Subscription row, no lifetime-tier
    // Purchase — see src/app/api/services/route.ts ownsEnterprisePurchase),
    // so resolveBillingTier alone misses them: fall back to the same
    // grantedAccessJson probe there and treat as tierSlug "enterprise" for
    // the member rate.
    if (!billingTier) {
      const enterprisePurchase = await db.purchase.findFirst({
        where: { userId, status: "completed", grantedAccessJson: { contains: '"enterprise_hours"' } },
        select: { id: true },
      });
      if (enterprisePurchase) {
        billingTier = {
          tierName: "Enterprise",
          tierSlug: "enterprise",
          permissionLevel: 0,
          cadence: "lifetime",
          isLifetime: true,
          status: "enterprise",
          nextBillingDate: null,
        };
      }
    }
    // Canonical membership gate — MUST mirror /api/services (requireMembership /
    // entitlementsFor), never a raw Subscription/Purchase probe. admins,
    // lifetime members, and Discord-role-synced members have NO Subscription
    // row, so resolveBillingTier alone under-counts them: they'd be SHOWN
    // membership-gated SKUs on /api/services yet get rejected here (project
    // lock: docs/DECISIONS.md "canonical helpers only").
    const entitlements = await entitlementsFor(session);
    const isMember = entitlements.isMember;
    // Member discount RATE still prefers the buyer's real billing tier; a
    // privileged member with no Subscription/Purchase row falls back to a rate
    // derived from their canonical effective access level so they still get
    // the correct discount instead of none. Only the RATE derivation changes
    // here — applyCartDiscount/memberRate themselves are untouched.
    const memberRateTierSlug =
      billingTier?.tierSlug ??
      (isMember
        ? entitlements.effectiveLevel >= ACCESS_LEVEL.ELITE
          ? "elite"
          : entitlements.effectiveLevel >= ACCESS_LEVEL.BUILDER
            ? "pro"
            : null
        : null);

    stage = "load_products";

    // Drop digital products the buyer already owns (guides can't be re-bought;
    // services/consultations are re-bookable, so they stay). Prevents a stale
    // localStorage cart from re-charging an owned guide. This is a silent,
    // intentional drop (not a rejection) — the buyer already has it.
    const ownedRows = await db.purchase.findMany({
      // Include "pending" (fulfillment mid-retry), not just "completed", so a
      // buyer whose webhook is still resuming can't be double-charged for the
      // same product before the row flips to completed.
      where: { userId, productId: { in: ids }, status: { in: ["completed", "pending"] } },
      select: { productId: true },
    });
    const owned = new Set(ownedRows.map((r) => r.productId).filter((id): id is string => Boolean(id)));

    // Hard invariant: ALL-OR-NOTHING. If any requested line can't be charged
    // AND fulfilled, refuse the whole cart and name every rejected item + why
    // — silently dropping a line would let the buyer pay for an unexplained
    // subset (see cart-checkout/route.ts BUG B).
    const REASON_LABEL: Record<string, string> = {
      unknown: "unavailable",
      inactive: "no longer available",
      no_price: "has no price configured",
      below_min: "has no valid price configured",
      no_fulfillment: "can't be delivered right now",
      membership_required: "requires an active membership",
      public_product_not_approved: "is not available for public purchase",
    };
    const rejected: { id: string; title: string; reason: string }[] = [];
    const lines: { id: string; qty: number }[] = [];
    for (const i of norm) {
      const p = found.get(i.id);
      if (!p) {
        rejected.push({ id: i.id, title: i.id, reason: "unknown" });
        continue;
      }
      const presentedProduct = presentedById.get(i.id);
      if (!presentedProduct) {
        rejected.push({ id: i.id, title: i.id, reason: "public_product_not_approved" });
        continue;
      }
      presentedById.set(i.id, presentedProduct);
      const err = checkProductPurchasable(p);
      if (err) {
        rejected.push({ id: i.id, title: presentedProduct.title, reason: err.code });
        continue;
      }
      if (p.membershipRequired && !isMember) {
        rejected.push({ id: i.id, title: presentedProduct.title, reason: "membership_required" });
        continue;
      }
      if (owned.has(i.id) && !QTY1_TYPES.has(p.type)) continue; // already owned — silent drop
      // Clamp non-stackable service qty to 1 so the charge can't exceed what
      // fulfillment delivers (webhook grants once per product).
      lines.push({ id: i.id, qty: QTY1_TYPES.has(p.type) ? 1 : i.qty });
    }

    if (rejected.length > 0) {
      const detailList = rejected
        .map((r) => `"${r.title}" (${REASON_LABEL[r.reason] ?? r.reason})`)
        .join(", ");
      console.error(`[cart-checkout] blocked lines: ${rejected.map((r) => `${r.id}:${r.reason}`).join(",")}`);
      return NextResponse.json(
        {
          error: `Some items in your cart can't be purchased: ${detailList}.`,
          detail: "lines_rejected",
          rejected: rejected.map((r) => ({ id: r.id, reason: r.reason })),
        },
        { status: 400 },
      );
    }
    if (lines.length === 0) {
      return NextResponse.json(
        { error: "Nothing to buy. These items are unavailable or already owned.", detail: "no_purchasable" },
        { status: 400 },
      );
    }

    stage = "user_email";
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, displayName: true },
    });
    let resolvedEmail = user?.email?.trim() ?? "";
    if (!resolvedEmail) {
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
    const stripe = getStripeInstance();
    const cookieCurrency = request.cookies.get(COOKIE_CURRENCY)?.value;
    let chargeCurrency = resolveChargeCurrency(cookieCurrency);
    const customerId = await getOrCreateCustomer(userId, resolvedEmail, user?.displayName ?? undefined);

    // Returning buyers are pinned to their first charge currency by Stripe;
    // reconcile or the create throws a currency-mismatch.
    stage = "currency_pin";
    const pinned = await getCustomerPinnedCurrency(customerId, userId);
    if (pinned && pinned !== chargeCurrency) {
      chargeCurrency = (TIER1_CURRENCIES as readonly string[]).includes(pinned)
        ? (pinned as Tier1Currency)
        : "AED";
    }

    // Subtotal in the charge currency (PPP), authoritative.
    stage = "compute_total";
    let subtotal = 0;
    let count = 0;
    for (const l of lines) {
      const p = found.get(l.id)!;
      subtotal += localizedAddonMinor(p.price, chargeCurrency) * l.qty;
      count += l.qty;
    }

    // Promo re-resolution (never trust client). Promo is EXCLUSIVE-MAX with
    // volume/member: apply whichever single rate is larger, never combined
    // (see cart-pricing). Converted to a rate so amount_off coupons compose
    // the same way as percent_off ones.
    stage = "promo_resolve";
    let promoDiscount = 0;
    let promoCode: string | null = null;
    if (rawPromo) {
      const candidates = Array.from(new Set([rawPromo, rawPromo.toUpperCase()]));
      let match: Stripe.PromotionCode | null = null;
      let coupon: Stripe.Coupon | null = null;
      for (const code of candidates) {
        const { data } = await stripe.promotionCodes.list({
          code,
          active: true,
          limit: 1,
          expand: ["data.promotion.coupon"],
        });
        const found2 = data[0];
        const foundCoupon =
          found2 && typeof found2.promotion.coupon === "object" ? (found2.promotion.coupon as Stripe.Coupon) : null;
        if (found2 && foundCoupon && foundCoupon.valid) {
          match = found2;
          coupon = foundCoupon;
          break;
        }
      }
      if (!match || !coupon) {
        return NextResponse.json({ error: "That promo code isn't valid.", detail: "promo_invalid" }, { status: 400 });
      }

      // -----------------------------------------------------------------
      // Restriction (a): enforce the promotion code's own rules. PaymentIntents
      // never go through Stripe Checkout, so Stripe does NOT enforce any of
      // this for us — a coupon.valid check alone lets an expired, restricted,
      // or customer-scoped code apply forever.
      // -----------------------------------------------------------------
      const nowSec = Math.floor(Date.now() / 1000);
      if (
        (match.expires_at != null && match.expires_at <= nowSec) ||
        (coupon.redeem_by != null && coupon.redeem_by <= nowSec)
      ) {
        return NextResponse.json({ error: "That promo code has expired.", detail: "promo_expired" }, { status: 400 });
      }
      if (
        (match.max_redemptions != null && match.times_redeemed >= match.max_redemptions) ||
        (coupon.max_redemptions != null && coupon.times_redeemed >= coupon.max_redemptions)
      ) {
        return NextResponse.json({ error: "That promo code has been fully redeemed.", detail: "promo_fully_redeemed" }, { status: 400 });
      }
      // Raw PaymentIntents do not atomically consume Stripe promotion-code or
      // coupon redemption limits. Reject capped codes here rather than applying
      // a discount that concurrent requests could reuse indefinitely.
      if (match.max_redemptions != null || coupon.max_redemptions != null) {
        return NextResponse.json(
          { error: "Limited-use promo codes are not available for cart checkout.", detail: "promo_limited_unsupported" },
          { status: 400 },
        );
      }
      const restrictions = match.restrictions;
      if (restrictions.first_time_transaction) {
        return NextResponse.json(
          { error: "First-purchase promo codes are not available for cart checkout.", detail: "promo_first_time_unsupported" },
          { status: 400 },
        );
      }
      if (match.customer_account) {
        return NextResponse.json(
          { error: "That promo code isn't available for this account.", detail: "promo_customer_mismatch" },
          { status: 400 },
        );
      }
      if (coupon.applies_to?.products?.length) {
        return NextResponse.json(
          { error: "That promo code doesn't apply to this cart.", detail: "promo_product_restricted" },
          { status: 400 },
        );
      }

      const currencyKey = chargeCurrency.toLowerCase();
      const currencyMinimum = restrictions.currency_options?.[currencyKey]?.minimum_amount;
      let minimumAmount = currencyMinimum;
      if (minimumAmount == null && restrictions.minimum_amount != null) {
        const minCurrency = (restrictions.minimum_amount_currency ?? "").toLowerCase();
        if (minCurrency && minCurrency !== currencyKey) {
          return NextResponse.json(
            {
              error: "That promo code isn't valid in this currency.",
              detail: "promo_currency_mismatch",
            },
            { status: 400 },
          );
        }
        minimumAmount = restrictions.minimum_amount;
      }
      if (minimumAmount != null && subtotal < minimumAmount) {
          return NextResponse.json(
            {
              error: `That promo code needs a minimum order of ${formatMinorUnits(minimumAmount, chargeCurrency)}.`,
              detail: "promo_minimum_amount",
            },
            { status: 400 },
          );
      }
      if (match.customer) {
        const promoCustomerId = typeof match.customer === "string" ? match.customer : match.customer.id;
        if (promoCustomerId !== customerId) {
          return NextResponse.json(
            { error: "That promo code isn't valid for this account.", detail: "promo_wrong_customer" },
            { status: 400 },
          );
        }
      }

      // -----------------------------------------------------------------
      // Restriction (b): our own redemption bookkeeping. Promotion-code
      // redemption (times_redeemed / max_redemptions) is only decremented by
      // Stripe on Checkout Sessions and Subscriptions — never on a raw
      // PaymentIntent, which is what this cart flow creates. So Stripe's own
      // match.times_redeemed stays 0 forever here and can't be trusted.
      // Purchase rows don't carry the promo code (see prisma schema), so we
      // count prior redemptions the same way the code is recorded: in
      // metadata.promotionCode on succeeded PaymentIntents, via Search.
      // -----------------------------------------------------------------
      const escapedCode = match.code.replace(/'/g, "\\'");
      const priorRedemptions = await stripe.paymentIntents.search({
        query: `metadata['promotionCode']:'${escapedCode}' AND status:'succeeded'`,
        limit: 100,
      });
      // Reject when the cap is already met OR the result is truncated (has_more):
      // beyond one page of 100 we can't count accurately, so fail safe rather than
      // undercount and let an over-redeemed code through.
      if (priorRedemptions.has_more) {
        return NextResponse.json(
          { error: "That promo code has been fully redeemed.", detail: "promo_fully_redeemed" },
          { status: 400 },
        );
      }
      const alreadyUsedByCustomer = priorRedemptions.data.some((pi) => pi.customer === customerId);
      if (alreadyUsedByCustomer) {
        return NextResponse.json(
          { error: "That promo code has already been used on this account.", detail: "promo_already_used" },
          { status: 400 },
        );
      }

      if (coupon.percent_off != null) {
        if (coupon.percent_off <= 0 || coupon.percent_off > 100) {
          return NextResponse.json({ error: "That promo code isn't valid.", detail: "promo_invalid" }, { status: 400 });
        }
        promoDiscount = Math.round((subtotal * coupon.percent_off) / 100);
      }
      // amount_off is denominated in the coupon's OWN currency; only honor it
      // when that matches the charge currency, else its minor units would
      // mean a different amount than the PPP subtotal (over/under-discount).
      else {
        const amountOff =
          coupon.currency_options?.[currencyKey]?.amount_off ??
          ((coupon.amount_off != null && (coupon.currency ?? "").toLowerCase() === currencyKey)
            ? coupon.amount_off
            : null);
        if (amountOff == null || amountOff <= 0) {
          return NextResponse.json({ error: "That promo code isn't valid in this currency.", detail: "promo_currency_mismatch" }, { status: 400 });
        }
        promoDiscount = Math.min(amountOff, subtotal);
      }
      promoCode = match.code;
    }

    const promoRate = subtotal > 0 ? promoDiscount / subtotal : 0;
    const {
      discountMinor: discount,
      method: discountMethod,
      rate: discountRate,
    } = applyCartDiscount(subtotal, {
      promoRate,
      memberTierSlug: memberRateTierSlug,
      isLifetime: billingTier?.isLifetime ?? entitlements.isLifetime,
      currency: chargeCurrency,
    });
    const total = Math.max(0, subtotal - discount);

    // ponytail: $0 carts aren't supported here — Stripe rejects $0 PaymentIntents.
    // Only a 100%-off promo can reach this (volume caps at 30%). Upgrade path:
    // direct-grant like intent's free-lifetime branch. Until then, reject cleanly.
    if (total <= 0) {
      return NextResponse.json(
        { error: "This discount makes the order free. Contact support to redeem it.", detail: "zero_total" },
        { status: 400 },
      );
    }

    const targetCurrency = chargeCurrency.toLowerCase();
    const metadata: Record<string, string> = {
      userId,
      source: "checkout_elements",
      kind: "cart",
      currency: chargeCurrency,
      locale: normalizeLocale(typeof body.locale === "string" ? body.locale : "en"),
      ...(isGuestCheckout ? { guestCheckout: "1" } : {}),
      ...opinlyAnonIdMetadata(body.anonId, analyticsConsentAccepted),
      // Compact id:qty,... list (well under Stripe's 500-char metadata limit);
      // the webhook splits it to fulfill each product. ':' is cuid-safe.
      cartItems: lines.map((l) => `${l.id}:${l.qty}`).join(","),
      subtotalCents: String(subtotal),
      discountCents: String(discount),
      discountMethod,
      discountRate: String(discountRate),
      ...(promoCode ? { promotionCode: promoCode } : {}),
    };

    stage = "create_payment_intent";
    const paymentIntent = await stripe.paymentIntents.create({
      customer: customerId,
      amount: total,
      currency: targetCurrency,
      payment_method_types: ["card", "link"],
      setup_future_usage: "off_session",
      metadata,
      description: `Cart · ${count} item${count === 1 ? "" : "s"}`,
    });

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      intentType: "payment",
      paymentIntentId: paymentIntent.id,
      amount: total,
      subtotal,
      discountAmount: discount,
      discountMethod,
      discountRate,
      currency: targetCurrency,
      displayPrice: formatMinorUnits(total, targetCurrency),
      itemCount: count,
      tierName: `Cart · ${count} item${count === 1 ? "" : "s"}`,
      lines: lines.map((l) => ({ id: l.id, title: presentedById.get(l.id)!.title, qty: l.qty })),
    });
  } catch (error) {
    console.error(`POST /api/billing/cart-checkout error at stage=${stage}:`, error);
    if (error instanceof Stripe.errors.StripeError) {
      return NextResponse.json({ error: "Failed to initialise checkout", detail: error.code ?? "stripe_error", stage }, { status: 502 });
    }
    return NextResponse.json({ error: "Failed to initialise checkout", detail: "server_error", stage }, { status: 500 });
  }
}
