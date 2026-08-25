import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { createHash } from "crypto";
import Stripe from "stripe";
import { db } from "@/lib/db";
import { revokeLifetimeAccess } from "@/lib/billing-credit";
import {
  getStripeInstance,
  syncSubscriptionStatus,
  grantSubscriptionAccess,
  revokeSubscriptionAccess,
  grantLifetimeAccess,
  validateLifetimeTierFloor,
  upsertSubscriptionRecord,
  finalizePaidPendingTierChange,
} from "@/lib/stripe";
import { notify } from "@/lib/notify";
import { markReferralConverted } from "@/lib/referral";
import {
  accrueCommissionForPayment,
  markCommissionRefunded,
} from "@/lib/commissions";
import { syncUserRoles, syncUserRolesWithResult, reconcileUserRoles, grantOneToOneForProduct, type SyncRolesResult } from "@/lib/discord-roles";
import { logPurchaseToDiscord } from "@/lib/discord-purchase-webhook";
import { sendEmail } from "@/lib/email";
import { EmailSender } from "@/lib/email/sender";
import { normalizePath } from "@/lib/user-path";
import { localizedAddonMinor } from "@/lib/pricing-matrix";
import { allocateProportional } from "@/lib/cart-pricing";
import { productHasFulfillment } from "@/lib/product-fulfillment";
import { relayStripeEventToDiscord, alertRoleSyncFailure } from "@/lib/discord-ops-webhook";
import { trackOpinlyPurchase, anonIdFromStripeMetadata } from "@/lib/opinly-server";
import { parseFirstTouchMetadata } from "@/lib/attribution";
import { purchaseAcquisitionJson } from "@/lib/purchase-attribution";
import { XRAY_SLUG, slaDueFrom } from "@/lib/xray-slots";
import { recomputeTeammateAccess } from "@/lib/team";
import { notifyOwner } from "@/lib/owner-alert";
import { publicOfferLabelForLegacyPlanLabel } from "@/lib/offer-pages";
import { configuredPriceAmountForCurrency } from "@/lib/canonical-subscription-price";
import { sendGuestSetPasswordAfterPurchase } from "@/lib/guest-checkout";
import { publicProductPresentation } from "@/lib/public-product-catalog";
import { withPostgresAdvisoryTransactionLock } from "@/lib/postgres-advisory-lock";
import { convertLeadByEmail } from "@/lib/lead-nurture";

function publicTierLabel(
  name: string | null | undefined,
  fallback: string,
): string {
  return name ? publicOfferLabelForLegacyPlanLabel(name) : fallback;
}

/**
 * T1.11: first-touch channel for a Purchase row, read back off Stripe metadata.
 *
 * Applied at every purchase.create in this file, not just the subscription one:
 * a product, cart, bump or enterprise sale is exactly as attributable, and
 * covering only some would produce a channel report that silently under-counts
 * whichever products were missed.
 *
 * Returns null rather than a placeholder for direct traffic, so "we don't know"
 * and "they came from nowhere" stay the same, honest value.
 */
function utmJsonFrom(metadata: { utm?: string } | null | undefined): string | null {
  const touch = parseFirstTouchMetadata(metadata?.utm);
  return touch ? JSON.stringify(touch) : null;
}

// Auto-sync Discord roles after access changes. Shared with the Whop webhook
// and upsell routes via @/lib/discord-roles; never throws.
const syncDiscordRolesForUser = syncUserRoles;

// Sync a paid buyer's Discord roles and page ops if the role PUSH genuinely
// failed (Discord 429/5xx, bot missing Manage-Roles, role above the bot).
// Excludes the expected "no Discord linked" case — that buyer is guided to link
// in-product (DiscordRolesPanel), not a silent failure. Returns the result so
// the purchase log keeps recording it.
async function syncRolesAlerting(userId: string, context: string): Promise<SyncRolesResult> {
  const r = await syncUserRolesWithResult(userId);
  if (!r.ok && r.error && r.error !== "no discordId on user") {
    void alertRoleSyncFailure(context, userId, r.error);
  }
  return r;
}

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

async function sendPaidGuestAccountSetup(
  metadata: Stripe.Metadata | null | undefined,
): Promise<void> {
  if (metadata?.guestCheckout !== "1" || !metadata.userId) return;
  await sendGuestSetPasswordAfterPurchase(
    metadata.userId,
    metadata.locale ?? "en",
    SITE_URL,
  );
}

// Enterprise dev-hours grants the highest access floor (Enterprise + Elite
// roles). Shared by the fulfillment path and the refund payment-level recompute
// so a refunded enterprise pack drops the level and a surviving one keeps it.
const ENTERPRISE_HOURS_LEVEL = 5;

// Stable advisory-lock namespace for a Stripe event.
function webhookLockKey(eventId: string): string {
  return "swh_" + createHash("sha1").update(eventId).digest("hex");
}

// Must stay byte-for-byte compatible with the Whop webhook's payment lock.
// A Stripe tier upgrade can credit a Whop lifetime purchase, so both providers
// need one serialization boundary while that source is claimed or reversed.
function whopPaymentLockKey(paymentId: string): string {
  return `whop_${createHash("sha1").update(paymentId).digest("hex")}`;
}

// Must stay byte-for-byte compatible with billing/upsell. A source payment can
// be refunded while its Checkout Session is being converted to lifetime; this
// lock ensures either the refund wins before a claim exists (the route then
// re-verifies and fails) or it sees and revokes the durable claim afterwards.
function lifetimeSourcePaymentLockKey(paymentIntentId: string): string {
  return `lifetime_src_${createHash("sha1").update(paymentIntentId).digest("hex")}`;
}

async function withLifetimeSourcePaymentLock<T>(
  paymentIntentId: string,
  work: () => Promise<T>,
): Promise<T> {
  return withPostgresAdvisoryTransactionLock(
    lifetimeSourcePaymentLockKey(paymentIntentId),
    work,
  );
}

function subscriptionProvisioningLockKey(subscriptionId: string): string {
  return `stripe_sub_${createHash("sha1").update(subscriptionId).digest("hex")}`;
}

async function withSubscriptionProvisioningLock<T>(
  subscriptionId: string,
  work: () => Promise<T>,
): Promise<T> {
  return withPostgresAdvisoryTransactionLock(
    subscriptionProvisioningLockKey(subscriptionId),
    work,
  );
}

async function withWhopUpgradeSourceLock<T>(
  paymentId: string,
  work: () => Promise<T>,
): Promise<T> {
  return withPostgresAdvisoryTransactionLock(
    whopPaymentLockKey(paymentId),
    work,
  );
}

// Disable body parsing — we need the raw body for signature verification
export const dynamic = "force-dynamic";

// POST /api/webhooks/stripe — Stripe webhook handler
export async function POST(request: NextRequest) {
  const stripe = getStripeInstance();

  // CRITICAL: Use request.text() for raw body, NOT request.json()
  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 },
    );
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    console.error("STRIPE_WEBHOOK_SECRET is not set");
    return NextResponse.json(
      { error: "Webhook not configured" },
      { status: 500 },
    );
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`Webhook signature verification failed: ${message}`);
    return NextResponse.json(
      { error: "Invalid webhook signature" },
      { status: 400 },
    );
  }

  // Real-time ops feed: relay every key billing event to the Discord ops
  // webhook (payment created, recurring invoice, subscription, refund). Fire-
  // and-forget — never blocks or fails fulfillment. billingReason/isUpgrade
  // are read straight off the raw event object (both already ride the Stripe
  // payload) so the classifier can tell a renewal from a first charge and an
  // upgrade upsell from a plain purchase, without waiting on the handlers below.
  const relayObject = event.data.object as unknown as Record<string, unknown>;
  const relayMetadata = (relayObject?.metadata as Record<string, string> | undefined) ?? {};
  void relayStripeEventToDiscord(event, {
    billingReason: typeof relayObject?.billing_reason === "string" ? relayObject.billing_reason : undefined,
    isUpgrade: relayMetadata.kind === "tier_upgrade" || relayMetadata.upsellType === "lifetime_switch",
  });

  // Cross-delivery idempotency: serialize concurrent duplicate deliveries of the
  // same event with a PostgreSQL transaction-scoped advisory lock. PostgreSQL
  // releases it automatically when the interactive transaction ends.
  const lockKey = webhookLockKey(event.id);
  try {
    await withPostgresAdvisoryTransactionLock(lockKey, () =>
      dispatchStripeEvent(event),
    );
  } catch (error) {
    console.error(`Error handling Stripe event ${event.type}:`, error);
    // Surface as 5xx so Stripe RETRIES (exponential backoff, ~3 days, then it
    // alerts on the failing endpoint). Grants are idempotent (only-upgrade +
    // keyed upserts + per-row pending/completed dedup), so a retried delivery
    // can't double-grant or corrupt — whereas swallowing to 200 would silently
    // drop a paid grant on a transient DB/Discord blip with no second chance.
    return NextResponse.json({ error: "handler_failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

// Route a verified Stripe event to its handler. Extracted from POST so the
// dispatch can run while the advisory-lock transaction remains open.
async function dispatchStripeEvent(event: Stripe.Event): Promise<void> {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const paymentIntentId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id ?? null;
        const subscriptionId =
          typeof session.subscription === "string"
            ? session.subscription
            : session.subscription?.id ?? null;
        if (session.mode === "payment" && paymentIntentId) {
          await withLifetimeSourcePaymentLock(paymentIntentId, async () => {
            if (!(await stripePaymentStillPaid(paymentIntentId))) return;
            await handleCheckoutCompleted(session);
          });
        } else if (subscriptionId) {
          await withSubscriptionProvisioningLock(subscriptionId, () =>
            handleCheckoutCompleted(session),
          );
        } else {
          await handleCheckoutCompleted(session);
        }
        break;
      }

      case "payment_intent.succeeded": {
        const succeededIntent = event.data.object as Stripe.PaymentIntent;
        await withLifetimeSourcePaymentLock(succeededIntent.id, async () => {
          const canonical = await retrieveCanonicalPaidPaymentIntent(
            succeededIntent.id,
          );
          if (!canonical) {
            await revokeAbusedUpgradeLocked(succeededIntent.id, "reversed before fulfillment");
            await revokeProductGrantsForRefund(
              succeededIntent.id,
              "reversed before fulfillment",
            );
            await revokeSubscriptionForReversedPayment(
              succeededIntent.id,
              "dispute",
            );
            return;
          }
          await handlePaymentIntentSucceeded({
            ...succeededIntent,
            ...canonical,
            metadata: canonical.metadata ?? succeededIntent.metadata,
          });
        });
        // Consented Opinly revenue, reported AFTER fulfillment so a failed grant never
        // books revenue. Every paid path lands here — Elements products, carts,
        // lifetime tiers, enterprise hours, upsells, hosted Checkout Sessions
        // (their PI succeeds too) and subscription invoices — so this one hook
        // covers them all with the PaymentIntent id as the single order key.
        // Fire-and-forget: it can never fail the webhook.
        void reportPurchaseToOpinly(succeededIntent);
        break;
      }

      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        const stripeSubscriptionId = getSubscriptionIdFromInvoice(invoice);
        if (stripeSubscriptionId) {
          await withSubscriptionProvisioningLock(stripeSubscriptionId, () =>
            handleInvoicePaid(invoice),
          );
        } else {
          await handleInvoicePaid(invoice);
        }
        break;
      }

      case "invoice.payment_failed":
        await handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
        break;

      case "charge.refunded": {
        const charge = event.data.object as Stripe.Charge;
        const paymentIntentId =
          typeof charge.payment_intent === "string"
            ? charge.payment_intent
            : charge.payment_intent?.id ?? null;
        if (paymentIntentId) {
          await withLifetimeSourcePaymentLock(paymentIntentId, () =>
            handleChargeRefunded(charge),
          );
        } else {
          await handleChargeRefunded(charge);
        }
        break;
      }

      case "charge.dispute.created": {
        const dispute = event.data.object as Stripe.Dispute;
        const disputePi =
          typeof dispute.payment_intent === "string"
            ? dispute.payment_intent
            : dispute.payment_intent?.id ?? null;
        if (disputePi) {
          await withLifetimeSourcePaymentLock(disputePi, async () => {
            if (await stripePaymentStillPaid(disputePi)) return;
            await revokeAbusedUpgradeLocked(disputePi, "dispute");
            await revokeProductGrantsForRefund(disputePi, "dispute");
            await revokeSubscriptionForReversedPayment(disputePi, "dispute");
          });
        }
        break;
      }

      case "charge.dispute.closed": {
        // Dispute resolved. If WON, the charge stands, so undo the revoke we did
        // on dispute.created (re-grant lifetime / un-revoke course grants).
        const dispute = event.data.object as Stripe.Dispute;
        if (dispute.status === "won") {
          const wonPi =
            typeof dispute.payment_intent === "string"
              ? dispute.payment_intent
              : dispute.payment_intent?.id ?? null;
          if (wonPi) {
            await withLifetimeSourcePaymentLock(wonPi, () =>
              restoreAfterDisputeWon(wonPi),
            );
          }
        }
        break;
      }

      case "customer.subscription.created": {
        const subscription = event.data.object as Stripe.Subscription;
        await withSubscriptionProvisioningLock(subscription.id, () =>
          handleSubscriptionCreated(subscription),
        );
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        await withSubscriptionProvisioningLock(subscription.id, () =>
          handleSubscriptionUpdated(subscription),
        );
        break;
      }

      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;

      case "customer.subscription.trial_will_end":
        await handleTrialWillEnd(event.data.object as Stripe.Subscription);
        break;

      default:
        // Unhandled event type — log and acknowledge
        console.log(`Unhandled Stripe event: ${event.type}`);
    }
}

/**
 * Report a succeeded charge to Opinly as `purchase`.
 *
 * externalEventId is the PaymentIntent id — the SAME key the checkout success
 * page sends from the browser (see src/lib/opinly-purchase.ts), so the two
 * calls dedupe into one event with the server's revenue winning. That is what
 * makes a buyer who closes the tab mid-redirect still countable.
 *
 * The join key is the visitor's anonId, carried through checkout only when the
 * request also had explicit analytics consent. Email is never a fallback for
 * missing consent. Never throws.
 */
async function reportPurchaseToOpinly(
  paymentIntent: Stripe.PaymentIntent,
): Promise<void> {
  try {
    const md = (paymentIntent.metadata ?? {}) as Record<string, string>;
    const anonId = anonIdFromStripeMetadata(md);
    if (!anonId) return;

    let email = paymentIntent.receipt_email ?? null;
    if (!email && md.userId) {
      const buyer = await db.user.findUnique({
        where: { id: md.userId },
        select: { email: true },
      });
      email = buyer?.email ?? null;
    }
    // Subscription invoices mint their own PaymentIntent, which inherits
    // NEITHER the subscription's metadata nor a receipt_email — so first
    // charges and renewals arrive with no join key at all. Resolve the buyer
    // through the Stripe customer instead, or the whole recurring-revenue line
    // would go unattributed.
    if (!email) {
      const customerId =
        typeof paymentIntent.customer === "string"
          ? paymentIntent.customer
          : paymentIntent.customer?.id ?? null;
      if (customerId) {
        const buyer = await db.user.findFirst({
          where: { stripeCustomerId: customerId },
          select: { email: true },
        });
        email = buyer?.email ?? null;
      }
    }

    await trackOpinlyPurchase({
      orderId: paymentIntent.id,
      amountMinor: paymentIntent.amount_received || paymentIntent.amount,
      currency: paymentIntent.currency ?? "usd",
      anonId,
      email,
    });
  } catch (err) {
    console.error("[opinly] purchase reporting failed:", err);
  }
}

// ---------------------------------------------------------------------------
// Event handlers
// ---------------------------------------------------------------------------

/**
 * Money landed for this email — stop the abandoned-cart sequence.
 *
 * The origin-checked /api/abandoned-cart/recover route was built for this and
 * then never called from anywhere: 0 of the 22 carts that completed the full
 * 3-email sequence were ever marked recovered (verified 2026-08-09), so a
 * buyer who paid after email 1 still got emails 2 and 3. The webhook is the
 * authoritative completion signal — it fires even when the success page never
 * loads. Best-effort: a miss here costs at most two redundant emails, never a
 * grant, so it must not fail fulfillment.
 */
async function markAbandonedCartsRecovered(email: string | null | undefined): Promise<void> {
  const normalized = email?.toLowerCase().trim();
  if (!normalized) return;
  try {
    await convertLeadByEmail(normalized);
    await db.abandonedCart.updateMany({
      where: { email: normalized, recoveredAt: null },
      data: { recoveredAt: new Date() },
    });
  } catch (err) {
    console.error("[stripe-webhook] abandoned-cart recovery mark failed:", err);
  }
}

async function handleCheckoutCompleted(
  session: Stripe.Checkout.Session,
): Promise<void> {
  const userId = session.metadata?.userId;
  const billing = session.metadata?.billing;

  await markAbandonedCartsRecovered(session.customer_details?.email);

  // Handle lifetime purchases (one-time payment for tier access)
  if (session.mode === "payment" && billing === "lifetime") {
    await handleLifetimePurchase(session);
    return;
  }

  // Handle one-time product purchases
  if (session.mode === "payment") {
    await handleProductPurchase(session);
    // Process order bumps if any
    await handleOrderBumps(session);
    return;
  }

  // Handle subscription checkout
  if (session.mode !== "subscription" || !session.subscription) {
    return;
  }

  const tierId = session.metadata?.tierId;

  if (!userId || !tierId) {
    console.error("checkout.session.completed: missing userId or tierId in metadata");
    return;
  }

  const stripeSubscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription.id;

  const stripe = getStripeInstance();
  const stripeSub = await stripe.subscriptions.retrieve(stripeSubscriptionId);

  await provisionSubscription({
    userId,
    tierId,
    stripeSub,
    // Hosted Checkout metadata uses `interval`; Elements/funnel uses `billing`.
    interval: session.metadata?.interval ?? session.metadata?.billing ?? null,
    // BUG 2 fix: read the seats the buyer actually paid for. Falls back to the
    // line-item quantity inside the helper when metadata is absent.
    metadataSeats: session.metadata?.seats ?? null,
    fallbackCurrency: session.currency ?? null,
    fallbackTotal: session.amount_total ?? null,
    intakeId: session.metadata?.intakeId ?? null,
    // Order bumps ride on the Checkout Session only.
    session,
  });
}

/**
 * Provision a recurring subscription: idempotently upsert the local row from
 * the Stripe subscription (seats + summed amount derived in @/lib/stripe),
 * then run the one-time fulfillment side effects (Discord roles, intake link,
 * referral conversion, order bumps, welcome notification + email) exactly once
 * — gated on the row transitioning INTO an active/trialing state on this call.
 *
 * Shared by handleCheckoutCompleted (hosted Checkout) and
 * handleSubscriptionCreated (embedded Elements funnel) so both paths grant
 * identical access. Safe to call repeatedly: the upsert is keyed on the unique
 * stripeSubscriptionId, access grants only upgrade, and email/intake side
 * effects dedup via EmailLog / null guards.
 */
async function provisionSubscription(args: {
  userId: string;
  tierId: string;
  stripeSub: Stripe.Subscription;
  interval: string | null;
  metadataSeats: string | number | null;
  fallbackCurrency: string | null;
  fallbackTotal: number | null;
  intakeId: string | null;
  session: Stripe.Checkout.Session | null;
}): Promise<void> {
  const {
    userId,
    tierId,
    stripeSub,
    interval,
    metadataSeats,
    fallbackCurrency,
    fallbackTotal,
    intakeId,
    session,
  } = args;

  // Idempotent upsert + access grant/revoke. amountMinor sums every line item
  // (BUG 3), seats derive from the seat line-item quantity (BUG 2).
  const { activatedNow } = await upsertSubscriptionRecord({
    userId,
    tierId,
    stripeSubscriptionId: stripeSub.id,
    stripeSub,
    interval,
    metadataSeats,
    fallbackCurrency,
    fallbackTotal,
  });

  // A paid Stripe event is the first trustworthy point at which a guest should
  // receive account setup. The helper is EmailLog-deduped, so webhook retries
  // and a created/updated event race stay safe.
  await sendPaidGuestAccountSetup(stripeSub.metadata);

  // One-time fulfillment fires only on the active/trialing transition, so a
  // duplicate webhook (or the billing/intent resilience write racing the
  // webhook) never double-grants or double-emails. An incomplete create
  // (default_incomplete) records the row now and fulfills later when the
  // customer.subscription.updated -> active event arrives.
  if (!activatedNow) return;

  // Auto-assign Discord roles for the now-active subscription and log the result.
  const subscriptionRoleSync = await syncRolesAlerting(userId, "subscription");

  // Fetch buyer info and tier name for the Discord purchase log.
  const [subscriptionBuyer, subscriptionTier] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: { email: true, displayName: true, discordId: true },
    }),
    db.subscriptionTier.findUnique({
      where: { id: tierId },
      select: { name: true, slug: true },
    }),
  ]);

  // Derive amount + billing from the Stripe subscription for the log.
  const subItem = stripeSub.items.data[0];
  const subAmountMinor = subItem?.price.unit_amount ?? fallbackTotal ?? null;
  const subCurrency = subItem?.price.currency?.toUpperCase() ?? fallbackCurrency?.toUpperCase() ?? null;
  const subBilling = interval ?? (subItem?.price.recurring?.interval === "year" ? "yearly" : subItem?.price.recurring?.interval === "month" ? "monthly" : null);

  void logPurchaseToDiscord({
    userId,
    name: subscriptionBuyer?.displayName ?? null,
    email: subscriptionBuyer?.email ?? null,
    discordId: subscriptionBuyer?.discordId ?? null,
    itemLabel: subscriptionTier?.name ?? `Tier ${tierId}`,
    tierSlug: subscriptionTier?.slug ?? null,
    amountMinor: subAmountMinor,
    currency: subCurrency,
    billing: subBilling,
    provider: "stripe",
    roleSync: subscriptionRoleSync,
  });

  // Link intake to user if quiz was taken before signup
  if (intakeId) {
    try {
      await db.intakeResponse.update({
        where: { id: intakeId },
        data: { userId },
      });
      // Also link the roadmap if it exists
      await db.personalizedRoadmap.updateMany({
        where: { intakeId, userId: null },
        data: { userId },
      });
    } catch {
      // Non-critical — intake linking is best-effort
    }
  }

  // Mark referral converted (first subscription = conversion moment)
  await markReferralConverted(userId);

  // Process order bumps.
  // - Checkout Session path: bumps live on session.metadata.
  // - Elements funnel (no Checkout Session): bumps live on the SUBSCRIPTION
  //   metadata and are charged via add_invoice_items on the first invoice. They
  //   were being CHARGED but NEVER FULFILLED. Fulfill them here with the full
  //   product fulfillment (purchase row + access grants + service ticket +
  //   delivery email), idempotent on the subscription id.
  if (session) {
    await handleOrderBumps(session);
  } else {
    const rawBumps = stripeSub.metadata?.orderBumpProductIds;
    if (rawBumps) {
      let bumpIds: string[] = [];
      try {
        bumpIds = JSON.parse(rawBumps);
      } catch {
        bumpIds = rawBumps.split(",").filter(Boolean);
      }
      for (const productId of bumpIds) {
        // Record the PPP-localized amount the invoice actually charged (the
        // intent route billed localizedAddonMinor via add_invoice_items), not
        // the USD list price mislabeled with the sub currency.
        const bumpProduct = await db.product.findUnique({
          where: { id: productId },
          select: { price: true },
        });
        await fulfillProductPurchaseCore({
          userId,
          productId,
          paymentIntentId: stripeSub.id,
          sessionId: null,
          amountCharged: bumpProduct
            ? localizedAddonMinor(bumpProduct.price, subCurrency ?? "USD")
            : null,
          currency: subCurrency ?? "USD",
          email: subscriptionBuyer?.email ?? null,
          utmJson: utmJsonFrom(stripeSub.metadata),
          acquisitionJson: purchaseAcquisitionJson(stripeSub.metadata),
        });
      }
    }
  }

  // Create welcome notification (in-app only — email is MEDVi-voice, path-aware,
  // sent via EmailSender "welcome.sendWelcome_Day0" below with EmailLog dedup).
  // subscriptionTier was already fetched above for the purchase log.
  const tier = subscriptionTier;

  await notify(userId, {
    type: "admin",
    title: "Welcome to your subscription!",
    body: `You're now subscribed to the ${publicTierLabel(tier?.name, "subscription")} plan. Enjoy your access!`,
    actionUrl: "/dashboard",
  });

  // Day 0 welcome email — path-aware, MEDVi voice. Dedup via EmailLog.
  const newMember = await db.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      displayName: true,
      emailOptOut: true,
      selectedPath: true,
    },
  });
  if (newMember?.email && !newMember.emailOptOut) {
    const already = await db.emailLog.findUnique({
      where: { userId_template: { userId, template: "welcome_day0" } },
    });
    if (!already) {
      await EmailSender.send(
        "welcome.sendWelcome_Day0",
        { userId, email: newMember.email },
        {
          displayName: newMember.displayName,
          tierName: publicTierLabel(tier?.name, "Membership"),
          path: newMember.selectedPath
            ? normalizePath(newMember.selectedPath)
            : null,
          trialEndsAt: stripeSub.trial_end
            ? new Date(stripeSub.trial_end * 1000)
            : null,
        },
      );
    }
  }
}

/**
 * customer.subscription.created — the canonical entry point for the embedded
 * Elements funnel (billing/intent), which never produces a Checkout Session.
 * Provisions the local row + access via the shared helper. Idempotent: when
 * billing/intent already wrote the row this upserts it without double-granting.
 */
async function handleSubscriptionCreated(
  subscription: Stripe.Subscription,
): Promise<void> {
  const liveSubscription = await getStripeInstance().subscriptions.retrieve(
    subscription.id,
  );
  if (!stripeSubscriptionCanGrant(liveSubscription)) {
    console.warn(
      `[billing] ignored stale subscription.created ${subscription.id}: canonical status=${liveSubscription.status}`,
    );
    return;
  }
  const md = liveSubscription.metadata ?? {};
  const userId = md.userId;
  const tierId = md.tierId;

  if (!userId || !tierId) {
    // Subscriptions created outside our checkout (e.g. Stripe dashboard) carry
    // no userId/tierId — nothing to provision locally.
    console.error(
      `customer.subscription.created: missing userId or tierId in metadata (sub ${subscription.id})`,
    );
    return;
  }

  await provisionSubscription({
    userId,
    tierId,
    stripeSub: liveSubscription,
    interval: md.interval ?? md.billing ?? null,
    metadataSeats: md.seats ?? null,
    fallbackCurrency: null,
    fallbackTotal: null,
    intakeId: md.intakeId ?? null,
    // No Checkout Session here — Elements order bumps fulfill via PaymentIntent.
    session: null,
  });
}

/**
 * Handle lifetime tier purchases (one-time payment granting permanent access).
 */
async function handleLifetimePurchase(
  session: Stripe.Checkout.Session,
): Promise<void> {
  const userId = session.metadata?.userId;
  const tierId = session.metadata?.tierId;

  if (!userId || !tierId) {
    console.error("lifetime purchase: missing userId or tierId in metadata");
    return;
  }

  const fromPurchaseId = session.metadata?.fromPurchaseId;
  if (session.metadata?.kind === "tier_upgrade" && !fromPurchaseId) {
    console.error("tier_upgrade: missing fromPurchaseId");
    return;
  }
  if (session.metadata?.kind === "tier_upgrade" && fromPurchaseId) {
    // The source can be a Whop lifetime payment. Read only enough to select the
    // shared provider lock here; ownership, status and grant type are verified
    // again inside that lock before any entitlement is granted.
    const source = await db.purchase.findUnique({
      where: { id: fromPurchaseId },
      select: { stripeSessionId: true },
    });
    const whopPaymentId = source?.stripeSessionId?.startsWith("whop_")
      ? source.stripeSessionId.slice("whop_".length)
      : null;
    if (whopPaymentId) {
      await withWhopUpgradeSourceLock(whopPaymentId, () =>
        fulfillLifetimePurchase(session, userId, tierId),
      );
      return;
    }
  }

  await fulfillLifetimePurchase(session, userId, tierId);
}

async function fulfillLifetimePurchase(
  session: Stripe.Checkout.Session,
  userId: string,
  tierId: string,
): Promise<void> {
  // Idempotency check. A non-"pending" row means fulfillment already ran — skip.
  // A "pending" row is a crash between create and the grants below: RESUME the
  // (idempotent) side effects and flip it to "completed" at the end, so a paid
  // customer is never permanently stranded.
  const existingPurchase = await db.purchase.findFirst({
    where: { stripeSessionId: session.id },
  });
  if (existingPurchase && existingPurchase.status !== "pending") return;

  const floor = await validateLifetimeTierFloor(userId, tierId);
  if (!floor.allowed) {
    throw new Error(
      `paid lifetime tier ${tierId} is below current entitlement for ${userId}`,
    );
  }

  // Record the purchase as "pending" — flipped to "completed" only after every
  // grant/role/notify side effect below succeeds (pending rows are not counted
  // as owned anywhere, which all query on status "completed").
  const presentedCurrency = (session.currency ?? "usd").toUpperCase();
  const amountCharged = session.amount_total ?? 0;
  const createdThisAttempt = !existingPurchase;
  const purchase =
    existingPurchase ??
    (await db.purchase.create({
      data: {
        utmJson: utmJsonFrom(session.metadata),
        acquisitionJson: purchaseAcquisitionJson(session.metadata),
        userId,
        tierId,
        stripePaymentIntentId:
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id ?? null,
        stripeSessionId: session.id,
        amount: amountCharged,
        currency: presentedCurrency,
        amountCharged,
        status: "pending",
        upgradeFromPurchaseId: session.metadata?.fromPurchaseId ?? null,
        grantedAccessJson: JSON.stringify([{ type: "lifetime", tierId }]),
        email: session.customer_details?.email ?? null,
      },
    }));

  // Upgrade-credit lineage: claim the original purchase only if it is still a
  // completed lifetime purchase belonging to this buyer. A Whop reversal can
  // happen after checkout creation but before this webhook; the conditional
  // transition makes that reversal win instead of resurrecting its credit.
  if (session.metadata?.kind === "tier_upgrade") {
    const sourcePurchaseId = session.metadata.fromPurchaseId as string;
    const claimed = await db.purchase.updateMany({
      where: {
        id: sourcePurchaseId,
        userId,
        status: "completed",
        grantedAccessJson: { contains: '"lifetime"' },
      },
      data: { status: "superseded" },
    });

    if (claimed.count === 0) {
      const currentSource = await db.purchase.findUnique({
        where: { id: sourcePurchaseId },
        select: { status: true, userId: true },
      });
      // A pending row from a delivery that crashed after claiming its source is
      // safe to resume. A newly-created competing/replayed checkout is not.
      const resumingOwnClaim =
        !createdThisAttempt &&
        existingPurchase?.status === "pending" &&
        existingPurchase.userId === userId &&
        existingPurchase.tierId === tierId &&
        existingPurchase.upgradeFromPurchaseId === sourcePurchaseId &&
        currentSource?.status === "superseded" &&
        currentSource.userId === userId;

      if (!resumingOwnClaim) {
        // Keep the paid delta row durable for support/refund reconciliation but
        // make it ineligible for access or a later pending-resume grant.
        await db.purchase.updateMany({
          where: { id: purchase.id, status: "pending" },
          data: { status: "refunded" },
        });
        console.warn(
          `[tier-upgrade] blocked ${purchase.id}: credited purchase ${sourcePurchaseId} is ${currentSource?.status ?? "missing"}`,
        );
        return;
      }
    }
  }

  // The completed Purchase must become canonical before subscriptions are
  // canceled and access is recomputed. Pending rows are deliberately excluded
  // from the resolver and must never freeze the old recurring tier as lifetime.
  if (
    !(await finalizePendingPurchase({
      purchaseId: purchase.id,
      userId,
      productId: null,
      grantedAccessJson: purchase.grantedAccessJson,
      context: "lifetime checkout session",
      stripePaymentIntentId:
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id ?? null,
      chargeId:
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id ?? session.id,
    }))
  ) {
    return;
  }
  await grantLifetimeAccess(userId, tierId);

  // Discord roles follow the new access level (lifetime members have no
  // active subscription row, activeTierFor falls back to isLifetime).
  const lifetimeSesRoleSync = await syncRolesAlerting(userId, "lifetime-checkout");

  // Fetch buyer info for the Discord purchase log.
  const lifetimeSesUser = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, displayName: true, discordId: true },
  });

  // Affiliate accrual: a lifetime purchase is a commissionable payment too.
  // Idempotent on the payment intent (falls back to the session id).
  const lifetimePaymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id ?? null;
  await accrueCommissionForPayment({
    userId,
    grossMinor: amountCharged,
    currency: presentedCurrency,
    chargeId: lifetimePaymentIntentId ?? session.id,
    stripePaymentIntentId: lifetimePaymentIntentId,
  });

  const tier = await db.subscriptionTier.findUnique({
    where: { id: tierId },
    select: { name: true },
  });

  void logPurchaseToDiscord({
    userId,
    name: lifetimeSesUser?.displayName ?? null,
    email: lifetimeSesUser?.email ?? null,
    discordId: lifetimeSesUser?.discordId ?? null,
    itemLabel: `${publicTierLabel(tier?.name, tierId)} Lifetime`,
    tierSlug: null,
    amountMinor: amountCharged,
    currency: presentedCurrency,
    billing: "lifetime",
    provider: "stripe",
    roleSync: lifetimeSesRoleSync,
  });

  await notify(userId, {
    type: "admin",
    title: "Welcome to lifetime access!",
    body: `You now have lifetime ${publicTierLabel(tier?.name, "membership")} access. No more billing, you're in forever.`,
    actionUrl: "/dashboard",
  });

  // Tier-upgrade confirmation. The welcome_day0 dedup below means upgraders
  // (who got it at first purchase) would otherwise hear nothing.
  if (session.metadata?.kind === "tier_upgrade") {
    const buyer = await db.user.findUnique({
      where: { id: userId },
      select: { email: true, emailOptOut: true },
    });
    if (buyer?.email && !buyer.emailOptOut) {
      const template = `tier_upgrade_${session.metadata?.fromPurchaseId ?? session.id}`;
      const logged = await db.emailLog.findUnique({
        where: { userId_template: { userId, template } },
      });
      if (!logged) {
        const sent = await sendEmail(
          buyer.email,
          `Your ${publicTierLabel(tier?.name, "plan")} lifetime upgrade is active`,
          `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#101317">
            <h2 style="font-size:20px;margin:0 0 12px">Upgrade complete: ${publicTierLabel(tier?.name, "your new tier")} lifetime is live</h2>
            <p style="font-size:14px;line-height:1.6;color:#5b6470;margin:0 0 12px">
              Your earlier lifetime payment was credited against the upgrade, and your
              account now has ${publicTierLabel(tier?.name, "the upgraded")} access forever. Everything
              unlocks immediately, no action needed.</p>
            <a href="${SITE_URL}/dashboard" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px">Open your dashboard</a>
          </div>`,
        ).catch((err) => {
          console.error("[tier-upgrade] confirmation email failed:", err);
          return { success: false as const };
        });
        if (sent && "success" in sent && sent.success) {
          await db.emailLog.create({ data: { userId, template } }).catch(() => {});
        }
      }
    }
  }

  // Day 0 welcome email — same MEDVi-voice template as subscription members.
  const newMember = await db.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      displayName: true,
      emailOptOut: true,
      selectedPath: true,
    },
  });
  if (newMember?.email && !newMember.emailOptOut) {
    const already = await db.emailLog.findUnique({
      where: { userId_template: { userId, template: "welcome_day0" } },
    });
    if (!already) {
      await EmailSender.send(
        "welcome.sendWelcome_Day0",
        { userId, email: newMember.email },
        {
          displayName: newMember.displayName,
          tierName: `${publicTierLabel(tier?.name, "Membership")} Lifetime`,
          path: newMember.selectedPath
            ? normalizePath(newMember.selectedPath)
            : null,
          trialEndsAt: null,
        },
      );
    }
  }

}

/**
 * Process order bump products from checkout session metadata.
 */
async function handleOrderBumps(
  session: Stripe.Checkout.Session,
): Promise<void> {
  const userId = session.metadata?.userId;
  const orderBumpProductIds = session.metadata?.orderBumpProductIds;

  if (!userId || !orderBumpProductIds) return;

  let productIds: string[] = [];
  try {
    productIds = JSON.parse(orderBumpProductIds);
  } catch {
    // Fallback for legacy comma-separated format
    productIds = orderBumpProductIds.split(",").filter(Boolean);
  }

  for (const productId of productIds) {
    // Idempotency. A non-"pending" row means this bump already fulfilled (or was
    // refunded) — skip. A "pending" row is a crash between create and the grants
    // below: RESUME the (idempotent) side effects and flip it to "completed" at
    // the end so a paid bump is never stranded, re-reading status here so a
    // refund that flipped it aborts instead of granting post-refund.
    const existing = await db.purchase.findFirst({
      where: {
        userId,
        productId,
        stripeSessionId: session.id,
      },
    });
    if (existing && existing.status !== "pending") continue;

    const product = await db.product.findUnique({ where: { id: productId } });
    if (!product) continue;

    // Order bumps ship on the same Checkout Session as the main purchase, so the
    // presentment currency always matches session.currency. Record the PPP-
    // localized amount the bump actually charged (mirrors fulfillIntentOrderBumps)
    // — not the USD list price mislabeled with the session currency. Recorded
    // "pending" — flipped to "completed" only after every grant below is in place.
    const bumpCurrency = (session.currency ?? "usd").toUpperCase();
    const bumpAmount = localizedAddonMinor(product.price, bumpCurrency);
    const purchase =
      existing ??
      (await db.purchase.create({
        data: {
          utmJson: utmJsonFrom(session.metadata),
          acquisitionJson: purchaseAcquisitionJson(session.metadata),
          userId,
          productId,
          stripeSessionId: session.id,
          amount: bumpAmount,
          currency: bumpCurrency,
          amountCharged: bumpAmount,
          status: "pending",
          grantedAccessJson: product.accessGrantsJson,
        },
      }));

    // Process access grants for the bump product
    const grants = JSON.parse(product.accessGrantsJson) as Array<{
      type: string;
      id?: string;
      value?: number;
    }>;

    for (const grant of grants) {
      if (grant.type === "course" && grant.id) {
        // Guard so a "pending" resume can't create a duplicate grant row
        // (mirrors fulfillProductPurchaseCore).
        const existingGrant = await db.accessGrant.findFirst({
          where: { userId, courseId: grant.id, productId, grantedBy: "purchase" },
          select: { id: true },
        });
        if (!existingGrant) {
          await db.accessGrant.create({
            data: {
              userId,
              courseId: grant.id,
              productId,
              grantedBy: "purchase",
            },
          });
        }
      } else if (grant.type === "permissionLevel" && grant.value) {
        // Was previously dropped: a bump product that grants a tier level took
        // the money but never wrote the level. Mirror fulfillProductPurchaseCore.
        const u = await db.user.findUnique({ where: { id: userId }, select: { permissionLevel: true } });
        if (u && grant.value > u.permissionLevel) {
          await db.user.update({ where: { id: userId }, data: { permissionLevel: grant.value } });
        }
      }
    }

    // 1:1 coaching bump products grant the matching class role too (no-op otherwise).
    await grantOneToOneForProduct(userId, product.slug);

    // Grants in place. A concurrent refund still wins this transition.
    await finalizePendingPurchase({
      purchaseId: purchase.id,
      userId,
      productId,
      grantedAccessJson: purchase.grantedAccessJson,
      context: "checkout order bump",
      chargeId: session.id,
    });
  }

  // Push whatever the bumps granted to Discord (member/class roles). The main
  // purchase already synced; this also covers bump-only role grants. No-throw.
  await syncUserRolesWithResult(userId).catch(() => undefined);
}

/**
 * Handle payment_intent.succeeded for one-click upsells.
 */
async function handlePaymentIntentSucceeded(
  paymentIntent: Stripe.PaymentIntent,
): Promise<void> {
  const md = paymentIntent.metadata ?? {};

  await markAbandonedCartsRecovered(paymentIntent.receipt_email);

  // ── One-click upsells (post-purchase page) ──
  if (md.upsellType) {
    const userId = md.userId;
    const tierId = md.tierId;
    if (!userId) return;

    if (md.upsellType === "lifetime_switch" && tierId) {
      await grantLifetimeAccess(userId, tierId);

      // Record a Purchase row so a refund/dispute can revoke this entitlement
      // (revokeAbusedUpgrade keys off Purchase). Idempotent on the intent+tier.
      const lsExisting = await db.purchase.findFirst({
        where: { stripePaymentIntentId: paymentIntent.id, tierId },
      });
      if (!lsExisting) {
        const lsAmount = paymentIntent.amount_received || paymentIntent.amount;
        await db.purchase.create({
          data: {
            utmJson: utmJsonFrom(paymentIntent.metadata),
            acquisitionJson: purchaseAcquisitionJson(paymentIntent.metadata),
            userId,
            tierId,
            stripePaymentIntentId: paymentIntent.id,
            stripeSessionId: null,
            amount: lsAmount,
            currency: (paymentIntent.currency ?? "usd").toUpperCase(),
            amountCharged: lsAmount,
            status: "completed",
            grantedAccessJson: JSON.stringify([{ type: "lifetime", tierId }]),
            email: paymentIntent.receipt_email ?? null,
          },
        });
      }

      const upsellRoleSync = await syncRolesAlerting(userId, "upsell");

      const tier = await db.subscriptionTier.findUnique({
        where: { id: tierId },
        select: { name: true },
      });

      const upsellBuyer = await db.user.findUnique({
        where: { id: userId },
        select: { email: true, displayName: true, discordId: true },
      });

      void logPurchaseToDiscord({
        userId,
        name: upsellBuyer?.displayName ?? null,
        email: upsellBuyer?.email ?? null,
        discordId: upsellBuyer?.discordId ?? null,
        itemLabel: `${publicTierLabel(tier?.name, tierId)} Lifetime (upsell)`,
        tierSlug: null,
        amountMinor: paymentIntent.amount_received || paymentIntent.amount,
        currency: (paymentIntent.currency ?? "usd").toUpperCase(),
        billing: "lifetime",
        provider: "stripe",
        roleSync: upsellRoleSync,
      });

      await notify(userId, {
        type: "admin",
        title: "Upgraded to lifetime!",
        body: `You now have lifetime ${publicTierLabel(tier?.name, "membership")} access. Your subscription has been canceled.`,
        actionUrl: "/dashboard",
      });

      const buyer = await db.user.findUnique({
        where: { id: userId },
        select: { email: true, emailOptOut: true },
      });
      if (buyer?.email && !buyer.emailOptOut) {
        const template = `lifetime_switch_${paymentIntent.id}`;
        const logged = await db.emailLog.findUnique({
          where: { userId_template: { userId, template } },
        });
        if (!logged) {
          const result = await sendEmail(
            buyer.email,
            `Lifetime ${publicTierLabel(tier?.name, "membership")} access is active`,
            `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#101317">
              <h2 style="font-size:20px;margin:0 0 12px">You're in forever</h2>
              <p style="font-size:14px;line-height:1.6;color:#5b6470;margin:0 0 12px">
                Your one-click lifetime switch went through. Your subscription is
                canceled and your ${publicTierLabel(tier?.name, "membership")} access never expires.</p>
              <a href="${SITE_URL}/dashboard" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px">Open your dashboard</a>
            </div>`,
          );
          if (result.success) {
            await db.emailLog.create({ data: { userId, template } });
          }
        }
      }
    }
    return;
  }

  // ── Embedded Elements one-off purchases ──
  // The on-page checkout (Payment Element) creates raw PaymentIntents, never
  // Checkout Sessions, so checkout.session.completed NEVER fires for these.
  // Until this branch existed, lifetime tiers, products, and enterprise hours
  // bought through the main checkout charged the card and fulfilled nothing.
  if (md.kind === "enterprise_hours" && md.userId) {
    await fulfillEnterpriseHoursIntent(paymentIntent);
    await sendPaidGuestAccountSetup(md);
    return;
  }
  if (md.source === "checkout_elements" && md.billing === "lifetime" && md.userId && md.tierId) {
    await fulfillLifetimeFromIntent(paymentIntent);
    await sendPaidGuestAccountSetup(md);
    return;
  }
  if (md.source === "checkout_elements" && md.kind === "cart" && md.userId) {
    await fulfillCartFromIntent(paymentIntent);
    await sendPaidGuestAccountSetup(md);
    return;
  }
  if (md.source === "checkout_elements" && md.userId && md.productId) {
    const fulfilled = await fulfillProductPurchaseCore({
      userId: md.userId,
      productId: md.productId,
      paymentIntentId: paymentIntent.id,
      sessionId: null,
      amountCharged: paymentIntent.amount_received || paymentIntent.amount,
      currency: (paymentIntent.currency ?? "usd").toUpperCase(),
      email: paymentIntent.receipt_email ?? null,
      utmJson: utmJsonFrom(paymentIntent.metadata),
      acquisitionJson: purchaseAcquisitionJson(paymentIntent.metadata),
    });
    if (fulfilled) await sendPaidGuestAccountSetup(md);
    return;
  }
}

/**
 * Fulfill a multi-item one-time cart (POST /api/billing/cart-checkout) bought
 * through the embedded Elements checkout. Loops the per-product grant for each
 * distinct product, then accrues affiliate commission once on the paid total.
 *
 * ponytail: grants once per product regardless of qty — digital access isn't
 * multiplied, and a qty>1 service grants the same entitlement. Each Purchase row
 * records its REAL discounted share of the charge (the actual paid total split
 * across lines by each line's pre-discount localized value), in the charge
 * currency. fulfillProductPurchaseCore dedups on (productId, stripePaymentIntentId)
 * so webhook retries are safe; commission accrues once on the paid total.
 */
async function fulfillCartFromIntent(
  paymentIntent: Stripe.PaymentIntent,
): Promise<void> {
  const md = paymentIntent.metadata ?? {};
  const userId = md.userId;
  if (!userId) return;

  // Metadata is a compact "id:qty,id:qty" string (cart-checkout). Parse distinct
  // {id, qty}; fulfillProductPurchaseCore handles a missing product itself.
  const items: { id: string; qty: number }[] = [];
  const seen = new Set<string>();
  for (const seg of (md.cartItems ?? "").split(",")) {
    const i = seg.indexOf(":");
    const id = (i === -1 ? seg : seg.slice(0, i)).trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const qty = i === -1 ? 1 : Math.max(1, Math.floor(Number(seg.slice(i + 1)) || 1));
    items.push({ id, qty });
  }
  if (items.length === 0) return;

  const presentedCurrency = (paymentIntent.currency ?? "usd").toUpperCase();
  const charged = paymentIntent.amount_received || paymentIntent.amount;

  // Split the actual paid total across lines by each line's pre-discount
  // localized value, so every Purchase row records a charge-currency share that
  // sums to what Stripe took (not the inflated USD list price).
  const prods = await db.product.findMany({
    where: { id: { in: items.map((it) => it.id) } },
    select: { id: true, price: true },
  });
  const priceById = new Map(prods.map((p) => [p.id, p.price]));
  const weights = items.map(
    (it) => localizedAddonMinor(priceById.get(it.id) ?? 0, presentedCurrency) * it.qty,
  );
  const shares = allocateProportional(charged, weights);

  let compensatedAfterRefund = false;
  for (let k = 0; k < items.length; k++) {
    const fulfilled = await fulfillProductPurchaseCore({
      userId,
      productId: items[k].id,
      paymentIntentId: paymentIntent.id,
      sessionId: null,
      amountCharged: shares[k],
      currency: presentedCurrency,
      email: paymentIntent.receipt_email ?? null,
      utmJson: utmJsonFrom(paymentIntent.metadata),
      acquisitionJson: purchaseAcquisitionJson(paymentIntent.metadata),
    });
    if (!fulfilled) compensatedAfterRefund = true;
  }

  await accrueCommissionForPayment({
    userId,
    grossMinor: charged,
    currency: presentedCurrency,
    chargeId: paymentIntent.id,
    stripePaymentIntentId: paymentIntent.id,
  });
  // A refund can win before the cart commission row exists: each product then
  // compensates its grants, but its first commission clawback finds no row.
  // Re-run the idempotent clawback after accrual so that interleaving cannot
  // leave affiliate credit active for a fully refunded payment.
  if (compensatedAfterRefund) {
    await markCommissionRefunded({
      chargeId: paymentIntent.id,
      stripePaymentIntentId: paymentIntent.id,
    });
  }
}

/**
 * Fulfill the order bumps riding a one-off PaymentIntent (lifetime tiers,
 * enterprise dev-hours). The intent route folded each bump's PPP-localized
 * amount into the charged total and listed the ids in metadata
 * `orderBumpProductIds` (JSON array, legacy comma list tolerated), so every id
 * here WAS charged. Idempotent per (productId, paymentIntentId) via
 * fulfillProductPurchaseCore — safe to call again on webhook retries.
 */
async function fulfillIntentOrderBumps(
  paymentIntent: Stripe.PaymentIntent,
): Promise<void> {
  const md = paymentIntent.metadata ?? {};
  const raw = md.orderBumpProductIds;
  const userId = md.userId;
  if (!raw || !userId) return;

  let bumpIds: string[] = [];
  try {
    bumpIds = JSON.parse(raw);
  } catch {
    bumpIds = raw.split(",").filter(Boolean);
  }

  const presentedCurrency = (paymentIntent.currency ?? "usd").toUpperCase();
  for (const bumpId of bumpIds) {
    const bump = await db.product.findUnique({
      where: { id: bumpId },
      select: { price: true },
    });
    if (!bump) continue;
    await fulfillProductPurchaseCore({
      userId,
      productId: bumpId,
      paymentIntentId: paymentIntent.id,
      sessionId: null,
      // The intent route charged localizedAddonMinor(price, chargeCurrency) —
      // record that same amount, not the USD list price under a foreign symbol.
      amountCharged: localizedAddonMinor(bump.price, presentedCurrency),
      currency: presentedCurrency,
      email: paymentIntent.receipt_email ?? null,
      utmJson: utmJsonFrom(paymentIntent.metadata),
      acquisitionJson: purchaseAcquisitionJson(paymentIntent.metadata),
    });
  }
}

/**
 * Fulfill a lifetime tier bought through the embedded Elements checkout.
 * Mirrors handleLifetimePurchase but keyed on the PaymentIntent.
 */
async function fulfillLifetimeFromIntent(
  paymentIntent: Stripe.PaymentIntent,
): Promise<void> {
  const md = paymentIntent.metadata ?? {};
  const userId = md.userId;
  const tierId = md.tierId;
  if (!userId || !tierId) return;

  // Idempotency on the payment intent (tierId filter: bump Purchase rows share
  // the intent id but carry productId, not tierId). A non-"pending" row means
  // fulfillment already ran (or the row was refunded) — do NOT re-grant. For a
  // completed row still re-run the idempotent bumps so a crash can't leave a
  // charged bump unfulfilled; a refunded row aborts fully. A "pending" row is a
  // crash between create and the grants below: RESUME the (idempotent) side
  // effects and flip it to "completed" at the end, so the paid buyer is never
  // permanently stranded. (Re-reading status here at resume time makes a refund
  // that landed mid-window abort instead of granting access post-refund.)
  const existing = await db.purchase.findFirst({
    where: { stripePaymentIntentId: paymentIntent.id, tierId },
  });
  if (existing && existing.status !== "pending") {
    if (existing.status === "completed") {
      await grantLifetimeAccess(userId, tierId);
      await fulfillIntentOrderBumps(paymentIntent);
    }
    return;
  }

  const floor = await validateLifetimeTierFloor(userId, tierId);
  if (!floor.allowed) {
    throw new Error(
      `paid lifetime tier ${tierId} is below current entitlement for ${userId}`,
    );
  }

  const presentedCurrency = (paymentIntent.currency ?? "usd").toUpperCase();
  const amountCharged = paymentIntent.amount_received || paymentIntent.amount;

  const upsellClaim = md.upsellClaim;
  const prelinkedUpsell =
    !existing && upsellClaim
      ? await db.purchase.findFirst({
          where: {
            stripeSessionId: upsellClaim,
            userId,
            tierId,
            status: { in: ["pending", "refunded"] },
          },
        })
      : null;
  if (prelinkedUpsell?.status === "refunded") return;

  const purchase =
    existing ??
    prelinkedUpsell ??
    (await db.purchase.create({
      data: {
        utmJson: utmJsonFrom(paymentIntent.metadata),
        acquisitionJson: purchaseAcquisitionJson(paymentIntent.metadata),
        userId,
        tierId,
        stripePaymentIntentId: paymentIntent.id,
        stripeSessionId: null,
        amount: amountCharged,
        currency: presentedCurrency,
        amountCharged,
        status: "pending",
        grantedAccessJson: JSON.stringify([{ type: "lifetime", tierId }]),
        email: paymentIntent.receipt_email ?? null,
      },
    }));

  if (
    !(await finalizePendingPurchase({
      purchaseId: purchase.id,
      userId,
      productId: null,
      grantedAccessJson: purchase.grantedAccessJson,
      context: "lifetime payment intent",
      stripePaymentIntentId: paymentIntent.id,
      chargeId: paymentIntent.id,
    }))
  ) {
    return;
  }
  await grantLifetimeAccess(userId, tierId);
  const lifetimeIntentRoleSync = await syncRolesAlerting(userId, "lifetime-intent");

  await accrueCommissionForPayment({
    userId,
    grossMinor: amountCharged,
    currency: presentedCurrency,
    chargeId: paymentIntent.id,
    stripePaymentIntentId: paymentIntent.id,
  });

  // Order bumps ride in the same PaymentIntent total; metadata carries the ids.
  await fulfillIntentOrderBumps(paymentIntent);

  const tier = await db.subscriptionTier.findUnique({
    where: { id: tierId },
    select: { name: true },
  });

  const newMember = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, displayName: true, emailOptOut: true, selectedPath: true, discordId: true },
  });

  void logPurchaseToDiscord({
    userId,
    name: newMember?.displayName ?? null,
    email: newMember?.email ?? null,
    discordId: newMember?.discordId ?? null,
    itemLabel: `${publicTierLabel(tier?.name, tierId)} Lifetime`,
    tierSlug: null,
    amountMinor: amountCharged,
    currency: presentedCurrency,
    billing: "lifetime",
    provider: "stripe",
    roleSync: lifetimeIntentRoleSync,
  });

  await notify(userId, {
    type: "admin",
    title: "Welcome to lifetime access!",
    body: `You now have lifetime ${publicTierLabel(tier?.name, "membership")} access. No more billing, you're in forever.`,
    actionUrl: "/dashboard",
  });

  if (newMember?.email && !newMember.emailOptOut) {
    const already = await db.emailLog.findUnique({
      where: { userId_template: { userId, template: "welcome_day0" } },
    });
    if (!already) {
      await EmailSender.send(
        "welcome.sendWelcome_Day0",
        { userId, email: newMember.email },
        {
          displayName: newMember.displayName,
          tierName: `${publicTierLabel(tier?.name, "Membership")} Lifetime`,
          path: newMember.selectedPath ? normalizePath(newMember.selectedPath) : null,
          trialEndsAt: null,
        },
      );
    }
  }

}

/**
 * Fulfill an enterprise dev-hours pack bought through the embedded checkout.
 * Delivery is hands-on (owner scopes the build), so fulfillment = record the
 * purchase + alert both sides, mirroring the Whop hours flow.
 */
async function fulfillEnterpriseHoursIntent(
  paymentIntent: Stripe.PaymentIntent,
): Promise<void> {
  const md = paymentIntent.metadata ?? {};
  const userId = md.userId;
  const hours = Number(md.hours);
  if (!userId || !Number.isFinite(hours) || hours <= 0) return;

  // Idempotency on the PACKAGE row only (productId: null distinguishes it from
  // order-bump Purchase rows sharing this intent id). A COMPLETED package row
  // means fulfillment ran — just re-attempt the bumps (idempotent per product)
  // and stop. A "pending" row is a crash between create and the grants below:
  // RESUME the (idempotent) side effects and flip to "completed" at the end so
  // the paid buyer is never permanently stranded without access.
  const existing = await db.purchase.findFirst({
    where: { stripePaymentIntentId: paymentIntent.id, productId: null },
  });
  if (existing && existing.status !== "pending") {
    await fulfillIntentOrderBumps(paymentIntent);
    return;
  }

  const presentedCurrency = (paymentIntent.currency ?? "usd").toUpperCase();
  const amountCharged = paymentIntent.amount_received || paymentIntent.amount;

  const purchase =
    existing ??
    (await db.purchase.create({
      data: {
        utmJson: utmJsonFrom(paymentIntent.metadata),
        acquisitionJson: purchaseAcquisitionJson(paymentIntent.metadata),
        userId,
        stripePaymentIntentId: paymentIntent.id,
        amount: amountCharged,
        currency: presentedCurrency,
        amountCharged,
        status: "pending",
        grantedAccessJson: JSON.stringify([{ type: "enterprise_hours", hours }]),
        email: paymentIntent.receipt_email ?? null,
      },
    }));

  await accrueCommissionForPayment({
    userId,
    grossMinor: amountCharged,
    currency: presentedCurrency,
    chargeId: paymentIntent.id,
    stripePaymentIntentId: paymentIntent.id,
  });

  // Order bumps ride the same PaymentIntent (metadata carries the charged ids);
  // each becomes its own Purchase row + ServiceTicket via the shared core.
  await fulfillIntentOrderBumps(paymentIntent);

  // R12: enterprise dev-hours is the top offer — grant the buyer the highest
  // access (enterprise level) and their Discord roles, not just an email.
  // tierRoleIdsFor maps the enterprise tier to BOTH the Enterprise and Elite
  // roles, so the buyer reaches every build/elite channel. Floor-only: this
  // never lowers an already-higher level.
  const levelRow = await db.user.findUnique({
    where: { id: userId },
    select: { permissionLevel: true },
  });
  if ((levelRow?.permissionLevel ?? 0) < ENTERPRISE_HOURS_LEVEL) {
    await db.user.update({
      where: { id: userId },
      data: { permissionLevel: ENTERPRISE_HOURS_LEVEL },
    });
  }
  const hoursRoleSync = await syncUserRolesWithResult(userId);

  const buyer = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, displayName: true, emailOptOut: true },
  });

  const notifyEmail = process.env.ENTERPRISE_NOTIFY_EMAIL ?? "hello@quasaruniversity.com";
  await sendEmail(
    notifyEmail,
    `New Enterprise purchase — ${hours} dev hours`,
    `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#101317">
      <h2 style="font-size:18px;margin:0 0 10px">${hours} dev hours purchased</h2>
      <p style="font-size:14px;line-height:1.6;color:#5b6470;margin:0 0 6px">
        Buyer: <strong>${buyer?.email ?? userId}</strong>
      </p>
      <p style="font-size:13px;color:#9aa1ab;margin:0">Stripe payment ${paymentIntent.id}. Reach out to scope the build.</p>
    </div>`,
  ).catch((err) => console.error("[enterprise-hours] owner alert failed:", err));

  if (buyer?.email && !buyer.emailOptOut) {
    await sendEmail(
      buyer.email,
      `Your ${hours} dev hours are booked`,
      `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#101317">
        <h2 style="font-size:20px;margin:0 0 12px">Thanks, your ${hours} dev hours are booked</h2>
        <p style="font-size:14px;line-height:1.6;color:#5b6470;margin:0 0 12px">
          Our team will contact you to confirm scope and scheduling. Reply here any time.</p>
      </div>`,
    ).catch((err) => console.error("[enterprise-hours] buyer receipt failed:", err));
  }

  await notify(userId, {
    type: "admin",
    title: `${hours} dev hours booked`,
    body: "We'll contact you to confirm scope and scheduling.",
    actionUrl: "/dashboard",
  });

  const enterpriseBuyer = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, displayName: true, discordId: true },
  });

  void logPurchaseToDiscord({
    userId,
    name: enterpriseBuyer?.displayName ?? null,
    email: enterpriseBuyer?.email ?? null,
    discordId: enterpriseBuyer?.discordId ?? null,
    itemLabel: `${hours} Enterprise Dev Hours`,
    tierSlug: "enterprise",
    amountMinor: amountCharged,
    currency: presentedCurrency,
    billing: "one-time",
    provider: "stripe",
    roleSync: hoursRoleSync,
  });

  console.log(`[stripe-webhook] enterprise hours: ${hours}h by user=${userId} (pi ${paymentIntent.id})`);

  // Grants + level + roles + alerts ran. A concurrent refund still wins.
  await finalizePendingPurchase({
    purchaseId: purchase.id,
    userId,
    productId: null,
    grantedAccessJson: purchase.grantedAccessJson,
    context: "enterprise hours",
    stripePaymentIntentId: paymentIntent.id,
    chargeId: paymentIntent.id,
  });
}

async function handleProductPurchase(
  session: Stripe.Checkout.Session,
): Promise<void> {
  const userId = session.metadata?.userId;
  const productId = session.metadata?.productId;

  if (!userId || !productId) {
    console.error("checkout.session.completed (payment): missing userId or productId");
    return;
  }

  await fulfillProductPurchaseCore({
    userId,
    productId,
    paymentIntentId:
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id ?? null,
    sessionId: session.id,
    amountCharged: session.amount_total ?? null,
    currency: (session.currency ?? "usd").toUpperCase(),
    email: session.customer_details?.email ?? null,
    utmJson: utmJsonFrom(session.metadata),
    acquisitionJson: purchaseAcquisitionJson(session.metadata),
  });
}

interface ProductFulfillArgs {
  userId: string;
  productId: string;
  paymentIntentId: string | null;
  sessionId: string | null;
  /** Minor units actually charged; null falls back to the product price. */
  amountCharged: number | null;
  currency: string;
  email: string | null;
  /**
   * T1.11 first-touch JSON. Passed in rather than read here: this helper is
   * shared by the Checkout Session and Elements PaymentIntent paths and only
   * receives ids, so the metadata lives with the callers that actually hold the
   * Stripe object.
   */
  utmJson?: string | null;
  /** Canonical offer/cadence/audience/CTA context with no identity or form text. */
  acquisitionJson?: string | null;
}

/**
 * Shared one-time-product fulfillment: purchase row, access grants, service
 * ticket + delivery email (ticket/discord products) or purchase confirmation
 * (digital/course products). Used by both the Checkout Session path and the
 * embedded Elements PaymentIntent path.
 */
async function fulfillProductPurchaseCore(args: ProductFulfillArgs): Promise<boolean> {
  const { userId, productId, paymentIntentId, sessionId, utmJson, acquisitionJson } = args;

  // Idempotency per product per payment (bumps share the same intent/session).
  // A non-"pending" row means fulfillment already ran — skip. A "pending" row is
  // a crash between create and the grants/ticket below: RESUME the (idempotent)
  // side effects and flip it to "completed" at the end, so a paid buyer is never
  // permanently stranded without their access or service ticket.
  const existing = await db.purchase.findFirst({
    where: {
      productId,
      ...(sessionId ? { stripeSessionId: sessionId } : { stripePaymentIntentId: paymentIntentId }),
    },
  });
  if (existing && existing.status !== "pending") {
    return existing.status === "completed";
  }

  const product = await db.product.findUnique({
    where: { id: productId },
  });

  if (!product) {
    console.error(`Product ${productId} not found during purchase completion`);
    return false;
  }
  const presentedProduct = publicProductPresentation(product);
  const publicProductTitle = presentedProduct?.title ?? "FiveMCoach purchase";
  const publicTicketInstructions =
    presentedProduct?.ticketInstructions ??
    "Open your account to review the next steps for this purchase.";

  const amountCharged = args.amountCharged ?? product.price;
  // Record as "pending" — flipped to "completed" only after grants + ticket are
  // in place (all ownership queries filter status "completed").
  const purchase =
    existing ??
    (await db.purchase.create({
      data: {
        utmJson: utmJson ?? null,
        acquisitionJson: acquisitionJson ?? null,
        userId,
        productId,
        stripePaymentIntentId: paymentIntentId,
        stripeSessionId: sessionId,
        amount: amountCharged,
        currency: args.currency,
        amountCharged,
        status: "pending",
        grantedAccessJson: product.accessGrantsJson,
        email: args.email,
      },
    }));

  // Defense-in-depth: checkout entry points now refuse to charge a product that
  // grants nothing, but if a charge still reaches fulfillment with no access
  // grants AND no ticket/discord delivery, the buyer paid for nothing. Never let
  // that pass silently — alarm loudly so it can be reconciled/refunded.
  if (!productHasFulfillment(product)) {
    console.error(
      `[FULFILLMENT ALARM] purchase ${purchase.id}: product '${product.slug}' was CHARGED (${amountCharged} ${args.currency}) but has NO fulfillment (empty grants + channel '${product.deliveryChannel}'). Manual review/refund required.`,
    );
  }

  // Process access grants
  const grants = JSON.parse(product.accessGrantsJson) as Array<{
    type: string;
    id?: string;
    value?: number;
  }>;

  for (const grant of grants) {
    if (grant.type === "course" && grant.id) {
      // Guard so a "pending" resume can't create a duplicate grant row.
      const existingGrant = await db.accessGrant.findFirst({
        where: { userId, courseId: grant.id, productId, grantedBy: "purchase" },
        select: { id: true },
      });
      if (!existingGrant) {
        await db.accessGrant.create({
          data: {
            userId,
            courseId: grant.id,
            productId,
            grantedBy: "purchase",
          },
        });
      }
    } else if (grant.type === "permissionLevel" && grant.value) {
      const user = await db.user.findUnique({
        where: { id: userId },
        select: { permissionLevel: true },
      });
      if (user && grant.value > user.permissionLevel) {
        await db.user.update({
          where: { id: userId },
          data: { permissionLevel: grant.value },
        });
      }
    }
  }

  // Product buyers get Discord roles too (member role for the channel their
  // delivery happens in); subscriptions/lifetime sync elsewhere, this path
  // never did. Awaited so we can capture the result for the purchase log.
  const productRoleSync = await syncRolesAlerting(userId, "product");

  // 1:1 coaching products grant the matching class role (+ Academy) so the
  // buyer's "book a call" gate unlocks. No-op for non-1:1 products.
  await grantOneToOneForProduct(userId, product.slug);

  // Fetch buyer details for the Discord purchase log.
  const productBuyer = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, displayName: true, discordId: true },
  });

  void logPurchaseToDiscord({
    userId,
    name: productBuyer?.displayName ?? null,
    email: productBuyer?.email ?? args.email,
    discordId: productBuyer?.discordId ?? null,
    itemLabel: publicProductTitle,
    tierSlug: null,
    amountMinor: amountCharged,
    currency: args.currency,
    billing: "one-time",
    provider: "stripe",
    roleSync: productRoleSync,
  });

  // Auto-create a ServiceTicket for services delivered via ticket or discord.
  // NOT gated on membershipRequired — power-ups sell to non-members and were
  // silently skipping both the ticket and the email here.
  if (product.deliveryChannel === "ticket" || product.deliveryChannel === "discord") {
    const already = await db.serviceTicket.findUnique({
      where: { purchaseId: purchase.id },
    });
    if (!already) {
      await db.serviceTicket.create({
        data: {
          userId,
          productId: product.id,
          purchaseId: purchase.id,
          status: "pending",
          clientMessage: "",
          // T1.14: stamp the turnaround the X-Ray was SOLD with, at the moment
          // of sale. Deriving it later from a constant would silently re-date
          // every historical ticket the next time the promise changes, which is
          // how an SLA report ends up proving whatever the current config says.
          slaDueAt: product.slug === XRAY_SLUG ? slaDueFrom(new Date()) : null,
        },
      });
    }

    // Fire-and-forget service-delivery email — dedup with EmailLog.
    void (async () => {
      try {
        const user = await db.user.findUnique({
          where: { id: userId },
          select: { email: true, displayName: true, emailOptOut: true },
        });
        if (!user?.email || user.emailOptOut) return;

        const template = `service_delivery_${product.slug}_${purchase.id}`;
        const already = await db.emailLog.findUnique({
          where: { userId_template: { userId, template } },
        });
        if (already) return;

        const result = await EmailSender.send(
          "service.sendServiceDelivery",
          { userId, email: user.email },
          {
            displayName: user.displayName,
            purchaseId: purchase.id,
            productTitle: publicProductTitle,
            deliveryChannel: product.deliveryChannel,
            ticketInstructions: publicTicketInstructions,
          },
        );
        if (result.success) {
          await db.emailLog.create({ data: { userId, template } });
        }
      } catch (err) {
        console.error("[service delivery email] failed:", err);
      }
    })();
  } else {
    // Digital/course products: plain purchase confirmation with the access
    // link. Service products are covered by the delivery email above.
    void (async () => {
      try {
        const user = await db.user.findUnique({
          where: { id: userId },
          select: { email: true, emailOptOut: true },
        });
        if (!user?.email || user.emailOptOut) return;
        const template = `purchase_confirm_${purchase.id}`;
        const logged = await db.emailLog.findUnique({
          where: { userId_template: { userId, template } },
        });
        if (logged) return;
        const result = await EmailSender.send(
          "email.sendPurchaseConfirmation",
          { userId, email: user.email },
          { productTitle: publicProductTitle, accessUrl: "/dashboard" },
        );
        if (result.success) {
          await db.emailLog.create({ data: { userId, template } });
        }
      } catch (err) {
        console.error("[purchase confirmation email] failed:", err);
      }
    })();
  }

  // Grants + role sync + service ticket are in place. A concurrent refund or
  // dispute must win over this completion write. Delivery emails above remain
  // deduplicated independently.
  return finalizePendingPurchase({
    purchaseId: purchase.id,
    userId,
    productId,
    grantedAccessJson: purchase.grantedAccessJson,
    context: `product ${product.slug}`,
    stripePaymentIntentId: paymentIntentId,
    chargeId: paymentIntentId ?? sessionId,
  });
}

interface PurchaseFinalization {
  purchaseId: string;
  userId: string;
  productId: string | null;
  grantedAccessJson: string;
  context: string;
  stripePaymentIntentId?: string | null;
  chargeId?: string | null;
}

/**
 * Complete a Purchase only while it is still pending. Refund/dispute handlers
 * change the same row to refunded, so a racing fulfillment cannot overwrite
 * that decision. If fulfillment already performed side effects, compensate
 * them after the conditional write loses.
 */
async function finalizePendingPurchase(
  input: PurchaseFinalization,
): Promise<boolean> {
  if (
    input.stripePaymentIntentId &&
    !(await stripePaymentStillPaid(input.stripePaymentIntentId))
  ) {
    await db.purchase.updateMany({
      where: { id: input.purchaseId, status: "pending" },
      data: { status: "refunded" },
    });
    const current = await db.purchase.findUnique({
      where: { id: input.purchaseId },
      select: { status: true },
    });
    await compensatePurchaseFulfillment(input, current?.status ?? "reversed");
    return false;
  }
  const finalized = await db.purchase.updateMany({
    where: { id: input.purchaseId, status: "pending" },
    data: { status: "completed" },
  });
  if (finalized.count !== 0) return true;

  const current = await db.purchase.findUnique({
    where: { id: input.purchaseId },
    select: { status: true },
  });
  // Another idempotent delivery may have completed the same row first.
  if (current?.status === "completed") return true;

  await compensatePurchaseFulfillment(input, current?.status ?? "missing");
  return false;
}

async function compensatePurchaseFulfillment(
  input: PurchaseFinalization,
  currentStatus: string,
): Promise<void> {

  let grants: Array<{ type?: string; id?: string }> = [];
  try {
    const parsed: unknown = JSON.parse(input.grantedAccessJson || "[]");
    if (Array.isArray(parsed)) grants = parsed;
  } catch {
    grants = [];
  }

  const lifetime = grants.some((grant) => grant.type === "lifetime");
  for (const grant of grants) {
    if (grant.type === "course" && grant.id) {
      await db.accessGrant.updateMany({
        where: {
          userId: input.userId,
          courseId: grant.id,
          productId: input.productId ?? undefined,
          revokedAt: null,
        },
        data: { revokedAt: new Date() },
      });
    }
  }

  const ticket = await db.serviceTicket.findUnique({
    where: { purchaseId: input.purchaseId },
    select: { id: true, status: true },
  });
  if (ticket && ticket.status !== "completed" && ticket.status !== "cancelled") {
    await db.serviceTicket.update({
      where: { id: ticket.id },
      data: { status: "cancelled" },
    });
  }

  if (lifetime) {
    await revokeLifetimeAccess(
      input.userId,
      `refund/dispute won during ${input.context} fulfillment`,
    );
  } else {
    await recomputePaymentLevel(input.userId);
  }
  await markCommissionRefunded({
    chargeId: input.chargeId,
    stripePaymentIntentId: input.stripePaymentIntentId,
  });
  await reconcileUserRoles(input.userId).catch(() => undefined);
  console.warn(
    `[billing] compensated ${input.context} fulfillment after purchase ${input.purchaseId} changed to ${currentStatus}`,
  );
}

/**
 * Extract the subscription ID from an invoice.
 * In Stripe v20+, subscription info lives under parent.subscription_details.
 */
function getSubscriptionIdFromInvoice(invoice: Stripe.Invoice): string | null {
  const subDetails = invoice.parent?.subscription_details;
  if (!subDetails?.subscription) return null;
  return typeof subDetails.subscription === "string"
    ? subDetails.subscription
    : subDetails.subscription.id;
}

async function handleInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
  const stripeSubscriptionId = getSubscriptionIdFromInvoice(invoice);

  const localSub = stripeSubscriptionId
    ? await db.subscription.findUnique({ where: { stripeSubscriptionId } })
    : null;

  // First paid invoice is how an Elements subscription checkout completes, so
  // this is where the abandoned-cart sequence must stop for subscription
  // buyers. customer_email can be null on some invoices; fall back to the
  // local subscriber's stored email.
  let paidEmail: string | null | undefined = invoice.customer_email;
  if (!paidEmail && localSub) {
    const u = await db.user.findUnique({
      where: { id: localSub.userId },
      select: { email: true },
    });
    paidEmail = u?.email;
  }
  await markAbandonedCartsRecovered(paidEmail);

  if (localSub && stripeSubscriptionId) {
    const wasPastDue = localSub.status === "past_due";

    // Sync to get the latest period dates
    await syncSubscriptionStatus(stripeSubscriptionId);

    // A pending tier upgrade becomes entitlement-bearing only after this paid
    // invoice has committed the exact target price to the live subscription.
    // The helper is idempotent, so customer.subscription.updated can safely
    // race this event without double-granting.
    const paidSubscription = await getStripeInstance().subscriptions.retrieve(
      stripeSubscriptionId,
    );
    if (!stripeSubscriptionCanGrant(paidSubscription)) {
      console.warn(
        `[billing] invoice.paid did not provision ${stripeSubscriptionId}: canonical status=${paidSubscription.status}`,
      );
      return;
    }
    await finalizePaidPendingTierChange(paidSubscription);

    // Clear dunning dedupe so a future failure can re-trigger the sequence
    if (wasPastDue) {
      await db.emailLog.deleteMany({
        where: {
          userId: localSub.userId,
          template: { in: ["dunning_day0", "dunning_day3", "dunning_day7"] },
        },
      });
    }
  }

  // Affiliate accrual: 20% recurring commission on every paid invoice of a
  // referred member. Idempotent on the invoice id; never blocks fulfillment.
  await accrueInvoiceCommission(invoice, localSub?.userId ?? null);
}

/**
 * Accrue the recurring affiliate commission for a paid invoice. Resolves the
 * paying user via the local subscription when available, otherwise via the
 * Stripe customer id (covers the first invoice racing checkout.session.completed).
 */
async function accrueInvoiceCommission(
  invoice: Stripe.Invoice,
  knownUserId: string | null,
): Promise<void> {
  if (!invoice.id || (invoice.amount_paid ?? 0) <= 0) return;

  let userId = knownUserId;
  if (!userId) {
    const customerId =
      typeof invoice.customer === "string"
        ? invoice.customer
        : invoice.customer?.id ?? null;
    if (!customerId) return;
    const user = await db.user.findUnique({
      where: { stripeCustomerId: customerId },
      select: { id: true },
    });
    userId = user?.id ?? null;
  }
  if (!userId) return;

  // Stripe v20 links charges to invoices via InvoicePayment; capture the
  // payment intent now so charge.refunded can claw back without an API call.
  const firstPayment = invoice.payments?.data?.[0]?.payment;
  const paymentIntentId =
    typeof firstPayment?.payment_intent === "string"
      ? firstPayment.payment_intent
      : firstPayment?.payment_intent?.id ?? null;

  await accrueCommissionForPayment({
    userId,
    grossMinor: invoice.amount_paid,
    currency: invoice.currency,
    stripeInvoiceId: invoice.id,
    stripePaymentIntentId: paymentIntentId,
  });
}

/**
 * Refund clawback: mark the matching commission "refunded". One-time payments
 * match on chargeId / payment intent directly; subscription invoices resolve
 * charge -> invoice via the InvoicePayments API (Stripe v20 removed
 * charge.invoice).
 */

/**
 * If the refunded/disputed payment belongs to an upgrade lineage (either the
 * original credited purchase or the difference payment), revoke lifetime and
 * mark the rows. Plain (non-lineage) lifetime refunds also revoke.
 */
async function revokeAbusedUpgradeLocked(
  paymentIntentId: string,
  why: string,
): Promise<void> {
  let purchase = await db.purchase.findFirst({
    where: {
      stripePaymentIntentId: paymentIntentId,
      tierId: { not: null },
      grantedAccessJson: { contains: '"lifetime"' },
    },
  });
  if (!purchase) {
    // Lifetime upsells credit the original subscription PaymentIntent while
    // their own delta has a different PI. Persisting the source in the grant
    // makes a later refund of either paid leg revoke the same entitlement.
    purchase = await db.purchase.findFirst({
      where: {
        tierId: { not: null },
        grantedAccessJson: {
          contains: `"creditedPaymentIntentId":"${paymentIntentId}"`,
        },
      },
    });
  }
  if (!purchase) return;

  // Lineage: purchase is the delta payment (has upgradeFromPurchaseId) or the
  // original of a later upgrade (some row points back at it).
  const [upgradeParent, supersededByUpgrade] = await Promise.all([
    purchase.upgradeFromPurchaseId
      ? db.purchase.findUnique({ where: { id: purchase.upgradeFromPurchaseId } })
      : null,
    db.purchase.findFirst({ where: { upgradeFromPurchaseId: purchase.id } }),
  ]);
  const lineage = [purchase, upgradeParent, supersededByUpgrade].filter(
    (item): item is NonNullable<typeof item> =>
      Boolean(item?.grantedAccessJson.includes('"lifetime"')),
  );
  await db.purchase.updateMany({
    where: { id: { in: lineage.map((item) => item.id) } },
    data: { status: "refunded" },
  });
  const inLineage = lineage.length > 1;

  await revokeLifetimeAccess(
    purchase.userId,
    inLineage ? `upgrade lineage ${why} (purchase ${purchase.id})` : `lifetime ${why} (purchase ${purchase.id})`,
  );

  await notify(purchase.userId, {
    type: "admin",
    title: "Access updated",
    body: "A payment on your account was refunded or disputed, so the linked lifetime access was removed. Contact support if this is unexpected.",
    actionUrl: "/account",
  });

  // Strip the Discord roles for the revoked entitlement. The payment floor was
  // lowered above, but the MAX(payment, discord-role) resolver would otherwise
  // restore access from the still-held Discord role until the next pull.
  void reconcileUserRoles(purchase.userId);
}

/**
 * Recompute the PAYMENT permission floor from the remaining paid sources:
 * active subscriptions, the lifetime floor, and non-refunded permissionLevel
 * product grants. Never drops below an active subscription. The live Discord
 * term is folded in separately (MAX) by the session callback, so this owns only
 * the payment floor — keeping stored permissionLevel a pure payment signal.
 */
async function recomputePaymentLevel(userId: string): Promise<void> {
  await recomputeTeammateAccess(userId);
}

/**
 * Soft-revoke the course / permissionLevel grants from a refunded or disputed
 * NON-lifetime product purchase (lifetime is handled by revokeAbusedUpgrade).
 * Matched by payment intent, consistent with the lifetime path. Course access
 * is revoked via AccessGrant.revokedAt (the course gate honors revokedAt: null),
 * so it is fully reversible if a dispute is later won.
 */
async function revokeProductGrantsForRefund(paymentIntentId: string, why: string): Promise<void> {
  // Match "pending" rows too, not just "completed": a fulfillment that crashed
  // mid-flight (Stripe still retrying) can be REFUNDED inside the window. If we
  // skipped it, the later retry would RESUME the pending row and grant access
  // AFTER the refund. Flipping it to "refunded" here makes that resume abort
  // (every resume path re-reads status and only proceeds while "pending").
  const purchases = await db.purchase.findMany({
    where: {
      stripePaymentIntentId: paymentIntentId,
      status: { in: ["completed", "pending", "restoring"] },
    },
  });
  for (const purchase of purchases) {
    if (purchase.grantedAccessJson.includes('"lifetime"')) continue; // lifetime elsewhere
    let grants: Array<{ type: string; id?: string; value?: number }> = [];
    try {
      grants = JSON.parse(purchase.grantedAccessJson || "[]");
    } catch {
      grants = [];
    }
    let touchedPerm = false;
    for (const g of grants) {
      if (g.type === "course" && g.id) {
        await db.accessGrant.updateMany({
          where: { userId: purchase.userId, courseId: g.id, productId: purchase.productId ?? undefined, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      } else if (g.type === "permissionLevel" && g.value) {
        touchedPerm = true;
      } else if (g.type === "enterprise_hours") {
        // Enterprise dev-hours floored the buyer to permissionLevel 5 + granted
        // the Enterprise/Elite Discord roles (fulfillEnterpriseHoursIntent). A
        // full refund/dispute must pull both — recompute the payment floor
        // (excluding this now-refunded row) and reconcile roles, same as a
        // permissionLevel grant. Otherwise a refunded buyer keeps level 5.
        touchedPerm = true;
      }
    }
    await db.purchase.update({ where: { id: purchase.id }, data: { status: "refunded" } });

    // A refunded/disputed purchase must not leave its service work queued for
    // the team — cancel any open ServiceTicket (leave completed/cancelled ones).
    const ticket = await db.serviceTicket.findUnique({
      where: { purchaseId: purchase.id },
      select: { id: true, status: true },
    });
    if (ticket && ticket.status !== "completed" && ticket.status !== "cancelled") {
      await db.serviceTicket.update({
        where: { id: ticket.id },
        data: { status: "cancelled" },
      });
    }

    if (touchedPerm) {
      await recomputePaymentLevel(purchase.userId);
      // A permissionLevel / enterprise-hours grant was pulled — reconcile Discord
      // roles so the MAX(payment, discord-role) resolver can't restore the
      // revoked level from a still-held role.
      void reconcileUserRoles(purchase.userId);
    }
    console.warn(`[billing] product grants revoked (${why}) purchase=${purchase.id}`);
  }
}

async function retrieveCanonicalPaidPaymentIntent(
  paymentIntentId: string,
): Promise<Stripe.PaymentIntent | null> {
  try {
    const stripe = getStripeInstance();
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId, {
      expand: ["latest_charge"],
    });
    if (paymentIntent.status !== "succeeded" || !paymentIntent.latest_charge) {
      return null;
    }
    const charge =
      typeof paymentIntent.latest_charge === "string"
        ? await stripe.charges.retrieve(paymentIntent.latest_charge)
        : paymentIntent.latest_charge;
    return (
      charge.paid !== false &&
      charge.status !== "failed" &&
      !charge.refunded &&
      !charge.disputed &&
      charge.amount_refunded < charge.amount
    )
      ? paymentIntent
      : null;
  } catch (error) {
    console.error(
      `[billing] could not verify payment state for ${paymentIntentId}; restoration blocked`,
      error,
    );
    return null;
  }
}

async function stripePaymentStillPaid(paymentIntentId: string): Promise<boolean> {
  return Boolean(await retrieveCanonicalPaidPaymentIntent(paymentIntentId));
}

function stripeSubscriptionCanGrant(subscription: Stripe.Subscription): boolean {
  return ["active", "trialing"].includes(subscription.status);
}

/**
 * Dispute won (charge.dispute.closed, status="won"): the charge stands, so undo
 * the revoke done on dispute.created — re-grant lifetime (via the stored tierId)
 * or un-revoke the course grants, and mark the purchase completed again.
 */
async function restoreAfterDisputeWon(paymentIntentId: string): Promise<void> {
  let purchases = await db.purchase.findMany({
    where: {
      stripePaymentIntentId: paymentIntentId,
      status: { in: ["refunded", "restoring", "manual_review"] },
    },
  });
  if (purchases.length === 0) {
    purchases = await db.purchase.findMany({
      where: {
        grantedAccessJson: {
          contains: `"creditedPaymentIntentId":"${paymentIntentId}"`,
        },
        status: { in: ["refunded", "restoring", "manual_review"] },
      },
    });
  }
  for (const purchase of purchases) {
    if (purchase.grantedAccessJson.includes('"lifetime"') && purchase.tierId) {
      const [upgradeParent, upgradeChild] = await Promise.all([
        purchase.upgradeFromPurchaseId
          ? db.purchase.findUnique({ where: { id: purchase.upgradeFromPurchaseId } })
          : null,
        db.purchase.findFirst({ where: { upgradeFromPurchaseId: purchase.id } }),
      ]);
      const restoredEntitlement = upgradeChild ?? purchase;
      if (!restoredEntitlement.tierId) continue;

      // A won dispute on one side of an upgrade does not prove the other side
      // is still paid. Verify every payment in the lineage against Stripe before
      // restoring the highest tier; fail closed when any payment was refunded,
      // remains disputed, or cannot be verified.
      const lineagePayments = [upgradeParent, purchase, upgradeChild]
        .filter(
          (item): item is NonNullable<typeof item> =>
            Boolean(item?.grantedAccessJson.includes('"lifetime"')),
        )
        .map((item) => item.stripePaymentIntentId)
        .filter((id): id is string => Boolean(id));
      const lineageRows = [upgradeParent, purchase, upgradeChild].filter(
        (item): item is NonNullable<typeof item> =>
          Boolean(item?.grantedAccessJson.includes('"lifetime"')),
      );
      let creditedPaymentIntentId: string | null = null;
      for (const row of lineageRows) {
        try {
          const grants: unknown = JSON.parse(row.grantedAccessJson || "[]");
          if (!Array.isArray(grants)) continue;
          for (const grant of grants) {
            if (
              typeof grant === "object" &&
              grant !== null &&
              typeof (grant as Record<string, unknown>).creditedPaymentIntentId === "string"
            ) {
              creditedPaymentIntentId = (grant as Record<string, string>)
                .creditedPaymentIntentId;
            }
          }
        } catch {
          // An unreadable credit record cannot be proven paid.
        }
      }
      const requiredPayments = [
        ...lineagePayments,
        ...(creditedPaymentIntentId ? [creditedPaymentIntentId] : []),
      ].filter((id, index, all) => all.indexOf(id) === index);
      if (
        lineagePayments.length !== lineageRows.length ||
        !(await Promise.all(requiredPayments.map(stripePaymentStillPaid))).every(Boolean)
      ) {
        await db.purchase.updateMany({
          where: { id: { in: lineageRows.map((row) => row.id) } },
          data: { status: "manual_review" },
        });
        await notifyOwner({
          kind: "purchase",
          source: "stripe_dispute_reconciliation",
          title: "Stripe lifetime dispute needs manual reconciliation",
          details: {
            "Payment intent": paymentIntentId,
            "Purchase": purchase.id,
            "Required action": "Verify every linked payment in Stripe, then restore or refund from Admin access.",
          },
          url: `${SITE_URL}/admin/clients`,
          intent: "high",
        });
        console.warn(
          `[billing] lifetime restoration blocked for purchase ${purchase.id}: upgrade lineage is not fully paid`,
        );
        continue;
      }

      const lineageIds = lineageRows.map((item) => item.id);
      const claimed = await db.purchase.updateMany({
        where: {
          id: { in: lineageIds },
          status: { in: ["refunded", "restoring", "manual_review"] },
        },
        data: { status: "restoring" },
      });
      if (claimed.count !== lineageIds.length) {
        await db.purchase.updateMany({
          where: { id: { in: lineageIds }, status: "restoring" },
          data: { status: "refunded" },
        });
        console.warn(
          `[billing] lifetime restoration claim lost for purchase ${purchase.id}`,
        );
        continue;
      }

      await grantLifetimeAccess(purchase.userId, restoredEntitlement.tierId);

      let restored = false;
      try {
        await db.$transaction(async (tx) => {
          for (const row of lineageRows) {
            const result = await tx.purchase.updateMany({
              where: { id: row.id, status: "restoring" },
              data: {
                status:
                  row.id === restoredEntitlement.id ? "completed" : "superseded",
              },
            });
            if (result.count !== 1) {
              throw new Error(`restoration status changed for ${row.id}`);
            }
          }
        });
        restored = true;
      } catch (error) {
        console.warn(
          `[billing] lifetime restoration lost a concurrent refund for purchase ${purchase.id}`,
          error,
        );
      }
      if (!restored) {
        await db.purchase.updateMany({
          where: { id: { in: lineageIds }, status: "restoring" },
          data: { status: "refunded" },
        });
        await compensatePurchaseFulfillment(
          {
            purchaseId: restoredEntitlement.id,
            userId: purchase.userId,
            productId: null,
            grantedAccessJson: restoredEntitlement.grantedAccessJson,
            context: "lifetime dispute restoration",
          },
          "refunded",
        );
        continue;
      }
    } else {
      if (!(await stripePaymentStillPaid(paymentIntentId))) {
        console.warn(
          `[billing] product restoration blocked for purchase ${purchase.id}: payment is not fully paid`,
        );
        continue;
      }
      const claimed = await db.purchase.updateMany({
        where: {
          id: purchase.id,
          status: { in: ["refunded", "restoring"] },
        },
        data: { status: "restoring" },
      });
      if (claimed.count !== 1) continue;

      let grants: Array<{ type: string; id?: string }> = [];
      try {
        grants = JSON.parse(purchase.grantedAccessJson || "[]");
      } catch {
        grants = [];
      }
      for (const g of grants) {
        if (g.type === "course" && g.id) {
          await db.accessGrant.updateMany({
            where: { userId: purchase.userId, courseId: g.id, productId: purchase.productId ?? undefined },
            data: { revokedAt: null },
          });
        }
      }
      const finalized = await db.purchase.updateMany({
        where: { id: purchase.id, status: "restoring" },
        data: { status: "completed" },
      });
      if (finalized.count !== 1) {
        await compensatePurchaseFulfillment(
          {
            purchaseId: purchase.id,
            userId: purchase.userId,
            productId: purchase.productId,
            grantedAccessJson: purchase.grantedAccessJson,
            context: "product dispute restoration",
          },
          "refunded",
        );
        continue;
      }
      await recomputePaymentLevel(purchase.userId);
    }
    await syncDiscordRolesForUser(purchase.userId).catch(() => {});
    console.warn(`[billing] access restored after dispute won purchase=${purchase.id}`);
  }
  await markWonSubscriptionForManualReconciliation(paymentIntentId);
}

async function markWonSubscriptionForManualReconciliation(
  paymentIntentId: string,
): Promise<void> {
  const stripe = getStripeInstance();
  const payments = await stripe.invoicePayments.list({
    payment: { type: "payment_intent", payment_intent: paymentIntentId },
    expand: ["data.invoice.parent.subscription_details.subscription"],
    limit: 10,
  });
  for (const payment of payments.data) {
    const invoiceRef = payment.invoice;
    const invoice =
      typeof invoiceRef === "string"
        ? await stripe.invoices.retrieve(invoiceRef)
        : invoiceRef;
    if (invoice.deleted) continue;
    const stripeSubscriptionId = getSubscriptionIdFromInvoice(invoice);
    if (!stripeSubscriptionId) continue;
    await withSubscriptionProvisioningLock(stripeSubscriptionId, async () => {
      const localSub = await db.subscription.findUnique({
        where: { stripeSubscriptionId },
      });
      if (!localSub || localSub.status !== "canceled") return;
      await db.subscription.update({
        where: { id: localSub.id },
        data: { status: "manual_review" },
      });
      await notifyOwner({
        kind: "purchase",
        source: "stripe_dispute_reconciliation",
        title: "Won Stripe subscription dispute needs manual reconciliation",
        details: {
          "Payment intent": paymentIntentId,
          "Subscription": stripeSubscriptionId,
          "Required action": "Verify Stripe subscription state. Reactivate only in Stripe, then resync local access.",
        },
        url: `${SITE_URL}/admin/clients`,
        intent: "high",
      });
    });
  }
}

async function handleChargeRefunded(charge: Stripe.Charge): Promise<void> {
  const paymentIntentId =
    typeof charge.payment_intent === "string"
      ? charge.payment_intent
      : charge.payment_intent?.id ?? null;

  // Only a FULL refund removes access. A partial refund (e.g. a goodwill credit
  // on a lifetime, or a prorated adjustment) must NOT revoke — that would lock
  // out a customer who still paid for what they hold.
  const fullyRefunded =
    charge.refunded === true || charge.amount_refunded >= charge.amount;

  // Refunding EITHER side of an upgrade lineage revokes the lifetime entitlement;
  // a refunded one-time product pulls its course / permissionLevel grants. Both
  // run before the commission early-return, and only on a FULL refund.
  if (paymentIntentId && fullyRefunded) {
    await revokeAbusedUpgradeLocked(paymentIntentId, "refund");
    await revokeProductGrantsForRefund(paymentIntentId, "refund");
    await revokeSubscriptionForReversedPayment(paymentIntentId, "refund");
  }

  const marked = await markCommissionRefunded({
    chargeId: paymentIntentId ?? charge.id,
    stripePaymentIntentId: paymentIntentId,
  });
  if (marked || !paymentIntentId) return;

  try {
    const stripe = getStripeInstance();
    const payments = await stripe.invoicePayments.list({
      payment: { type: "payment_intent", payment_intent: paymentIntentId },
      limit: 1,
    });
    const invoiceRef = payments.data[0]?.invoice;
    const invoiceId =
      typeof invoiceRef === "string" ? invoiceRef : invoiceRef?.id ?? null;
    if (invoiceId) {
      await markCommissionRefunded({ stripeInvoiceId: invoiceId });
    }
  } catch (err) {
    console.error("[commissions] charge.refunded invoice lookup failed:", err);
  }
}

/**
 * A fully refunded or actively disputed subscription invoice no longer backs
 * paid access. Resolve PaymentIntent -> Invoice -> Subscription using Stripe's
 * v20 InvoicePayment mapping, cancel the provider subscription to make the
 * reversal durable, and then recompute local/Discord access from every other
 * surviving entitlement. Replays are idempotent.
 */
async function revokeSubscriptionForReversedPayment(
  paymentIntentId: string,
  why: "refund" | "dispute",
): Promise<void> {
  const stripe = getStripeInstance();
  const payments = await stripe.invoicePayments.list({
    payment: { type: "payment_intent", payment_intent: paymentIntentId },
    expand: ["data.invoice.parent.subscription_details.subscription"],
    limit: 10,
  });
  const handled = new Set<string>();

  for (const payment of payments.data) {
    const invoiceRef = payment.invoice;
    const invoice =
      typeof invoiceRef === "string"
        ? await stripe.invoices.retrieve(invoiceRef)
        : invoiceRef;
    if (invoice.deleted) continue;
    const stripeSubscriptionId = getSubscriptionIdFromInvoice(invoice);
    if (!stripeSubscriptionId || handled.has(stripeSubscriptionId)) continue;
    handled.add(stripeSubscriptionId);

    await withSubscriptionProvisioningLock(stripeSubscriptionId, async () => {
      const live = await stripe.subscriptions.retrieve(stripeSubscriptionId);
      if (live.status !== "canceled") {
        await stripe.subscriptions.cancel(stripeSubscriptionId);
      }
      const localSub = await db.subscription.findUnique({
        where: { stripeSubscriptionId },
      });
      if (!localSub) return;
      if (localSub.status !== "canceled") {
        await db.subscription.update({
          where: { id: localSub.id },
          data: { status: "canceled", canceledAt: new Date() },
        });
      }

      await revokeSubscriptionAccess(localSub.userId);
      await reconcileUserRoles(localSub.userId);
      await notify(localSub.userId, {
        type: "admin",
        title: "Subscription access removed",
        body: `A subscription payment was ${why === "refund" ? "fully refunded" : "disputed"}, so the linked subscription was canceled. Contact support if this is unexpected.`,
        actionUrl: "/account",
      });
    });
  }
}

async function handleInvoicePaymentFailed(
  invoice: Stripe.Invoice,
): Promise<void> {
  const stripeSubscriptionId = getSubscriptionIdFromInvoice(invoice);

  if (!stripeSubscriptionId) return;

  const localSub = await db.subscription.findUnique({
    where: { stripeSubscriptionId },
  });

  if (!localSub) return;

  // Update status to past_due
  await db.subscription.update({
    where: { id: localSub.id },
    data: { status: "past_due" },
  });

  // In-app notification (no email — dunning sequence handles that with MEDVi copy)
  await notify(localSub.userId, {
    type: "admin",
    title: "Payment failed",
    body: "Your subscription payment failed. Update your card to keep access.",
    actionUrl: "/account",
  });

  // Day 0 dunning email — fires immediately, subsequent emails via cron
  const user = await db.user.findUnique({
    where: { id: localSub.userId },
    select: { email: true, displayName: true, emailOptOut: true },
  });
  const tier = await db.subscriptionTier.findUnique({
    where: { id: localSub.tierId },
    select: { name: true },
  });
  if (user?.email && !user.emailOptOut) {
    const existing = await db.emailLog.findUnique({
      where: { userId_template: { userId: localSub.userId, template: "dunning_day0" } },
    });
    if (!existing) {
      // EmailSender dedups + writes the "dunning_day0" EmailLog key itself
      // (its dedup policy equals this caller's guard key), so we do NOT create
      // the log here — that would double-write the same key. The cron dunning
      // follow-up reads this key to schedule Day 3 / Day 7.
      await EmailSender.send(
        "dunning.sendDunning_Day0",
        { userId: localSub.userId, email: user.email },
        { displayName: user.displayName, tierName: publicTierLabel(tier?.name, "membership") },
      );
    }
  }
}

async function handleSubscriptionUpdated(
  subscription: Stripe.Subscription,
): Promise<void> {
  const liveSubscription = await getStripeInstance().subscriptions.retrieve(
    subscription.id,
  );
  const md = liveSubscription.metadata ?? {};
  const isActivation = stripeSubscriptionCanGrant(liveSubscription);

  // Embedded Elements funnel path: customer.subscription.created arrives while
  // status is "incomplete" (default_incomplete), so first-payment fulfillment
  // lands HERE on the incomplete -> active transition. Route through the shared
  // provisioner so the welcome email/notify/Discord/referral fire exactly once
  // (gated on the activation transition + EmailLog dedup). For an already-active
  // row this is a no-op grant, and we fall through to syncSubscriptionStatus
  // for portal-swap reconciliation below.
  if (isActivation && md.userId && md.tierId) {
    await provisionSubscription({
      userId: md.userId,
      tierId: md.tierId,
      stripeSub: liveSubscription,
      interval: md.interval ?? md.billing ?? null,
      metadataSeats: md.seats ?? null,
      fallbackCurrency: null,
      fallbackTotal: null,
      intakeId: md.intakeId ?? null,
      session: null,
    });
  }

  await syncSubscriptionStatus(liveSubscription.id);

  // `pending_if_incomplete` leaves the old live item in place until payment.
  // Only a committed item + cleared pending_update can finalize local tier and
  // access. Returning here prevents the generic metadata branch below from
  // reinterpreting the pending intent as an ordinary portal tier swap.
  const pendingTierChange = await finalizePaidPendingTierChange(liveSubscription);
  if (pendingTierChange.finalized) return;

  if (!stripeSubscriptionCanGrant(liveSubscription)) return;

  const localSub = await db.subscription.findUnique({
    where: { stripeSubscriptionId: liveSubscription.id },
    include: { tier: true },
  });
  if (!localSub) return;

  // Infer canonical interval from the active price, not metadata. Works for
  // Stripe Customer Portal swaps where our app doesn't author the update.
  const priceInterval = liveSubscription.items.data[0]?.price.recurring?.interval;
  const derivedInterval =
    priceInterval === "year"
      ? "yearly"
      : priceInterval === "month"
        ? "monthly"
        : priceInterval === "week"
          ? "weekly"
          : null;

  const metaTierId = liveSubscription.metadata?.tierId;
  const metaInterval =
    liveSubscription.metadata?.interval ?? liveSubscription.metadata?.billing;

  const updates: Record<string, string> = {};
  if (metaTierId && localSub.tierId !== metaTierId) updates.tierId = metaTierId;

  const nextInterval = metaInterval ?? derivedInterval;
  if (nextInterval && localSub.interval !== nextInterval) {
    updates.interval = nextInterval;
  }

  const wasMonthlyOrQuarterly =
    localSub.interval === "monthly" || localSub.interval === "quarterly";
  const becameYearly = nextInterval === "yearly" && wasMonthlyOrQuarterly;

  if (Object.keys(updates).length > 0) {
    const targetTier = updates.tierId
      ? await db.subscriptionTier.findUnique({
          where: { id: updates.tierId },
          select: { permissionLevel: true },
        })
      : null;
    const isTierDowngrade =
      targetTier !== null &&
      targetTier.permissionLevel < localSub.tier.permissionLevel;

    await db.subscription.update({
      where: { id: localSub.id },
      data: updates,
    });

    if (updates.tierId) {
      if (isTierDowngrade) {
        // A grant-only sync cannot lower the stored payment floor. Recompute
        // from the newly updated local subscription plus every other durable
        // source (lifetime/product/team) so portal downgrades actually revoke.
        await revokeSubscriptionAccess(localSub.userId);
      } else {
        await grantSubscriptionAccess(localSub.userId, updates.tierId);
      }
    }
    // Tier OR cadence changed — RECONCILE (not add-only). A downgrade
    // (Elite→Builder) or a cadence switch (monthly→yearly) must STRIP the old
    // tier/cadence role; the add-only sync left it behind, and MAX() then kept
    // restoring the higher access.
    if (updates.tierId || updates.interval) {
      await reconcileUserRoles(localSub.userId).catch(() => undefined);
    }
  }

  // Fire confirmation email for portal-driven yearly conversions. EmailLog
  // dedups so the in-app endpoint and the portal path can't double-send.
  if (becameYearly) {
    const activePriceId = liveSubscription.items.data[0]?.price.id;
    if (activePriceId) void sendPortalConversionEmail(
      localSub.userId,
      localSub.tier,
      liveSubscription.currency,
      activePriceId,
    ).catch(
      (err) => console.error("[webhook] portal conversion email failed:", err),
    );
  }
}

async function sendPortalConversionEmail(
  userId: string,
  tier: { name: string; slug: string; yearlyPrice: number | null },
  currency: string,
  priceId: string,
): Promise<void> {
  if (!tier.yearlyPrice) return;

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, displayName: true, emailOptOut: true },
  });
  if (!user?.email || user.emailOptOut) return;

  const already = await db.emailLog.findUnique({
    where: { userId_template: { userId, template: "yearly_conversion" } },
  });
  if (already) return;

  const yearlyPriceCents = await configuredPriceAmountForCurrency(
    getStripeInstance(),
    priceId,
    currency,
  );
  if (yearlyPriceCents == null) return;
  const result = await EmailSender.send(
    "conversion.sendYearlyConversionConfirmation",
    { userId, email: user.email },
    {
      displayName: user.displayName,
      tierName: publicTierLabel(tier.name, "Membership"),
      yearlyPriceCents,
      currency,
    },
  );

  if (result.success) {
    await db.emailLog.create({
      data: { userId, template: "yearly_conversion" },
    });
  }
}

async function handleSubscriptionDeleted(
  subscription: Stripe.Subscription,
): Promise<void> {
  const localSub = await db.subscription.findUnique({
    where: { stripeSubscriptionId: subscription.id },
  });

  if (!localSub) return;

  // A never-activated attempt (status "incomplete"/"incomplete_expired") granted
  // no access and sent no welcome — its deletion (e.g. the checkout dedup sweep
  // cancelling a stale incomplete attempt) must NOT fire a "Subscription ended"
  // notice or strip Discord roles. Just record the terminal status and stop.
  const wasActive = ["active", "trialing", "past_due"].includes(localSub.status);

  // Mark as canceled
  await db.subscription.update({
    where: { id: localSub.id },
    data: {
      status: "canceled",
      canceledAt: new Date(),
    },
  });

  if (!wasActive) return;

  // Revoke access (checks for other active subscriptions + lifetime)
  await revokeSubscriptionAccess(localSub.userId);

  // Reconcile Discord roles to the post-cancel entitlement: STRIP the canceled
  // tier + cadence roles (and set the "membership expired" marker if nothing
  // remains), or grant the next-best tier if a separate sub/lifetime survives.
  // reconcileUserRoles also rewrites the local role cache so MAX() can't restore
  // the canceled access. (Replaces removeStaleTierRoles, which read an unset env
  // var and missed cadence sub-roles, so revocation never actually happened.)
  void reconcileUserRoles(localSub.userId);

  // Notify user
  await notify(localSub.userId, {
    type: "admin",
    title: "Subscription ended",
    body: "Your subscription has ended. You can resubscribe anytime to regain access.",
    actionUrl: "/plans/membership",
  });
}

async function handleTrialWillEnd(
  subscription: Stripe.Subscription,
): Promise<void> {
  const localSub = await db.subscription.findUnique({
    where: { stripeSubscriptionId: subscription.id },
    include: { tier: { select: { name: true } } },
  });

  if (!localSub) return;

  const trialEnd = subscription.trial_end
    ? new Date(subscription.trial_end * 1000)
    : null;

  const formattedDate = trialEnd
    ? trialEnd.toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "soon";

  await notify(localSub.userId, {
    type: "admin",
    title: "Trial ending soon",
    body: `Your ${publicTierLabel(localSub.tier.name, "membership")} trial ends on ${formattedDate}. Add a payment method to continue your access.`,
    actionUrl: "/billing",
  });
}
