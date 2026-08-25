import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance, getOrCreateCustomer, getCustomerPinnedCurrency, upsertSubscriptionRecord, validateLifetimeTierFloor } from "@/lib/stripe";
import {
  COOKIE_CURRENCY,
  COOKIE_LOCALE,
  LOCALE_META,
  TIER1_CURRENCIES,
  type Locale,
  type Tier1Currency,
} from "@/i18n/config";
import {
  isAudiencePath,
  learningPathForAudience,
  type AudiencePath,
} from "@/lib/audience-path";
import { resolveCheckoutJourneySource } from "@/lib/checkout-destinations";
import {
  formatMinorUnits,
  localizedAddonMinor,
} from "@/lib/pricing-matrix";
import { selectStripePriceId, selectSeatStripePriceId } from "@/lib/stripe-price-fields";
import { HOUR_PACKAGES } from "@/lib/enterprise-hours";
import { ensureGuestUser, backfillUserEmail } from "@/lib/guest-checkout";
import { linkReferralOnSignup } from "@/lib/referral";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { checkProductPurchasable } from "@/lib/product-fulfillment";
import { opinlyAnonIdMetadata } from "@/lib/opinly-purchase";
import { decodeFirstTouch, firstTouchMetadata, FIRST_TOUCH_COOKIE } from "@/lib/attribution";
import { validatePromotionCampaign } from "../promo/school15";
import { canCheckoutEnterpriseApplication } from "@/lib/enterprise/qualification";
import { ANALYTICS_CONSENT_COOKIE } from "@/lib/consent";
import {
  assertCanonicalPublicRecurringPrice,
  CanonicalPublicPriceError,
} from "@/lib/canonical-subscription-price";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";
import { publicProductPresentation } from "@/lib/public-product-catalog";

// ---------------------------------------------------------------------------
// POST /api/billing/intent
//
// Creates a Subscription (recurring) or PaymentIntent (lifetime) using the
// `default_incomplete` pattern so the client can confirm payment inline with
// Stripe Elements — no hosted Checkout iframe.
//
// Returns a `client_secret` plus the intent kind so the client knows which
// confirm* method to call (confirmPayment vs confirmSetup for trials).
// ---------------------------------------------------------------------------

type BillingPeriod = "monthly" | "quarterly" | "yearly" | "lifetime";
type IntentType = "payment" | "setup";

interface IntentRequestBody {
  locale?: string;
  tierSlug?: string;
  tierId?: string;
  billing?: BillingPeriod;
  interval?: "monthly" | "yearly";
  orderBumpProductIds?: string[];
  intakeId?: string;
  promotionCode?: string;
  /** Guest checkout email (when no session). Buyer pays without logging in. */
  email?: string;
  /** Enterprise one-time dev-hours package (8/16/24/40/50). */
  hours?: number | string;
  /** Compatible two-track learning path retained for existing fulfillment. */
  path?: "server_owner" | "developer" | "entrepreneur";
  /** Exact acquisition/onboarding audience retained separately from learning-track compatibility. */
  audiencePath?: AudiencePath;
  /** Validated public CTA source such as plan-vip or audience-tebex-sellers. */
  acquisitionSource?: string;
  /** Functional recommendation context. Only the canonical checkup value is accepted. */
  journeySource?: string;
  /** Total seats (1 = solo). Each extra seat bills the tier's seat-extension
   *  price (30% of the plan) on the same cadence. */
  seats?: number;
  /** Opinly anonymous visitor id, forwarded into Stripe metadata so the webhook
   *  can attribute the purchase to the campaign that brought this visitor in. */
  anonId?: string;
}

const MAX_SEATS = 10;

function resolveSeats(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(MAX_SEATS, Math.floor(n)));
}

// (tier,interval)->Price-ID FIELD selection now lives in the shared seam module
// src/lib/stripe-price-fields.ts (selectStripePriceId / selectSeatStripePriceId),
// so the charge path and resolve-price read ONE definition (ADR 0002, 01c). The
// route still reads the DB SubscriptionTier row + picks the field; only the
// mapping moved. The golden's stripePriceIdField column proves the mapping is
// unchanged for every (tier,interval).

function resolveBilling(body: IntentRequestBody): BillingPeriod {
  if (
    body.billing &&
    ["monthly", "quarterly", "yearly", "lifetime"].includes(body.billing)
  ) {
    return body.billing;
  }
  if (body.interval === "yearly") return "yearly";
  return "monthly";
}

function resolveChargeCurrency(
  cookieCurrency: string | undefined,
  billing: BillingPeriod,
): Tier1Currency {
  const up = (cookieCurrency ?? "").toUpperCase();
  const isTier1 = (TIER1_CURRENCIES as readonly string[]).includes(up);
  // AED is the price base now. Non-curated currencies charge AED base and let
  // Stripe Adaptive Pricing present the buyer's local currency.
  if (!isTier1) return "AED";
  // INR on recurring requires RBI e-mandate (and has no recurring currency_option)
  // — fall back to the AED base except on lifetime.
  if (up === "INR" && billing !== "lifetime") return "AED";
  return up as Tier1Currency;
}

function resolveLocale(cookieLocale: string | undefined): Locale {
  if (cookieLocale && cookieLocale in LOCALE_META) {
    return cookieLocale as Locale;
  }
  return "en";
}

type LifetimePromotionResult =
  | { ok: true; discountAmount: number }
  | { ok: false; detail: string; error: string };

/**
 * Stripe does not apply or redeem promotion codes on raw PaymentIntents. Keep
 * the small subset we can reproduce exactly and reject every restriction that
 * would otherwise be silently bypassed or require an atomic redemption write.
 */
function validateLifetimePromotion(
  promotionCode: Stripe.PromotionCode,
  coupon: Stripe.Coupon,
  customerId: string,
  subtotal: number,
  currency: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): LifetimePromotionResult {
  const reject = (detail: string, error: string): LifetimePromotionResult => ({
    ok: false,
    detail,
    error,
  });
  const normalizedCurrency = currency.toLowerCase();

  if (!promotionCode.active || !coupon.valid) {
    return reject("promo_invalid", "That promo code isn't valid.");
  }
  if (
    (promotionCode.expires_at != null && promotionCode.expires_at <= nowSeconds) ||
    (coupon.redeem_by != null && coupon.redeem_by <= nowSeconds)
  ) {
    return reject("promo_expired", "That promo code has expired.");
  }

  const promotionLimit = promotionCode.max_redemptions;
  const couponLimit = coupon.max_redemptions;
  if (
    (promotionLimit != null && promotionCode.times_redeemed >= promotionLimit) ||
    (couponLimit != null && coupon.times_redeemed >= couponLimit)
  ) {
    return reject("promo_fully_redeemed", "That promo code has already been fully redeemed.");
  }
  if (promotionLimit != null || couponLimit != null) {
    return reject(
      "promo_limited_unsupported",
      "Limited-use promo codes aren't available for lifetime checkout. Please contact support.",
    );
  }

  // These restrictions are enforced by Stripe Checkout/Subscriptions, but a
  // manually discounted PaymentIntent has no authoritative consumption step.
  // Reject rather than silently treating them as unrestricted coupons.
  if (promotionCode.customer_account) {
    return reject("promo_customer_mismatch", "That promo code isn't available for this account.");
  }
  if (promotionCode.customer) {
    const restrictedCustomerId =
      typeof promotionCode.customer === "string"
        ? promotionCode.customer
        : promotionCode.customer.id;
    if (restrictedCustomerId !== customerId) {
      return reject("promo_customer_mismatch", "That promo code isn't available for this account.");
    }
  }
  if (promotionCode.restrictions.first_time_transaction) {
    return reject(
      "promo_first_time_unsupported",
      "First-purchase promo codes aren't available for lifetime checkout. Please contact support.",
    );
  }
  if (coupon.applies_to?.products?.length) {
    return reject(
      "promo_product_restricted",
      "That promo code doesn't apply to this lifetime checkout.",
    );
  }

  const currencyMinimum = promotionCode.restrictions.currency_options?.[
    normalizedCurrency
  ]?.minimum_amount;
  let minimumAmount = currencyMinimum;
  if (minimumAmount == null && promotionCode.restrictions.minimum_amount != null) {
    if (
      promotionCode.restrictions.minimum_amount_currency?.toLowerCase() !==
      normalizedCurrency
    ) {
      return reject("promo_currency_mismatch", "That promo code isn't valid in this currency.");
    }
    minimumAmount = promotionCode.restrictions.minimum_amount;
  }
  if (minimumAmount != null && subtotal < minimumAmount) {
    return reject(
      "promo_minimum_not_met",
      "This checkout doesn't meet the promo code's minimum amount.",
    );
  }

  if (coupon.percent_off != null) {
    if (coupon.percent_off <= 0 || coupon.percent_off > 100) {
      return reject("promo_invalid", "That promo code isn't valid.");
    }
    return {
      ok: true,
      discountAmount: Math.round((subtotal * coupon.percent_off) / 100),
    };
  }

  const currencyAmountOff = coupon.currency_options?.[normalizedCurrency]?.amount_off;
  let amountOff = currencyAmountOff;
  if (amountOff == null && coupon.amount_off != null) {
    if (coupon.currency?.toLowerCase() !== normalizedCurrency) {
      return reject("promo_currency_mismatch", "That promo code isn't valid in this currency.");
    }
    amountOff = coupon.amount_off;
  }
  if (amountOff == null || amountOff <= 0) {
    return reject("promo_invalid", "That promo code isn't valid.");
  }
  return { ok: true, discountAmount: Math.min(amountOff, subtotal) };
}

/**
 * Resolve the unit amount for a price in the requested currency. Prices with
 * `currency_options` populated return the override amount; otherwise falls
 * back to the base `unit_amount`.
 */
// Stripe Price objects are immutable in amount per (price, currency), so the
// resolved minor-unit amount is safe to cache process-wide. This is the hot
// path behind the "Preparing your checkout…" spinner: every lifetime / dev-hours
// / product intent fetches its price, and buyers hit the same handful of prices,
// so the first request warms the cache and the rest skip the Stripe round-trip
// (~150-300ms each). A short TTL bounds staleness if a price is edited in the
// Stripe dashboard.
const PRICE_AMOUNT_TTL_MS = 10 * 60 * 1000;
const priceAmountCache = new Map<
  string,
  { value: { amount: number; currency: string }; expires: number }
>();

async function resolvePriceAmount(
  stripe: Stripe,
  priceId: string,
  currency: string,
): Promise<{ amount: number; currency: string }> {
  const lower = currency.toLowerCase();
  const key = `${priceId}:${lower}`;
  const now = Date.now();
  const cached = priceAmountCache.get(key);
  if (cached && cached.expires > now) return cached.value;

  const price = await stripe.prices.retrieve(priceId, {
    expand: ["currency_options"],
  });
  const override = (price as Stripe.Price & {
    currency_options?: Record<string, { unit_amount: number | null }>;
  }).currency_options?.[lower];

  const value =
    override?.unit_amount != null
      ? { amount: override.unit_amount, currency: lower }
      : { amount: price.unit_amount ?? 0, currency: price.currency };

  priceAmountCache.set(key, { value, expires: now + PRICE_AMOUNT_TTL_MS });
  return value;
}

/**
 * Dynamic-priced bumps (no stripePriceId — e.g. the Script Builds, charged from
 * Product.price via localizedAddonMinor like the store) still need a Stripe
 * PRODUCT id for subscription add_invoice_items price_data. Get-or-create ONE
 * deterministic Stripe product per DB slug so repeat checkouts reuse it instead
 * of littering the Stripe catalog.
 */
async function getOrCreateBumpStripeProduct(
  stripe: Stripe,
  slug: string,
  title: string,
): Promise<string> {
  const id = `fmcbump_${slug.replace(/[^A-Za-z0-9_-]/g, "")}`;
  try {
    return (await stripe.products.retrieve(id)).id;
  } catch {
    try {
      return (await stripe.products.create({ id, name: title })).id;
    } catch (err) {
      // Lost a create race with a concurrent checkout — the product exists now.
      if (
        err instanceof Stripe.errors.StripeError &&
        err.code === "resource_already_exists"
      ) {
        return (await stripe.products.retrieve(id)).id;
      }
      throw err;
    }
  }
}

// Renders the price label from the EXACT minor-unit amount Stripe resolved
// for this request, so the pay button, summary, and charge always agree.
// (The previous version read the DB tier row, whose USD-cent baselines were
// rendered with the charge currency's symbol: a 392,99 EUR charge showed a
// "384,99 EUR" button.)
function formatDisplayPrice(
  amountMinor: number | null,
  billing: BillingPeriod,
  currency: string,
): string {
  if (amountMinor == null) return "";
  const money = formatMinorUnits(amountMinor, currency);
  switch (billing) {
    case "monthly":
      return `${money}/mo`;
    case "quarterly":
      return `${money} every 3 months`;
    case "yearly":
      return `${money}/year`;
    case "lifetime":
      return `${money} one-time`;
  }
}

export async function POST(request: NextRequest) {
  let stage = "init";
  try {
    stage = "session";
    const session = await getSession();
    let userId = session?.user?.id;
    let isGuestCheckout = false;

    stage = "parse_body";
    const body: IntentRequestBody = await request.json();
    const tierSlug = body.tierSlug;
    const tierId = body.tierId;
    const billing = resolveBilling(body);
    const analyticsConsentAccepted =
      request.cookies.get(ANALYTICS_CONSENT_COOKIE)?.value === "accepted";
    const audiencePath = isAudiencePath(body.audiencePath)
      ? body.audiencePath
      : isAudiencePath(body.path)
        ? body.path
        : body.path === "entrepreneur"
          ? "tebex_seller"
          : null;
    const path = audiencePath ? learningPathForAudience(audiencePath) : null;
    const checkoutJourneySource = resolveCheckoutJourneySource(body.journeySource);

    if (!tierSlug && !tierId && body.hours == null) {
      return NextResponse.json(
        { error: "Invalid request: tierSlug or tierId is required" },
        { status: 400 },
      );
    }

    if (body.hours == null && (billing === "quarterly" || billing === "lifetime")) {
      const requestedTierSlug =
        tierSlug ??
        (tierId
          ? (
              await db.subscriptionTier.findUnique({
                where: { id: tierId },
                select: { slug: true },
              })
            )?.slug
          : null);
      if (requestedTierSlug === "pro" || requestedTierSlug === "elite") {
        return NextResponse.json(
          {
            error: "Membership and VIP are available with monthly or yearly billing.",
            detail: "unsupported_public_billing_cadence",
          },
          { status: 400 },
        );
      }
    }

    const preflightTier = body.hours == null
      ? tierSlug
        ? await db.subscriptionTier.findUnique({ where: { slug: tierSlug } })
        : await db.subscriptionTier.findUnique({ where: { id: tierId! } })
      : null;
    if (body.hours == null) {
      if (!preflightTier || !preflightTier.isActive) {
        return NextResponse.json(
          { error: "Subscription tier not found or inactive" },
          { status: 404 },
        );
      }
      if (!selectStripePriceId(preflightTier, billing)) {
        return NextResponse.json(
          {
            error: `No Stripe price configured for ${billing} billing on ${preflightTier.slug}`,
          },
          { status: 400 },
        );
      }
    } else {
      const requestedPackage = HOUR_PACKAGES.find(
        (item) => item.hours === Number(body.hours),
      );
      if (!requestedPackage?.stripePriceId) {
        return NextResponse.json({ error: "Invalid dev-hours package" }, { status: 400 });
      }
      const applicationId = typeof body.intakeId === "string" ? body.intakeId.trim() : "";
      if (!applicationId) {
        return NextResponse.json(
          {
            error: "An approved Enterprise application is required before payment.",
            detail: "enterprise_application_required",
          },
          { status: 403 },
        );
      }
      if (!userId) {
        const application = await db.enterpriseApplication.findUnique({
          where: { id: applicationId },
          select: {
            applicationKind: true,
            email: true,
            qualificationStatus: true,
            status: true,
          },
        });
        const email = typeof body.email === "string" ? body.email.trim() : "";
        if (!canCheckoutEnterpriseApplication(application, email)) {
          return NextResponse.json(
            {
              error: "This Enterprise application is not approved for payment.",
              detail: "enterprise_application_not_approved",
            },
            { status: 403 },
          );
        }
      }
    }

    // Resolve every requested add-on before guest creation or billing writes.
    // A request is all-or-nothing: an unknown, retired, unapproved, or
    // unfulfillable item rejects the checkout instead of silently changing the
    // amount and fulfillment after the buyer selected it.
    stage = "order_bump_lookup";
    const rawOrderBumpProductIds = body.orderBumpProductIds ?? [];
    if (
      !Array.isArray(rawOrderBumpProductIds) ||
      rawOrderBumpProductIds.some((value) => typeof value !== "string" || value.length === 0)
    ) {
      return NextResponse.json(
        { error: "One or more add-ons are unavailable.", detail: "order_bump_unavailable" },
        { status: 400 },
      );
    }
    const orderBumpProductIds = [...new Set(rawOrderBumpProductIds)];
    const resolvedBumps: {
      productId: string;
      slug: string;
      amountMinor: number;
      title: string;
      stripePriceId: string | null;
    }[] = [];

    if (orderBumpProductIds.length > 0) {
      const bumpSelect = {
        id: true, slug: true, stripePriceId: true, price: true, title: true,
        isActive: true, accessGrantsJson: true, deliveryChannel: true,
        type: true, description: true, outcomePromise: true, membershipRequired: true,
      } as const;
      const byId = await db.product.findMany({
        where: { id: { in: orderBumpProductIds }, isActive: true },
        select: bumpSelect,
      });
      const foundIds = new Set(byId.map((product) => product.id));
      const missingSlugs = orderBumpProductIds.filter((key) => !foundIds.has(key));
      const bySlug = missingSlugs.length
        ? await db.product.findMany({
            where: { slug: { in: missingSlugs }, isActive: true },
            select: bumpSelect,
          })
        : [];
      const productsByKey = new Map<string, (typeof byId)[number]>();
      for (const product of [...byId, ...bySlug]) {
        productsByKey.set(product.id, product);
        productsByKey.set(product.slug, product);
      }
      const acceptedProductIds = new Set<string>();
      for (const key of orderBumpProductIds) {
        const product = productsByKey.get(key);
        const presentedProduct = product
          ? publicProductPresentation(product)
          : null;
        const blocked = product ? checkProductPurchasable(product) : null;
        if (!product || !presentedProduct || blocked) {
          return NextResponse.json(
            { error: "One or more add-ons are unavailable.", detail: "order_bump_unavailable" },
            { status: 400 },
          );
        }
        if (acceptedProductIds.has(product.id)) continue;
        acceptedProductIds.add(product.id);
        resolvedBumps.push({
          productId: product.id,
          slug: product.slug,
          amountMinor: product.price,
          title: presentedProduct.title,
          stripePriceId: product.stripePriceId,
        });
      }
    }
    const resolvedBumpProductIds = resolvedBumps.map((bump) => bump.productId);

    // Guest checkout: no session → resolve a (passwordless) user from the email
    // so the rest of the flow is identical to a logged-in buyer. Refuses an
    // email that already belongs to a real account (they must sign in).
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
      if (guest.created) {
        // Referral attribution for guest buyers: the qu_ref cookie is on THIS
        // request, but no signup path ever ran for a guest-minted user, so
        // referred guests earned their affiliate nothing (confirmed P0,
        // 2026-07-10). Idempotent + self-guarded inside.
        if (analyticsConsentAccepted) {
          await linkReferralOnSignup(guest.userId);
        }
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

    // ── Enterprise one-time dev-hours package — fixed price, not a tier ──
    if (body.hours != null) {
      const pkg = HOUR_PACKAGES.find((h) => h.hours === Number(body.hours))!;
      if (!pkg.stripePriceId) {
        return NextResponse.json({ error: "Invalid dev-hours package" }, { status: 400 });
      }
      stage = "hours_intent";
      const stripe = getStripeInstance();
      const cookieCurrency = request.cookies.get(COOKIE_CURRENCY)?.value;
      let chargeCurrency = resolveChargeCurrency(cookieCurrency, "lifetime");
      const u = await db.user.findUnique({
        where: { id: userId },
        select: { email: true, displayName: true },
      });
      const email = u?.email?.trim() ?? "";
      if (!email) {
        return NextResponse.json(
          { error: "Add an email to your account first." },
          { status: 400 },
        );
      }
      const intakeId = typeof body.intakeId === "string" ? body.intakeId.trim() : "";
      if (!intakeId) {
        return NextResponse.json(
          {
            error: "An approved Enterprise application is required before payment.",
            detail: "enterprise_application_required",
          },
          { status: 403 },
        );
      }
      stage = "hours_application_check";
      const application = await db.enterpriseApplication.findUnique({
        where: { id: intakeId },
        select: {
          applicationKind: true,
          email: true,
          qualificationStatus: true,
          status: true,
        },
      });
      if (!canCheckoutEnterpriseApplication(application, email)) {
        return NextResponse.json(
          {
            error: "This Enterprise application is not approved for payment.",
            detail: "enterprise_application_not_approved",
          },
          { status: 403 },
        );
      }
      if (audiencePath) {
        await db.user.update({
          where: { id: userId },
          data: { selectedAudiencePath: audiencePath },
        });
      }
      const customerId = await getOrCreateCustomer(userId, email, u?.displayName ?? undefined);
      const pinnedHours = await getCustomerPinnedCurrency(customerId, userId);
      if (pinnedHours && pinnedHours !== chargeCurrency) {
        chargeCurrency = (TIER1_CURRENCIES as readonly string[]).includes(pinnedHours)
          ? (pinnedHours as Tier1Currency)
          : "AED";
      }
      const { amount, currency } = await resolvePriceAmount(stripe, pkg.stripePriceId, chargeCurrency);
      // Optional order bumps ride the same one-time PaymentIntent, PPP-localized
      // to the resolved charge currency (the exact amount the checkout UI shows).
      // The webhook (fulfillEnterpriseHoursIntent) reads orderBumpProductIds off
      // the intent metadata and opens each bump's ServiceTicket/grants — every
      // id in metadata is included in the amount, so charge == fulfillment.
      let hoursTotal = amount;
      for (const bump of resolvedBumps) {
        hoursTotal += localizedAddonMinor(bump.amountMinor, currency);
      }
      const pi = await stripe.paymentIntents.create({
        customer: customerId,
        amount: hoursTotal,
        currency,
        payment_method_types: ["card", "link"],
        setup_future_usage: "off_session",
        metadata: {
          userId,
          kind: "enterprise_hours",
          hours: String(pkg.hours),
          package: pkg.slug,
          applicationId: intakeId,
          locale: resolveLocale(
            typeof body.locale === "string"
              ? body.locale
              : request.cookies.get(COOKIE_LOCALE)?.value,
          ),
          ...(isGuestCheckout ? { guestCheckout: "1" } : {}),
          ...(path ? { path } : {}),
          ...(audiencePath ? { audiencePath } : {}),
          ...(checkoutJourneySource ? { journeySource: checkoutJourneySource } : {}),
          ...opinlyAnonIdMetadata(body.anonId, analyticsConsentAccepted),
          ...(resolvedBumpProductIds.length
            ? { orderBumpProductIds: JSON.stringify(resolvedBumpProductIds) }
            : {}),
        },
        description: `Enterprise: ${pkg.name}`,
      });
      return NextResponse.json({
        clientSecret: pi.client_secret,
        intentType: "payment" as IntentType,
        amount: hoursTotal,
        currency,
        tierName: pkg.name,
        tierSlug: "enterprise",
        tierDescription: "One-time, done with you. We build it, you own it.",
        features: [],
        displayPrice: formatMinorUnits(hoursTotal, currency),
        locale: "en",
      });
    }

    stage = "tier_lookup";
    const tier = preflightTier!;
    const publicTierName =
      publicOfferNameForLegacyTier(tier.slug) ??
      publicOfferLabelForLegacyPlanLabel(tier.name);

    const stripePriceId = selectStripePriceId(tier, billing)!;

    const isLifetime = billing === "lifetime";

    if (isLifetime) {
      stage = "lifetime_entitlement_floor";
      const floor = await validateLifetimeTierFloor(userId, tier.id);
      if (!floor.allowed) {
        return NextResponse.json(
          {
            error:
              "Choose lifetime access at your current membership level or higher.",
            detail: "lifetime_tier_below_current_access",
          },
          { status: 409 },
        );
      }
    }

    if (!isLifetime) {
      stage = "existing_subscription_check";
      const existingSub = await db.subscription.findFirst({
        where: {
          userId,
          status: { in: ["active", "trialing"] },
        },
      });
      if (existingSub) {
        return NextResponse.json(
          {
            error:
              "You already have an active subscription. Use the billing portal to manage it.",
            detail: "active_subscription",
          },
          { status: 409 },
        );
      }
    }

    const stripe = getStripeInstance();

    // The page locale the buyer is actually reading wins over the cookie:
    // a stale qu_locale cookie was rendering the Stripe element in another
    // language than the page around it.
    const bodyLocale = typeof body.locale === "string" ? body.locale : undefined;
    const cookieLocale = bodyLocale ?? request.cookies.get(COOKIE_LOCALE)?.value;
    const cookieCurrency = request.cookies.get(COOKIE_CURRENCY)?.value;
    const buyerLocale = resolveLocale(cookieLocale);
    let chargeCurrency = resolveChargeCurrency(cookieCurrency, billing);
    const stripeLocale = LOCALE_META[buyerLocale]?.stripeLocale ?? "en";

    stage = "user_lookup";
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, displayName: true },
    });
    let resolvedEmail = user?.email?.trim() ?? "";
    if (!resolvedEmail) {
      // Authenticated user with no stored email (OAuth signup whose provider
      // returned none, or a seeded row). Self-heal from the email the checkout
      // capture step submits instead of dead-ending. Conflict → sign in.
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

    // Returning buyers are pinned to their first charge currency by Stripe;
    // geo/cookie detection must yield or this request 500s with a currency
    // mismatch. Curated currencies switch directly; anything else falls back
    // to the AED price base.
    stage = "currency_pin";
    const pinned = await getCustomerPinnedCurrency(customerId, userId);
    if (pinned && pinned !== chargeCurrency) {
      chargeCurrency = (TIER1_CURRENCIES as readonly string[]).includes(pinned)
        ? (pinned as Tier1Currency)
        : "AED";
    }

    try {
      await stripe.customers.update(customerId, {
        preferred_locales: [stripeLocale],
      });
    } catch (err) {
      console.warn("Failed to update Stripe customer preferred_locales:", err);
    }

    try {
      await db.user.update({
        where: { id: userId },
        data: {
          preferredLocale: buyerLocale,
          preferredCurrency: chargeCurrency,
          ...(audiencePath ? { selectedAudiencePath: audiencePath } : {}),
        },
      });
    } catch (err) {
      console.warn("Failed to persist user locale/currency:", err);
    }

    // Team seats: 1 = solo (no extra line); each extra seat bills the tier's
    // seat-extension price on the same cadence. Fail loud if a tier/billing
    // combo has no seat price rather than silently dropping paid seats.
    const seats = resolveSeats(body.seats);
    const extraSeats = Math.max(0, seats - 1);
    const seatPriceId = extraSeats > 0 ? selectSeatStripePriceId(tier, billing) : null;
    if (extraSeats > 0 && !seatPriceId) {
      return NextResponse.json(
        {
          error: `Extra seats aren't available for ${tier.slug} ${billing}. Pick 1 seat or contact support.`,
          detail: "seats_not_configured",
        },
        { status: 400 },
      );
    }

    const intakeId =
      typeof body.intakeId === "string" ? body.intakeId : undefined;

    // Resolve promotion code, if any. We only accept codes that Stripe considers
    // currently active; an invalid code fails loud so the user sees why rather
    // than silently paying full price. Never trust the client-side validator —
    // re-resolve the coupon here so a stale or tampered code can't reduce the
    // charge.
    stage = "promo_resolve";
    let resolvedPromo: {
      promotionCode: Stripe.PromotionCode;
      promotionCodeId: string;
      code: string;
      coupon: Stripe.Coupon;
    } | null = null;
    const rawPromo =
      typeof body.promotionCode === "string" ? body.promotionCode.trim() : "";

    if (rawPromo) {
      const candidates = Array.from(new Set([rawPromo, rawPromo.toUpperCase()]));
      for (const code of candidates) {
        const { data } = await stripe.promotionCodes.list({
          code,
          active: true,
          limit: 1,
          expand: ["data.promotion.coupon"],
        });
        const match = data[0];
        const coupon =
          match && typeof match.promotion.coupon === "object"
            ? (match.promotion.coupon as Stripe.Coupon)
            : null;
        if (match && coupon && coupon.valid) {
          resolvedPromo = {
            promotionCode: match,
            promotionCodeId: match.id,
            code: match.code,
            coupon,
          };
          break;
        }
      }
      if (!resolvedPromo) {
        return NextResponse.json(
          { error: "That promo code isn't valid.", detail: "promo_invalid" },
          { status: 400 },
        );
      }

      const campaign = validatePromotionCampaign({
        code: resolvedPromo.code,
        tierSlug: tier.slug,
        billing,
        coupon: {
          valid: resolvedPromo.coupon.valid,
          percentOff: resolvedPromo.coupon.percent_off ?? null,
          duration: resolvedPromo.coupon.duration,
        },
      });
      if (!campaign.ok) {
        stage = "promo_validate_campaign";
        return NextResponse.json(
          { error: campaign.error, detail: campaign.detail },
          { status: campaign.status },
        );
      }
    }

    const acquisitionSource =
      analyticsConsentAccepted &&
      body.acquisitionSource &&
      /^[a-z0-9][a-z0-9-]{0,63}$/.test(body.acquisitionSource)
        ? body.acquisitionSource
        : null;

    // T1.11: carry the first-touch channel into Stripe so the webhook can write
    // it onto the Purchase row. This is the only point where the browser's
    // cookie and the money meet — after checkout the buyer may never return
    // with that cookie, so a channel not captured here is lost for good.
    const firstTouch = analyticsConsentAccepted
      ? decodeFirstTouch(request.cookies.get(FIRST_TOUCH_COOKIE)?.value)
      : null;

    const metadata: Record<string, string> = {
      userId,
      tierId: tier.id,
      tierSlug: tier.slug,
      billing,
      seats: String(seats),
      source: "checkout_elements",
      locale: buyerLocale,
      currency: chargeCurrency,
      ...(isGuestCheckout ? { guestCheckout: "1" } : {}),
      ...firstTouchMetadata(firstTouch),
      ...opinlyAnonIdMetadata(body.anonId, analyticsConsentAccepted),
      ...(path ? { path } : {}),
      ...(audiencePath ? { audiencePath: audiencePath } : {}),
      ...(checkoutJourneySource ? { journeySource: checkoutJourneySource } : {}),
      ...(acquisitionSource ? { acquisitionSource } : {}),
      ...(intakeId ? { intakeId } : {}),
      ...(resolvedBumpProductIds.length
        ? { orderBumpProductIds: JSON.stringify(resolvedBumpProductIds) }
        : {}),
      ...(resolvedPromo ? { promotionCode: resolvedPromo.code } : {}),
    };

    const wantsCurrencyOverride = chargeCurrency.toUpperCase() !== "AED";
    const targetCurrency = wantsCurrencyOverride
      ? chargeCurrency.toLowerCase()
      : "usd";

    // The approved public contract fixes only the EUR monthly/yearly prices for
    // Membership and VIP. The DB selects the concrete Stripe Price ID; verify
    // that ID's EUR option before creating the billable intent.
    stage = "price_configuration_check";
    await assertCanonicalPublicRecurringPrice(stripe, {
      priceId: stripePriceId,
      tierSlug: tier.slug,
      cadence: billing,
      subscriptionCurrency: targetCurrency,
    });

    // -----------------------------------------------------------------------
    // LIFETIME — one-off PaymentIntent
    // -----------------------------------------------------------------------
    if (isLifetime) {
      stage = "resolve_lifetime_price";
      let tierPrice;
      try {
        tierPrice = await resolvePriceAmount(
          stripe,
          stripePriceId,
          targetCurrency,
        );
      } catch (err) {
        if (wantsCurrencyOverride) {
          console.warn(
            `Currency ${targetCurrency} not supported on ${stripePriceId}; falling back to base.`,
            err,
          );
          tierPrice = await resolvePriceAmount(stripe, stripePriceId, "usd");
        } else {
          throw err;
        }
      }

      let total = tierPrice.amount;
      const resolvedCurrency = tierPrice.currency;

      // Extra seats: one-time seat-extension price per seat, resolved in the
      // same currency as the main charge (currency_options were generated by
      // the same rebuild script, so a miss means misconfig — fail loud).
      if (extraSeats > 0 && seatPriceId) {
        let seatResolved;
        try {
          seatResolved = await resolvePriceAmount(stripe, seatPriceId, resolvedCurrency);
        } catch {
          return NextResponse.json(
            {
              error: `Extra seats aren't available in ${resolvedCurrency.toUpperCase()} right now. Pick 1 seat or contact support.`,
              detail: "seat_currency_missing",
            },
            { status: 400 },
          );
        }
        total += seatResolved.amount * extraSeats;
      }

      for (const bump of resolvedBumps) {
        // PPP-localize to the lifetime charge currency so the bump matches what
        // the checkout UI shows (both use localizedAddonMinor).
        total += localizedAddonMinor(bump.amountMinor, resolvedCurrency);
      }

      // Apply promotion code to lifetime PaymentIntent — Stripe doesn't accept
      // promotion_codes on PaymentIntents directly, so we apply the math
      // ourselves. Percent discounts scale the gross; amount discounts subtract
      // flat cents. We record the original amount + discount in metadata for
      // the webhook so reporting stays accurate.
      const subtotal = total;
      let discountAmount = 0;
      if (resolvedPromo) {
        const promoResult = validateLifetimePromotion(
          resolvedPromo.promotionCode,
          resolvedPromo.coupon,
          customerId,
          subtotal,
          resolvedCurrency,
        );
        if (!promoResult.ok) {
          stage = "promo_validate_lifetime";
          return NextResponse.json(
            { error: promoResult.error, detail: promoResult.detail },
            { status: 400 },
          );
        }
        discountAmount = promoResult.discountAmount;
        total = Math.max(0, subtotal - discountAmount);
        metadata.subtotalCents = String(subtotal);
        metadata.discountCents = String(discountAmount);
      }

      // A raw PaymentIntent cannot represent a zero-dollar purchase or consume
      // a promotion-code redemption atomically. Granting here would therefore
      // let the same code be replayed indefinitely (and concurrently) without
      // any durable Stripe or database record. Fail closed until free lifetime
      // grants have their own transactional redemption ledger.
      if (total === 0) {
        stage = "reject_zero_total_lifetime";
        return NextResponse.json(
          {
            error:
              "This promotion can't be used for a free lifetime checkout. Please contact support.",
            detail: "promo_zero_total_unsupported",
          },
          { status: 400 },
        );
      }

      stage = "create_payment_intent";
      const paymentIntent = await stripe.paymentIntents.create({
        customer: customerId,
        amount: total,
        currency: resolvedCurrency,
        // Stripe handles ONLY card + wallets (Apple Pay / Google Pay surface
        // under "card") + Link. PayPal, Cash App, and BNPL/financing are routed
        // to Whop, so we pin the method list instead of automatic_payment_methods.
        payment_method_types: ["card", "link"],
        setup_future_usage: "off_session",
        metadata,
        description: `${publicTierName} Lifetime`,
      });

      return NextResponse.json({
        clientSecret: paymentIntent.client_secret,
        intentType: "payment" as IntentType,
        paymentIntentId: paymentIntent.id,
        amount: total,
        subtotal,
        discountAmount,
        currency: resolvedCurrency,
        tierName: publicTierName,
        tierSlug: tier.slug,
        tierDescription: tier.description,
        features: parseFeatures(tier.featuresJson),
        displayPrice: formatDisplayPrice(total, billing, resolvedCurrency),
        locale: stripeLocale,
        promo: resolvedPromo
          ? {
              code: resolvedPromo.code,
              percentOff: resolvedPromo.coupon.percent_off,
              amountOff: resolvedPromo.coupon.amount_off,
            }
          : null,
      });
    }

    // -----------------------------------------------------------------------
    // RECURRING — Subscription with default_incomplete
    // -----------------------------------------------------------------------

    // Dedup guard: each createCheckout re-fire (billing / promo / tier change)
    // used to mint a brand-new subscription, piling up `incomplete` subs and
    // stray unpaid invoices on the customer (one buyer had ~20). Cancel any prior
    // incomplete sub for this customer first — cancelling voids its open invoice —
    // so at most one open payment attempt exists at a time. Active/trialing subs
    // are already blocked above; this only touches never-paid attempts.
    stage = "cancel_stale_incomplete";
    try {
      const stale = await stripe.subscriptions.list({
        customer: customerId,
        status: "incomplete",
        limit: 20,
      });
      for (const s of stale.data) {
        await stripe.subscriptions
          .cancel(s.id)
          .catch((e) =>
            console.warn(`[billing/intent] stale incomplete cancel failed ${s.id}:`, e),
          );
      }
    } catch (err) {
      console.warn("[billing/intent] failed to clean stale incomplete subs:", err);
    }

    stage = "create_subscription";

    // Resolve each bump's Stripe product id; subscription add_invoice_items
    // price_data requires `product` (an id). Catalog bumps map via their Stripe
    // price; dynamic-priced bumps (no stripePriceId — e.g. the Script Builds,
    // charged from Product.price like the store) get a deterministic Stripe
    // product created once and reused.
    const bumpCurrency = wantsCurrencyOverride ? targetCurrency : "aed";
    const bumpInvoiceItems: Stripe.SubscriptionCreateParams.AddInvoiceItem[] = [];
    const chargedBumpProductIds: string[] = [];
    for (const bump of resolvedBumps) {
      let stripeProductId: string;
      if (bump.stripePriceId) {
        const bumpPrice = await stripe.prices.retrieve(bump.stripePriceId);
        stripeProductId =
          typeof bumpPrice.product === "string" ? bumpPrice.product : bumpPrice.product.id;
      } else {
        stripeProductId = await getOrCreateBumpStripeProduct(stripe, bump.slug, bump.title);
      }
      bumpInvoiceItems.push({
        price_data: {
          currency: bumpCurrency,
          product: stripeProductId,
          // PPP-localize to the subscription charge currency (same helper the
          // checkout UI uses) so the bump is no longer a flat number across
          // currencies and the shown price equals the charged price.
          unit_amount: localizedAddonMinor(bump.amountMinor, bumpCurrency),
        },
        quantity: 1,
      });
      chargedBumpProductIds.push(bump.productId);
    }
    // Fulfillment follows the CHARGE: the webhook fulfills every id in
    // orderBumpProductIds, so the metadata must list exactly the bumps that
    // attached as invoice items. Previously a bump without a stripePriceId was
    // skipped from the invoice but left in metadata — fulfilled without ever
    // being charged.
    if (chargedBumpProductIds.length > 0) {
      metadata.orderBumpProductIds = JSON.stringify(chargedBumpProductIds);
    } else {
      delete metadata.orderBumpProductIds;
    }


    const subscriptionParams: Stripe.SubscriptionCreateParams = {
      customer: customerId,
      // Seat extensions ride as a second recurring item; both prices carry
      // full currency_options, so the subscription-level currency override
      // (and the pinned-currency retry below) re-resolves them together.
      items: [
        { price: stripePriceId },
        ...(extraSeats > 0 && seatPriceId
          ? [{ price: seatPriceId, quantity: extraSeats }]
          : []),
      ],
      payment_behavior: "default_incomplete",
      payment_settings: {
        save_default_payment_method: "on_subscription",
        // Recurring is card + Link only (Apple/Google Pay ride under "card").
        // BNPL can't do recurring; PayPal/Cash App are Whop-only and Whop never
        // handles subscriptions.
        payment_method_types: ["card", "link"],
      },
      expand: [
        "latest_invoice.payment_intent",
        "latest_invoice.confirmation_secret",
        "pending_setup_intent",
      ],
      metadata,
      ...(tier.trialDays > 0 ? { trial_period_days: tier.trialDays } : {}),
      // Bumps attach as inline price_data in the SUBSCRIPTION's currency.
      // Their catalog prices are single-currency; attaching one to a customer
      // pinned to another currency threw "cannot combine currencies".
      ...(bumpInvoiceItems.length ? { add_invoice_items: bumpInvoiceItems } : {}),
      ...(wantsCurrencyOverride ? { currency: targetCurrency } : {}),
      ...(resolvedPromo
        ? {
            discounts: [{ promotion_code: resolvedPromo.promotionCodeId }],
          }
        : {}),
    };

    let subscription: Stripe.Subscription;
    try {
      subscription = await stripe.subscriptions.create(subscriptionParams);
    } catch (err) {
      const isStripeErr = err instanceof Stripe.errors.StripeError;
      const mentionsCurrency =
        isStripeErr &&
        (err.code === "currency_not_supported" ||
          err.message?.toLowerCase().includes("currency"));

      // "Cannot combine currencies" names the pinned currency in the message;
      // retry once in exactly that currency (covers pins our detection misses:
      // schedules, quotes, discounts on customers with no finalized invoice).
      const pinMatch = isStripeErr
        ? /with currency ([a-z]{3})/i.exec(err.message ?? "")
        : null;
      if (pinMatch) {
        const pinnedCurrency = pinMatch[1].toLowerCase();
        console.warn(
          `Stripe customer pinned to ${pinnedCurrency}; retrying subscription in it.`,
        );
        stage = "create_subscription_pinned_retry";
        const retry = { ...subscriptionParams, currency: pinnedCurrency };
        if (retry.add_invoice_items) {
          retry.add_invoice_items = retry.add_invoice_items.map((item) =>
            item.price_data
              ? { ...item, price_data: { ...item.price_data, currency: pinnedCurrency } }
              : item,
          );
        }
        subscription = await stripe.subscriptions.create(retry);
      } else if (wantsCurrencyOverride && mentionsCurrency) {
        console.warn(
          `Stripe rejected subscription currency=${chargeCurrency}; retrying in USD.`,
          isStripeErr ? { code: err.code, message: err.message } : err,
        );
        stage = "create_subscription_fallback";
        const fallback = { ...subscriptionParams };
        delete fallback.currency;
        subscription = await stripe.subscriptions.create(fallback);
      } else {
        throw err;
      }
    }

    // Resilience write: record the local Subscription row NOW, immediately
    // after Stripe accepts the create. The Elements funnel produces no
    // Checkout Session, so checkout.session.completed never fires for these;
    // without this row the customer.subscription.* webhooks early-return and
    // the buyer gets charged with zero local access. Idempotent upsert keyed
    // on stripeSubscriptionId — the webhook's customer.subscription.created
    // handler upserts the same row, and whichever runs second is a no-op
    // (access is granted exactly once, on transition to active/trialing).
    // At default_incomplete create time status is "incomplete", so no grant
    // happens here; the webhook grants once payment confirms.
    stage = "persist_subscription";
    try {
      await upsertSubscriptionRecord({
        userId,
        tierId: tier.id,
        stripeSubscriptionId: subscription.id,
        stripeSub: subscription,
        interval: billing,
        metadataSeats: seats,
        fallbackCurrency: targetCurrency,
        fallbackTotal: (subscription.latest_invoice as { amount_due?: number } | null)
          ?.amount_due ?? null,
      });
    } catch (err) {
      // Never fail the checkout init over the local mirror — the webhook is
      // the backstop. Log for observability only.
      console.error(
        "[billing/intent] failed to persist local subscription row:",
        err,
      );
    }

    // Extract client_secret: trial -> SetupIntent, otherwise PaymentIntent.
    // Stripe API 2025-04-30.basil+ exposes `invoice.confirmation_secret` (the
    // forward-compatible replacement for `invoice.payment_intent`). We support
    // both shapes so the handler works regardless of the account's API pin.
    type InvoiceWithSecrets = Stripe.Invoice & {
      payment_intent?: Stripe.PaymentIntent | string | null;
      confirmation_secret?: {
        client_secret?: string | null;
        type?: string | null;
      } | null;
    };

    const latestInvoice = subscription.latest_invoice as InvoiceWithSecrets | null;
    const pendingSetup = subscription.pending_setup_intent as
      | Stripe.SetupIntent
      | string
      | null;

    let clientSecret: string | null = null;
    let intentType: IntentType = "payment";

    if (pendingSetup && typeof pendingSetup !== "string") {
      clientSecret = pendingSetup.client_secret;
      intentType = "setup";
    } else if (
      latestInvoice?.confirmation_secret?.client_secret &&
      typeof latestInvoice.confirmation_secret.client_secret === "string"
    ) {
      clientSecret = latestInvoice.confirmation_secret.client_secret;
      intentType = "payment";
    } else if (
      latestInvoice?.payment_intent &&
      typeof latestInvoice.payment_intent !== "string"
    ) {
      clientSecret = latestInvoice.payment_intent.client_secret;
      intentType = "payment";
    }

    if (!clientSecret) {
      console.error("[billing/intent] Missing client_secret on subscription", {
        subscriptionId: subscription.id,
        subscriptionStatus: subscription.status,
        latestInvoiceId: latestInvoice?.id,
        latestInvoiceKeys: latestInvoice ? Object.keys(latestInvoice) : [],
        hasPaymentIntent: Boolean(latestInvoice?.payment_intent),
        paymentIntentType: typeof latestInvoice?.payment_intent,
        hasConfirmationSecret: Boolean(latestInvoice?.confirmation_secret),
        pendingSetupType: typeof pendingSetup,
      });
      throw new Error(
        "Stripe subscription did not return a PaymentIntent or SetupIntent client secret",
      );
    }

    return NextResponse.json({
      clientSecret,
      intentType,
      subscriptionId: subscription.id,
      amount: latestInvoice?.amount_due ?? null,
      subtotal: latestInvoice?.subtotal ?? null,
      discountAmount: latestInvoice
        ? (latestInvoice.subtotal ?? 0) - (latestInvoice.amount_due ?? 0)
        : 0,
      currency: latestInvoice?.currency ?? targetCurrency,
      tierName: publicTierName,
      tierSlug: tier.slug,
      tierDescription: tier.description,
      features: parseFeatures(tier.featuresJson),
      displayPrice: formatDisplayPrice(
        latestInvoice?.amount_due ?? latestInvoice?.subtotal ?? null,
        billing,
        (latestInvoice?.currency ?? targetCurrency).toUpperCase(),
      ),
      locale: stripeLocale,
      promo: resolvedPromo
        ? {
            code: resolvedPromo.code,
            percentOff: resolvedPromo.coupon.percent_off,
            amountOff: resolvedPromo.coupon.amount_off,
          }
        : null,
    });
  } catch (error) {
    console.error(`POST /api/billing/intent error at stage=${stage}:`, error);
    if (error instanceof CanonicalPublicPriceError) {
      return NextResponse.json(
        {
          error: "This plan is temporarily unavailable.",
          detail: "price_configuration_mismatch",
          stage,
        },
        { status: 503 },
      );
    }
    if (error instanceof Stripe.errors.StripeError) {
      return NextResponse.json(
        {
          error: "Failed to initialise checkout",
          detail: error.code ?? "stripe_error",
          stage,
        },
        { status: 502 },
      );
    }
    return NextResponse.json(
      {
        error: "Failed to initialise checkout",
        detail: "server_error",
        stage,
      },
      { status: 500 },
    );
  }
}

function parseFeatures(featuresJson: string): string[] {
  try {
    const parsed = JSON.parse(featuresJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
