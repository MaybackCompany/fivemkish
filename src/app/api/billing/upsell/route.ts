import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  getStripeInstance,
  getAppUrl,
  getCustomerPinnedCurrency,
  finalizePaidPendingTierChange,
  syncSubscriptionStatus,
} from "@/lib/stripe";
import { logActivity } from "@/lib/activity-log";
import { checkAuthRateLimit, authRateLimitKey } from "@/lib/auth-rate-limit";
import {
  assertCanonicalPublicRecurringPrice,
  CanonicalPublicPriceError,
} from "@/lib/canonical-subscription-price";
import { publicProductPresentation } from "@/lib/public-product-catalog";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type UpsellAction =
  | "switch_yearly"
  | "go_lifetime"
  | "upgrade_tier"
  | "add_subscription"
  | "add_product";

interface UpsellRequestBody {
  // "decline" is logging-only: it touches no Stripe object, it just records
  // that the buyer saw the OTO and said no so take-rate is measurable
  // server-side (no dependency on the Meta pixel).
  action: UpsellAction | "decline";
  // Original purchase reference. The legacy Embedded Checkout rail sends a
  // Checkout Session id; the live deferred Elements rail has none, so the
  // upsell page sends the Stripe intent id instead (the SAME id SuccessClient
  // reconciles with). Charge actions still require sessionId (see below).
  sessionId?: string;
  paymentIntent?: string;
  setupIntent?: string;
  targetTierSlug?: string; // for upgrade_tier / add_subscription
}

// ---------------------------------------------------------------------------
// Take-rate telemetry — persisted to ActivityLog (type "plan_change") so the
// OTO accept/decline funnel is queryable in the DB. Fire-and-forget: a logging
// failure must never block (or alter) a purchase. This records the decision
// only — it does NOT decide what (or whether) a customer is charged.
//
// Query take-rate later via:
//   metaJson LIKE '%"event":"upsell_outcome"%'  grouped by the "outcome" field.
// ---------------------------------------------------------------------------

async function logUpsellOutcome(input: {
  userId: string;
  outcome: "accept" | "decline";
  action: UpsellAction | "decline";
  fromTier: string | null;
  toTier: string | null;
  currency: string | null;
  amount: number | null; // minor units (Stripe), as charged on the ORIGINAL purchase
}): Promise<void> {
  await logActivity({
    userId: input.userId,
    type: "plan_change",
    title: `Upsell ${input.outcome}: ${input.fromTier ?? "?"} -> ${input.toTier ?? input.action}`,
    meta: {
      event: "upsell_outcome",
      outcome: input.outcome,
      action: input.action,
      fromTier: input.fromTier,
      toTier: input.toTier,
      currency: input.currency,
      amount: input.amount,
    },
  });
}

// ---------------------------------------------------------------------------
// POST /api/billing/upsell -- handle post-purchase upsell actions
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const authSession = await getSession();
    if (!authSession?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const rate = await checkAuthRateLimit(
      "billing_write",
      authRateLimitKey(request, `user:${authSession.user.id}`),
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many billing attempts. Please wait before trying again." },
        { status: rate.unavailable ? 503 : 429, headers: { "Retry-After": String(rate.retryAfter ?? 60) } },
      );
    }

    const body: UpsellRequestBody = await request.json();
    const { action, sessionId, paymentIntent, setupIntent, targetTierSlug } = body;

    if (!action) {
      return NextResponse.json({ error: "action is required" }, { status: 400 });
    }

    if (action === "go_lifetime") {
      return NextResponse.json(
        {
          error: "Lifetime checkout is no longer available.",
          detail: "public_billing_cadence_retired",
        },
        { status: 410 },
      );
    }

    const stripe = getStripeInstance();

    // DECLINE is pure telemetry — it charges nothing. The live deferred rail has
    // no Checkout Session, so resolve the funnel context from the Stripe intent
    // (the SAME id SuccessClient reconciles with) and record the decline against
    // the authed buyer. This keeps take-rate measurable on the new rail without
    // touching any charge. Billing-safe: no Stripe write, ever.
    if (action === "decline") {
      let fromTier: string | null = null;
      let currency: string | null = null;
      let amount: number | null = null;
      try {
        if (sessionId) {
          const cs = await stripe.checkout.sessions.retrieve(sessionId);
          if (cs.metadata?.userId === authSession.user.id) {
            fromTier = cs.metadata?.tierSlug ?? null;
            currency = cs.currency ?? null;
            amount = cs.amount_total ?? null;
          }
        } else if (paymentIntent) {
          const pi = await stripe.paymentIntents.retrieve(paymentIntent);
          if (!pi.metadata?.userId || pi.metadata.userId === authSession.user.id) {
            fromTier = pi.metadata?.tierSlug ?? null;
            currency = pi.currency ?? null;
            amount = pi.amount ?? null;
          }
        } else if (setupIntent) {
          const si = await stripe.setupIntents.retrieve(setupIntent);
          if (!si.metadata?.userId || si.metadata.userId === authSession.user.id) {
            fromTier = si.metadata?.tierSlug ?? null;
          }
        }
      } catch {
        // Telemetry must never block the buyer — log with whatever we have.
      }
      await logUpsellOutcome({
        userId: authSession.user.id,
        outcome: "decline",
        action,
        fromTier,
        toTier: targetTierSlug ?? null,
        currency,
        amount,
      });
      return NextResponse.json({ success: true, action: "decline" });
    }

    // ── CHARGE actions below ──
    // The live deferred Elements rail produces a payment_intent / setup_intent
    // instead of a Checkout Session, so upgrade_tier (the one live OTO:
    // Builder -> Elite) resolves the buyer's subscription from the intent
    // instead of a session. It reads the live sub from Stripe (race-free — the
    // sub is `active` in Stripe the instant the first invoice PI succeeds, even
    // before our webhook mirrors it) and runs the SAME proration swap the
    // dashboard tier-upgrade uses. Ownership is verified against the intent.
    if (action === "upgrade_tier" && !sessionId && (paymentIntent || setupIntent)) {
      return await handleUpgradeTierFromIntent(
        stripe,
        { paymentIntent, setupIntent },
        authSession.user.id,
        targetTierSlug,
      );
    }

    // Other charge actions (lifetime / yearly / add_*) still resolve everything
    // from a Checkout Session. They have no live surface on the Elements rail,
    // so with only an intent id we fail closed (400) rather than risk a wrong
    // charge — no session-based handler is wired for them yet.
    if (!sessionId) {
      return NextResponse.json(
        { error: "upsell_charge_requires_session", detail: "intent_only_not_yet_supported" },
        { status: 400 },
      );
    }

    // Retrieve the original checkout session
    const checkoutSession = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["subscription", "payment_intent"],
    });

    // Verify ownership
    if (checkoutSession.metadata?.userId !== authSession.user.id) {
      return NextResponse.json(
        { error: "Session does not belong to this user" },
        { status: 403 },
      );
    }

    // ── Take-rate telemetry ──
    // fromTier / currency / amount describe the ORIGINAL completed purchase
    // (the thing the buyer already paid for). toTier is the OTO target.
    const fromTier = checkoutSession.metadata?.tierSlug ?? null;
    const currency = checkoutSession.currency ?? null;
    const amount = checkoutSession.amount_total ?? null;

    // Record the accept up front so take-rate is measurable even if the
    // downstream charge/proration later errors. Does not change charging.
    await logUpsellOutcome({
      userId: authSession.user.id,
      outcome: "accept",
      action,
      fromTier,
      toTier: targetTierSlug ?? null,
      currency,
      amount,
    });

    const customerId =
      typeof checkoutSession.customer === "string"
        ? checkoutSession.customer
        : checkoutSession.customer?.id;

    if (!customerId) {
      return NextResponse.json(
        { error: "No customer found on checkout session" },
        { status: 400 },
      );
    }

    switch (action) {
      case "switch_yearly":
        return await handleSwitchYearly(stripe, checkoutSession, customerId, authSession.user.id);

      case "upgrade_tier":
        return await handleUpgradeTier(stripe, checkoutSession, customerId, authSession.user.id, targetTierSlug);

      case "add_subscription":
        return await handleAddSubscription(stripe, customerId, authSession.user.id, targetTierSlug);

      case "add_product":
        return await handleAddProduct(stripe, customerId, authSession.user.id, targetTierSlug);

      default:
        return NextResponse.json(
          { error: `Unknown action: ${action}` },
          { status: 400 },
        );
    }
  } catch (error) {
    console.error("POST /api/billing/upsell error:", error);
    if (error instanceof CanonicalPublicPriceError) {
      return NextResponse.json(
        { error: "This plan is temporarily unavailable.", detail: "price_configuration_mismatch" },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: "Failed to process upsell" },
      { status: 500 },
    );
  }
}

// ---------------------------------------------------------------------------
// Action handlers
// ---------------------------------------------------------------------------

async function findActiveTierForStripePrice(priceId: string | null) {
  if (!priceId) return null;
  return db.subscriptionTier.findFirst({
    where: {
      isActive: true,
      OR: [
        { stripePriceId: priceId },
        { stripeYearlyPriceId: priceId },
        { stripeQuarterlyPriceId: priceId },
      ],
    },
  });
}

/**
 * Switch an existing monthly/quarterly subscription to yearly billing.
 */
async function handleSwitchYearly(
  stripe: ReturnType<typeof getStripeInstance>,
  checkoutSession: Awaited<ReturnType<typeof stripe.checkout.sessions.retrieve>>,
  _customerId: string,
  userId: string,
) {
  const subscriptionId =
    typeof checkoutSession.subscription === "string"
      ? checkoutSession.subscription
      : checkoutSession.subscription?.id;

  if (!subscriptionId) {
    return NextResponse.json(
      { error: "No subscription found to update" },
      { status: 400 },
    );
  }
  // Resolve the tier from the current live Stripe item, not the old Checkout
  // Session metadata. That metadata can be replayed after a later tier change
  // and must never move an Elite subscriber back to a stale Builder price.
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const item = subscription.items.data[0];
  const tier = await findActiveTierForStripePrice(item?.price?.id ?? null);

  if (!item?.id || !tier) {
    return NextResponse.json(
      { error: "Current subscription tier could not be verified" },
      { status: 400 },
    );
  }
  if (!tier.stripeYearlyPriceId) {
    return NextResponse.json(
      { error: "Yearly pricing not configured for this tier" },
      { status: 400 },
    );
  }
  if (item.price.id === tier.stripeYearlyPriceId) {
    return NextResponse.json(
      { error: "Subscription is already billed yearly" },
      { status: 400 },
    );
  }

  await assertCanonicalPublicRecurringPrice(stripe, {
    priceId: tier.stripeYearlyPriceId,
    tierSlug: tier.slug,
    cadence: "yearly",
    subscriptionCurrency: subscription.currency,
  });

  // Bill the cadence conversion immediately, but leave the monthly item and
  // local interval canonical until Stripe confirms that payment and commits
  // the pending update. This prevents yearly roles/benefits on an unpaid swap.
  const updatedStripeSub = await stripe.subscriptions.update(
    subscriptionId,
    {
      items: [
        {
          id: item.id,
          price: tier.stripeYearlyPriceId,
        },
      ],
      proration_behavior: "always_invoice",
      payment_behavior: "pending_if_incomplete",
      metadata: {
        ...subscription.metadata,
        userId,
        pendingTierId: tier.id,
        pendingTierPriceId: tier.stripeYearlyPriceId,
        pendingTierInterval: "yearly",
        upsellSource: "post_purchase",
      },
    },
    {
      idempotencyKey: `upsell_yearly_${subscriptionId}_${tier.slug}`,
    },
  );

  await syncSubscriptionStatus(subscriptionId);
  const finalized = await finalizePaidPendingTierChange(updatedStripeSub);
  if (!finalized.finalized) {
    return NextResponse.json(
      {
        success: false,
        status: "pending_payment",
        error:
          "Stripe has not confirmed the yearly upgrade charge yet. Your current billing access is unchanged.",
      },
      { status: 402 },
    );
  }

  return NextResponse.json({ success: true, action: "switch_yearly" });
}

/**
 * Upgrade a subscription to a higher tier (same billing period).
 */
async function handleUpgradeTier(
  stripe: ReturnType<typeof getStripeInstance>,
  checkoutSession: Awaited<ReturnType<typeof stripe.checkout.sessions.retrieve>>,
  _customerId: string,
  userId: string,
  targetTierSlug?: string,
) {
  if (!targetTierSlug) {
    return NextResponse.json(
      { error: "targetTierSlug is required for upgrade_tier" },
      { status: 400 },
    );
  }

  const subscriptionId =
    typeof checkoutSession.subscription === "string"
      ? checkoutSession.subscription
      : checkoutSession.subscription?.id;

  if (!subscriptionId) {
    return NextResponse.json(
      { error: "No subscription found to upgrade" },
      { status: 400 },
    );
  }

  const targetTier = await db.subscriptionTier.findUnique({
    where: { slug: targetTierSlug },
  });

  if (!targetTier?.stripePriceId || !targetTier.isActive) {
    return NextResponse.json(
      { error: "Target tier not found or has no pricing" },
      { status: 404 },
    );
  }

  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const item = subscription.items.data[0];

  if (!item?.id) {
    return NextResponse.json(
      { error: "No subscription items found" },
      { status: 400 },
    );
  }
  const currentTier = await findActiveTierForStripePrice(
    item.price?.id ?? null,
  );
  if (!currentTier) {
    return NextResponse.json(
      { error: "Current subscription tier could not be verified" },
      { status: 409 },
    );
  }
  if (targetTier.permissionLevel <= currentTier.permissionLevel) {
    return NextResponse.json(
      { error: "Target tier is not an upgrade" },
      { status: 400 },
    );
  }

  // Preserve the cadence on the live Stripe item. The old Checkout Session can
  // be replayed after a later cadence change, so its metadata is not canonical
  // billing state. Fail closed for an unknown cadence or missing target price.
  const recurring = item.price.recurring;
  const billing =
    recurring?.interval === "year"
      ? "yearly"
      : recurring?.interval === "month" && recurring.interval_count === 3
        ? "quarterly"
        : recurring?.interval === "month" && recurring.interval_count === 1
          ? "monthly"
          : null;
  const targetPriceId =
    billing === "yearly"
      ? targetTier.stripeYearlyPriceId
      : billing === "quarterly"
        ? targetTier.stripeQuarterlyPriceId
        : billing === "monthly"
          ? targetTier.stripePriceId
          : null;
  if (!targetPriceId) {
    return NextResponse.json(
      {
        error: `${targetTier.name} isn't available for your billing cadence. Contact support to upgrade.`,
      },
      { status: 400 },
    );
  }

  await assertCanonicalPublicRecurringPrice(stripe, {
    priceId: targetPriceId,
    tierSlug: targetTier.slug,
    cadence: billing ?? "",
    subscriptionCurrency: subscription.currency,
  });

  const updatedStripeSub = await stripe.subscriptions.update(
    subscriptionId,
    {
      items: [{ id: item.id, price: targetPriceId }],
      proration_behavior: "always_invoice",
      payment_behavior: "pending_if_incomplete",
      metadata: {
        ...subscription.metadata,
        userId,
        // Keep the canonical tier metadata unchanged until Stripe commits the
        // paid price. The shared finalizer verifies this exact live item before
        // changing local access, Discord roles, or any downstream confirmation.
        pendingTierId: targetTier.id,
        pendingTierPriceId: targetPriceId,
        pendingTierInterval: billing,
        upsellSource: "post_purchase_upgrade",
      },
    },
    {
      idempotencyKey: `upsell_upgrade_${subscriptionId}_${targetTier.slug}`,
    },
  );

  await syncSubscriptionStatus(subscriptionId);
  const finalized = await finalizePaidPendingTierChange(updatedStripeSub);
  if (!finalized.finalized) {
    return NextResponse.json(
      {
        success: false,
        status: "pending_payment",
        error:
          "Stripe has not confirmed the upgrade charge yet. Your current access is unchanged.",
      },
      { status: 402 },
    );
  }

  return NextResponse.json({ success: true, action: "upgrade_tier" });
}

/**
 * Upgrade a subscription to a higher tier when the original purchase came
 * through the deferred Elements rail (payment_intent / setup_intent, no
 * Checkout Session). Resolves the buyer's LIVE subscription from Stripe rather
 * than our DB so it can't race the activation webhook, then runs the same
 * immediate-proration swap as the dashboard tier-upgrade. Verified ownership +
 * an upgrade guard make a double-submit idempotent (a second accept finds the
 * sub already on the target tier and 400s, so it never charges twice).
 */
async function handleUpgradeTierFromIntent(
  stripe: ReturnType<typeof getStripeInstance>,
  intents: { paymentIntent?: string; setupIntent?: string },
  userId: string,
  targetTierSlug?: string,
) {
  if (!targetTierSlug) {
    return NextResponse.json(
      { error: "targetTierSlug is required for upgrade_tier" },
      { status: 400 },
    );
  }

  // 1) Resolve the customer and verify the intent belongs to this buyer. The
  //    invoice PI for a deferred sub carries userId in metadata (set by the
  //    intent route); reject a mismatch so a leaked intent id can't upgrade
  //    someone else's plan.
  let customerId: string | null = null;
  let origCurrency: string | null = null;
  let origAmount: number | null = null;
  if (intents.paymentIntent) {
    const pi = await stripe.paymentIntents.retrieve(intents.paymentIntent);
    if (pi.metadata?.userId && pi.metadata.userId !== userId) {
      return NextResponse.json(
        { error: "Intent does not belong to this user" },
        { status: 403 },
      );
    }
    customerId = typeof pi.customer === "string" ? pi.customer : pi.customer?.id ?? null;
    origCurrency = pi.currency ?? null;
    origAmount = pi.amount ?? null;
  } else if (intents.setupIntent) {
    const si = await stripe.setupIntents.retrieve(intents.setupIntent);
    if (si.metadata?.userId && si.metadata.userId !== userId) {
      return NextResponse.json(
        { error: "Intent does not belong to this user" },
        { status: 403 },
      );
    }
    customerId = typeof si.customer === "string" ? si.customer : si.customer?.id ?? null;
  }
  if (!customerId) {
    return NextResponse.json(
      { error: "No customer found on intent" },
      { status: 400 },
    );
  }

  // 1b) Bind the charge to the AUTHED buyer's OWN Stripe customer. The invoice
  //     PI for a deferred subscription may not carry userId in its own metadata
  //     (that lives on the subscription), so the metadata check above is not
  //     sufficient on its own: without this, an authed user could pass another
  //     buyer's intent id and trigger a proration charge on the victim's card.
  //     Requiring intent.customer === this user's stripeCustomerId means we only
  //     ever act on the caller's own subscription.
  const buyer = await db.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });
  if (!buyer?.stripeCustomerId || buyer.stripeCustomerId !== customerId) {
    return NextResponse.json(
      { error: "Intent does not belong to this user" },
      { status: 403 },
    );
  }

  // 2) Target tier — resolved first so candidate subs can be classified against
  //    it. Enterprise is a one-time package, not a SubscriptionTier, so a
  //    non-subscription target simply 404s here (never charged as a sub).
  const targetTier = await db.subscriptionTier.findUnique({
    where: { slug: targetTierSlug },
  });
  if (!targetTier?.stripePriceId || !targetTier.isActive) {
    return NextResponse.json(
      { error: "Target tier not found or has no pricing" },
      { status: 404 },
    );
  }

  // 3) Resolve WHICH subscription to upgrade from Stripe (race-free — the sub is
  //    `active` in Stripe the instant the first invoice succeeds). Never trust a
  //    naive list[0]: a customer can hold other recurring subs (e.g. a Care
  //    Plan) whose price is not a tier, and swapping one of those to Elite would
  //    be a wrong charge. Classify every active/trialing sub by tier and act
  //    ONLY when exactly one is a known tier strictly BELOW the target. Zero or
  //    ambiguous → fail closed WITHOUT charging.
  const candidates = [
    ...(await stripe.subscriptions.list({ customer: customerId, status: "active", limit: 10 })).data,
    ...(await stripe.subscriptions.list({ customer: customerId, status: "trialing", limit: 10 })).data,
  ];
  const classified = await Promise.all(
    candidates.map(async (sub) => {
      const priceId = sub.items.data[0]?.price?.id ?? null;
      const tier = await findActiveTierForStripePrice(priceId);
      return { sub, tier };
    }),
  );
  const upgradeable = classified.filter(
    (c) => c.tier && c.tier.permissionLevel < targetTier.permissionLevel,
  );

  if (upgradeable.length === 0) {
    // Distinguish "already on target or higher" (nothing to sell) from "the base
    // sub hasn't activated yet" so the buyer gets an honest message. Neither
    // charges.
    const alreadyAtOrAbove = classified.some(
      (c) => c.tier && c.tier.permissionLevel >= targetTier.permissionLevel,
    );
    return alreadyAtOrAbove
      ? NextResponse.json({ error: "You're already on this plan or higher." }, { status: 400 })
      : NextResponse.json(
          { error: "Your subscription is still activating. Please try again in a moment." },
          { status: 409 },
        );
  }
  if (upgradeable.length > 1) {
    // Ambiguous — more than one upgradeable tier sub. Refuse to guess which to
    // charge; a human can sort it out. No charge.
    return NextResponse.json(
      { error: "Multiple subscriptions found. Please contact support to upgrade." },
      { status: 409 },
    );
  }

  const stripeSub = upgradeable[0].sub;
  const currentTier = upgradeable[0].tier!;
  const item = stripeSub.items.data[0];
  if (!item?.id) {
    return NextResponse.json(
      { error: "No subscription items found" },
      { status: 400 },
    );
  }

  // 4) Pick the target price in the SAME billing interval as the live sub, so
  //    the buyer keeps their cadence and the swap stays in the sub's currency
  //    (every tier price carries the same currency_options). Fail CLOSED if the
  //    target isn't priced for that cadence — never silently move a quarterly
  //    buyer onto monthly billing (mirrors the dashboard tier-upgrade guard).
  const rec = item.price.recurring;
  const billing =
    rec?.interval === "year"
      ? "yearly"
      : rec?.interval === "month" && rec.interval_count === 3
        ? "quarterly"
        : rec?.interval === "month" && rec.interval_count === 1
          ? "monthly"
          : null;
  const targetPriceId =
    billing === "yearly"
      ? targetTier.stripeYearlyPriceId
      : billing === "quarterly"
        ? targetTier.stripeQuarterlyPriceId
        : billing === "monthly"
          ? targetTier.stripePriceId
          : null;
  if (!targetPriceId) {
    return NextResponse.json(
      { error: `${targetTier.name} isn't available for your billing cadence. Contact support to upgrade.` },
      { status: 400 },
    );
  }

  await assertCanonicalPublicRecurringPrice(stripe, {
    priceId: targetPriceId,
    tierSlug: targetTier.slug,
    cadence: billing ?? "",
    subscriptionCurrency: stripeSub.currency,
  });

  // 5) Take-rate telemetry (accept), logged before the swap so it's measurable
  //    even if the proration later errors. Does not change charging.
  await logUpsellOutcome({
    userId,
    outcome: "accept",
    action: "upgrade_tier",
    fromTier: currentTier.slug,
    toTier: targetTier.slug,
    currency: origCurrency,
    amount: origAmount,
  });

  // 6) Swap the price with immediate proration (mirrors the live dashboard
  //    tier-upgrade — always_invoice bills the delta now, not next cycle). A
  //    STABLE idempotency key (this sub + target, no time bucket) collapses ANY
  //    duplicate submit within Stripe's 24h window into a single charge.
  const updatedStripeSub = await stripe.subscriptions.update(
    stripeSub.id,
    {
      items: [{ id: item.id, price: targetPriceId }],
      proration_behavior: "always_invoice",
      payment_behavior: "pending_if_incomplete",
      metadata: {
        ...stripeSub.metadata,
        userId,
        pendingTierId: targetTier.id,
        pendingTierPriceId: targetPriceId,
        pendingTierInterval: billing,
        upsellSource: "post_purchase_upgrade_intent",
      },
    },
    {
      idempotencyKey: `upsell_upgrade_${stripeSub.id}_${targetTier.slug}`,
    },
  );

  // 7) Access remains on the old tier until Stripe clears pending_update and
  // commits the exact paid price. Webhooks retry the same idempotent finalizer.
  await syncSubscriptionStatus(stripeSub.id);
  const finalized = await finalizePaidPendingTierChange(updatedStripeSub);
  if (!finalized.finalized) {
    return NextResponse.json(
      {
        success: false,
        status: "pending_payment",
        error:
          "Stripe has not confirmed the upgrade charge yet. Your current access is unchanged.",
      },
      { status: 402 },
    );
  }

  return NextResponse.json({ success: true, action: "upgrade_tier" });
}

/**
 * Create a new subscription for a user who only bought a product (not a subscription).
 */
async function handleAddSubscription(
  stripe: ReturnType<typeof getStripeInstance>,
  customerId: string,
  userId: string,
  targetTierSlug?: string,
) {
  if (!targetTierSlug) {
    return NextResponse.json(
      { error: "targetTierSlug is required for add_subscription" },
      { status: 400 },
    );
  }

  const tier = await db.subscriptionTier.findUnique({
    where: { slug: targetTierSlug },
  });

  if (!tier?.stripePriceId) {
    return NextResponse.json(
      { error: "Tier not found or has no pricing configured" },
      { status: 404 },
    );
  }

  // Check for existing active subscription
  const existingSub = await db.subscription.findFirst({
    where: {
      userId,
      status: { in: ["active", "trialing"] },
    },
  });

  if (existingSub) {
    return NextResponse.json(
      { error: "You already have an active subscription" },
      { status: 409 },
    );
  }

  // Get stored payment method
  const paymentMethods = await stripe.paymentMethods.list({
    customer: customerId,
    type: "card",
    limit: 1,
  });

  if (paymentMethods.data.length === 0) {
    // If no payment method, redirect to full checkout
    const appUrl = getAppUrl();
    return NextResponse.json({
      success: false,
      redirect: `${appUrl}/checkout?tier=${tier.slug}&billing=monthly`,
    });
  }

  const subscriptionCurrency = await getCustomerPinnedCurrency(customerId, userId);
  await assertCanonicalPublicRecurringPrice(stripe, {
    priceId: tier.stripePriceId,
    tierSlug: tier.slug,
    cadence: "monthly",
    subscriptionCurrency: subscriptionCurrency ?? "",
  });

  const subscription = await stripe.subscriptions.create({
    customer: customerId,
    items: [{ price: tier.stripePriceId }],
    default_payment_method: paymentMethods.data[0].id,
    metadata: {
      userId,
      tierId: tier.id,
      tierSlug: tier.slug,
      billing: "monthly",
      source: "upsell_add_subscription",
    },
  });

  // Create local subscription record
  await db.subscription.create({
    data: {
      userId,
      tierId: tier.id,
      stripeSubscriptionId: subscription.id,
      status: subscription.status,
      interval: "monthly",
    },
  });

  return NextResponse.json({ success: true, action: "add_subscription" });
}

async function handleAddProduct(
  stripe: ReturnType<typeof getStripeInstance>,
  customerId: string,
  userId: string,
  productSlug?: string,
) {
  if (!productSlug) {
    return NextResponse.json(
      { error: "Product slug is required" },
      { status: 400 },
    );
  }

  const product = await db.product.findUnique({
    where: { slug: productSlug },
  });

  const presentedProduct = product ? publicProductPresentation(product) : null;
  if (!product?.stripePriceId || !presentedProduct) {
    return NextResponse.json(
      { error: "Product not found or has no pricing configured" },
      { status: 404 },
    );
  }

  // Get stored payment method for one-click purchase
  const paymentMethods = await stripe.paymentMethods.list({
    customer: customerId,
    type: "card",
    limit: 1,
  });

  if (paymentMethods.data.length === 0) {
    const appUrl = getAppUrl();
    return NextResponse.json({
      success: false,
      redirect: `${appUrl}/checkout?productId=${product.slug}`,
    });
  }

  const paymentIntent = await stripe.paymentIntents.create(
    {
      amount: product.price,
      currency: "usd",
      customer: customerId,
      payment_method: paymentMethods.data[0].id,
      off_session: true,
      confirm: true,
      metadata: {
        userId,
        productId: product.id,
        productSlug: product.slug,
        // "checkout_elements" so the Stripe webhook fulfills this with the FULL
        // product fulfillment (course access grants + service ticket + delivery
        // email + roles), not the partial permissionLevel-only grant this route
        // used to do.
        source: "checkout_elements",
        upsellSource: "upsell_add_product",
      },
      description: presentedProduct.title,
    },
    {
      idempotencyKey: `upsell_${userId}_add_product_${product.id}_${Math.floor(Date.now() / 60000)}`,
    },
  );

  if (paymentIntent.status !== "succeeded") {
    return NextResponse.json(
      { error: "Payment could not be processed. Your card was not charged." },
      { status: 402 },
    );
  }

  // Fulfillment — purchase row + course access grants + service ticket +
  // delivery email + Discord roles — is owned by the Stripe webhook
  // (payment_intent.succeeded -> fulfillProductPurchaseCore), keyed on this
  // intent and idempotent. This route only charges; it no longer does the
  // partial permissionLevel-only grant (which skipped course + service delivery).
  return NextResponse.json({ success: true, action: "add_product" });
}
