import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { getStripeInstance, getOrCreateCustomer, getCustomerPinnedCurrency, grantLifetimeAccess, upsertSubscriptionRecord } from "@/lib/stripe";
import {
  COOKIE_CURRENCY,
  COOKIE_LOCALE,
  LOCALE_META,
  TIER1_CURRENCIES,
  type Locale,
  type Tier1Currency,
} from "@/i18n/config";
import { normalizePath } from "@/lib/user-path";
import { syncUserRoles } from "@/lib/discord-roles";
import { EmailSender } from "@/lib/email/sender";
import { formatMinorUnits, localizedAddonMinor } from "@/lib/pricing-matrix";
import { selectStripePriceId, selectSeatStripePriceId } from "@/lib/stripe-price-fields";
import { HOUR_PACKAGES } from "@/lib/enterprise-hours";
import { ensureGuestUser, sendGuestSetPassword, backfillUserEmail } from "@/lib/guest-checkout";
import { linkReferralOnSignup } from "@/lib/referral";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import { checkProductPurchasable } from "@/lib/product-fulfillment";
import { opinlyAnonIdMetadata } from "@/lib/opinly-purchase";
import { decodeFirstTouch, firstTouchMetadata, FIRST_TOUCH_COOKIE } from "@/lib/attribution";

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
  /** User's chosen niche path — propagated to upsell for tailored offers. Accepts legacy "entrepreneur" (normalized to "developer"). */
  path?: "server_owner" | "developer" | "entrepreneur";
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

    stage = "parse_body";
    const body: IntentRequestBody = await request.json();
    const tierSlug = body.tierSlug;
    const tierId = body.tierId;
    const billing = resolveBilling(body);

    if (!tierSlug && !tierId) {
      return NextResponse.json(
        { error: "Invalid request: tierSlug or tierId is required" },
        { status: 400 },
      );
    }

    // Guest checkout: no session → resolve a (passwordless) user from the email
    // so the rest of the flow is identical to a logged-in buyer. Refuses an
    // email that already belongs to a real account (they must sign in).
    if (!userId) {
      stage = "guest_resolve";
      const emailRaw = typeof body.email === "string" ? body.email.trim() : "";
      const rl = await checkAuthRateLimit("signup", authRateLimitKey(request, emailRaw));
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
      if (guest.created) {
        // Referral attribution for guest buyers: the qu_ref cookie is on THIS
        // request, but no signup path ever ran for a guest-minted user, so
        // referred guests earned their affiliate nothing (confirmed P0,
        // 2026-07-10). Idempotent + self-guarded inside.
        await linkReferralOnSignup(guest.userId);
        await sendGuestSetPassword(
          emailRaw,
          typeof body.locale === "string" ? body.locale : "en",
          request.nextUrl.origin,
        );
      }
    }

    // Resolve order bumps (accept Product id or slug) BEFORE the flow forks:
    // subscriptions charge them via add_invoice_items, lifetime and enterprise
    // dev-hours fold them into the one-time PaymentIntent amount.
    stage = "order_bump_lookup";
    const orderBumpProductIds = body.orderBumpProductIds ?? [];
    // PPP pricing: the checkout UI shows localizedAddonMinor(price, currency);
    // every charge below uses the SAME helper so shown always equals charged.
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
      } as const;
      const byId = await db.product.findMany({
        where: { id: { in: orderBumpProductIds }, isActive: true },
        select: bumpSelect,
      });
      const foundIds = new Set(byId.map((p) => p.id));
      const missingSlugs = orderBumpProductIds.filter((x) => !foundIds.has(x));
      const bySlug = missingSlugs.length
        ? await db.product.findMany({
            where: { slug: { in: missingSlugs }, isActive: true },
            select: bumpSelect,
          })
        : [];
      for (const p of [...byId, ...bySlug]) {
        // Same gate as cart-checkout: never charge a bump that can't be
        // fulfilled. A dropped bump is excluded from BOTH the charge and the
        // fulfillment metadata (stale ids on legacy links drop silently, as
        // unknown ids always have).
        const blocked = checkProductPurchasable(p);
        if (blocked) {
          console.warn(`[billing/intent] dropped bump '${p.slug}': ${blocked.code} — ${blocked.message}`);
          continue;
        }
        resolvedBumps.push({
          productId: p.id,
          slug: p.slug,
          amountMinor: p.price,
          title: p.title,
          stripePriceId: p.stripePriceId,
        });
      }
    }
    const resolvedBumpProductIds = resolvedBumps.map((b) => b.productId);

    // ── Enterprise one-time dev-hours package — fixed price, not a tier ──
    if (body.hours != null) {
      // Unknown / legacy hours (e.g. an old 16h or 40h link) fall back to the
      // base package so a stale link still resolves instead of 400-ing at Pay.
      const pkg =
        HOUR_PACKAGES.find((h) => h.hours === Number(body.hours)) ?? HOUR_PACKAGES[0];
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
          ...opinlyAnonIdMetadata(body.anonId),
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
    const tier = tierSlug
      ? await db.subscriptionTier.findUnique({ where: { slug: tierSlug } })
      : await db.subscriptionTier.findUnique({ where: { id: tierId! } });

    if (!tier || !tier.isActive) {
      return NextResponse.json(
        { error: "Subscription tier not found or inactive" },
        { status: 404 },
      );
    }

    const stripePriceId = selectStripePriceId(tier, billing);
    if (!stripePriceId) {
      return NextResponse.json(
        {
          error: `No Stripe price configured for ${billing} billing on ${tier.slug}`,
        },
        { status: 400 },
      );
    }

    const isLifetime = billing === "lifetime";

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
    }

    const path =
      body.path && ["server_owner", "developer", "entrepreneur"].includes(body.path)
        ? normalizePath(body.path)
        : null;

    // T1.11: carry the first-touch channel into Stripe so the webhook can write
    // it onto the Purchase row. This is the only point where the browser's
    // cookie and the money meet — after checkout the buyer may never return
    // with that cookie, so a channel not captured here is lost for good.
    const firstTouch = decodeFirstTouch(request.cookies.get(FIRST_TOUCH_COOKIE)?.value);

    const metadata: Record<string, string> = {
      userId,
      tierId: tier.id,
      tierSlug: tier.slug,
      billing,
      seats: String(seats),
      source: "checkout_elements",
      locale: buyerLocale,
      currency: chargeCurrency,
      ...firstTouchMetadata(firstTouch),
      ...opinlyAnonIdMetadata(body.anonId),
      ...(path ? { path } : {}),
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
        const { coupon } = resolvedPromo;
        if (coupon.percent_off) {
          discountAmount = Math.round((subtotal * coupon.percent_off) / 100);
        } else if (coupon.amount_off) {
          discountAmount = Math.min(coupon.amount_off, subtotal);
        }
        total = Math.max(0, subtotal - discountAmount);
        metadata.subtotalCents = String(subtotal);
        metadata.discountCents = String(discountAmount);
      }

      // ---------------------------------------------------------------------
      // FREE GRANT — 100%-off promo on lifetime. Stripe rejects $0
      // PaymentIntents, so we skip Stripe entirely and grant access directly.
      // Frontend detects `free: true` and redirects straight to /success.
      // No Stripe-backed Purchase row — webhook flow only fires on real charges.
      // ---------------------------------------------------------------------
      if (total === 0) {
        stage = "free_grant_lifetime";
        await grantLifetimeAccess(userId, tier.id);
        // The webhook never fires for $0 grants, so welcome email + Discord
        // roles must happen here. Fire-and-forget; the grant already stands.
        void (async () => {
          void syncUserRoles(userId);
          const member = await db.user.findUnique({
            where: { id: userId },
            select: { email: true, displayName: true, emailOptOut: true, selectedPath: true },
          });
          if (!member?.email || member.emailOptOut) return;
          const already = await db.emailLog.findUnique({
            where: { userId_template: { userId, template: "welcome_day0" } },
          });
          if (already) return;
          const result = await EmailSender.send(
            "welcome.sendWelcome_Day0",
            { userId, email: member.email },
            {
              displayName: member.displayName,
              tierName: tier.name,
              path: member.selectedPath ? normalizePath(member.selectedPath) : null,
              trialEndsAt: null,
            },
          );
          if (result.success) {
            await db.emailLog.create({ data: { userId, template: "welcome_day0" } });
          }
        })().catch(() => {});
        const ref = `free_${userId}_${Date.now()}`;
        return NextResponse.json({
          free: true,
          redirectUrl: `/checkout/success?free=1&ref=${ref}&tier=${tier.slug}`,
          clientSecret: null,
          intentType: "free_grant",
          paymentIntentId: null,
          amount: 0,
          subtotal,
          discountAmount,
          currency: resolvedCurrency,
          tierName: tier.name,
          tierSlug: tier.slug,
          tierDescription: tier.description,
          features: parseFeatures(tier.featuresJson),
          displayPrice: formatDisplayPrice(subtotal, billing, resolvedCurrency),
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
        description: `${tier.name} Lifetime`,
      });

      return NextResponse.json({
        clientSecret: paymentIntent.client_secret,
        intentType: "payment" as IntentType,
        paymentIntentId: paymentIntent.id,
        amount: total,
        subtotal,
        discountAmount,
        currency: resolvedCurrency,
        tierName: tier.name,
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
      try {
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
      } catch (err) {
        console.warn(`Skipping bump ${bump.title}: Stripe product resolution failed.`, err);
      }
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
      tierName: tier.name,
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
