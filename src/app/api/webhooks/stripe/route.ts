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
  upsertSubscriptionRecord,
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
import { XRAY_SLUG, slaDueFrom } from "@/lib/xray-slots";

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

// Enterprise dev-hours grants the highest access floor (Enterprise + Elite
// roles). Shared by the fulfillment path and the refund payment-level recompute
// so a refunded enterprise pack drops the level and a surviving one keeps it.
const ENTERPRISE_HOURS_LEVEL = 5;

// Stable, short (<64 char) MariaDB advisory-lock name for a Stripe event. The
// raw event id can exceed the GET_LOCK name limit, so hash it to fixed length.
function webhookLockKey(eventId: string): string {
  return "swh_" + createHash("sha1").update(eventId).digest("hex");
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
      { error: `Webhook signature verification failed: ${message}` },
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
  // SAME event on a MariaDB advisory lock keyed to the event id. GET_LOCK and
  // RELEASE_LOCK are pinned to ONE connection via a Prisma interactive
  // transaction — on the 10-connection pool (src/lib/db.ts) a bare RELEASE could
  // otherwise land on a different connection (silent NULL) and leak the lock for
  // that connection's lifetime. The tx connection ONLY holds the lock; every
  // handler query still runs on the global db pool. Fail-open on a lock blip —
  // the per-row pending/completed checks are the durable second layer, so a lock
  // error never drops a paid webhook.
  const lockKey = webhookLockKey(event.id);
  try {
    await db.$transaction(
      async (tx) => {
        let lockHeld = false;
        try {
          const rows = await tx.$queryRaw<Array<{ locked: number | bigint | null }>>`SELECT GET_LOCK(${lockKey}, 10) AS locked`;
          lockHeld = Number(rows?.[0]?.locked ?? 0) === 1;
        } catch (err) {
          console.error("[stripe-webhook] GET_LOCK failed (proceeding on per-row idempotency):", err);
        }
        try {
          await dispatchStripeEvent(event);
        } finally {
          if (lockHeld) {
            // Release on the SAME (tx) connection that acquired it.
            await tx.$queryRaw`SELECT RELEASE_LOCK(${lockKey})`.catch((err) =>
              console.error("[stripe-webhook] RELEASE_LOCK failed:", err),
            );
          }
        }
      },
      { maxWait: 15000, timeout: 120000 },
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
// dispatch can run inside the advisory-lock interactive transaction above
// (the lock's tx connection holds the lock; handlers use the global db pool).
async function dispatchStripeEvent(event: Stripe.Event): Promise<void> {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;

      case "payment_intent.succeeded": {
        const succeededIntent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentIntentSucceeded(succeededIntent);
        // Opinly revenue, reported AFTER fulfillment so a failed grant never
        // books revenue. Every paid path lands here — Elements products, carts,
        // lifetime tiers, enterprise hours, upsells, hosted Checkout Sessions
        // (their PI succeeds too) and subscription invoices — so this one hook
        // covers them all with the PaymentIntent id as the single order key.
        // Fire-and-forget: it can never fail the webhook.
        void reportPurchaseToOpinly(succeededIntent);
        break;
      }

      case "invoice.paid":
        await handleInvoicePaid(event.data.object as Stripe.Invoice);
        break;

      case "invoice.payment_failed":
        await handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
        break;

      case "charge.refunded":
        await handleChargeRefunded(event.data.object as Stripe.Charge);
        break;

      case "charge.dispute.created": {
        const dispute = event.data.object as Stripe.Dispute;
        const disputePi =
          typeof dispute.payment_intent === "string"
            ? dispute.payment_intent
            : dispute.payment_intent?.id ?? null;
        if (disputePi) {
          await revokeAbusedUpgrade(disputePi, "dispute");
          await revokeProductGrantsForRefund(disputePi, "dispute");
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
          if (wonPi) await restoreAfterDisputeWon(wonPi);
        }
        break;
      }

      case "customer.subscription.created":
        await handleSubscriptionCreated(event.data.object as Stripe.Subscription);
        break;

      case "customer.subscription.updated":
        await handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
        break;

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
 * The join key is the visitor's anonId, carried through checkout in Stripe
 * metadata; buyer email is sent alongside as the fallback when the pixel was
 * blocked. Never throws.
 */
async function reportPurchaseToOpinly(
  paymentIntent: Stripe.PaymentIntent,
): Promise<void> {
  try {
    const md = (paymentIntent.metadata ?? {}) as Record<string, string>;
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
      anonId: anonIdFromStripeMetadata(md),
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
    discordId: subs…12607 tokens truncated….user.findUnique({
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
async function revokeAbusedUpgrade(paymentIntentId: string, why: string): Promise<void> {
  const purchase = await db.purchase.findFirst({
    where: { stripePaymentIntentId: paymentIntentId },
  });
  if (!purchase) return;

  const isLifetimeGrant = purchase.grantedAccessJson.includes('"lifetime"');
  if (!isLifetimeGrant) return;

  await db.purchase.update({
    where: { id: purchase.id },
    data: { status: "refunded" },
  });

  // Lineage: purchase is the delta payment (has upgradeFromPurchaseId) or the
  // original of a later upgrade (some row points back at it).
  const supersededByUpgrade = await db.purchase.findFirst({
    where: { upgradeFromPurchaseId: purchase.id },
  });
  const inLineage = Boolean(purchase.upgradeFromPurchaseId || supersededByUpgrade);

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
  const subs = await db.subscription.findMany({
    where: { userId, status: { in: ["active", "trialing"] } },
    include: { tier: { select: { permissionLevel: true } } },
  });
  let level = subs.reduce((m, s) => Math.max(m, s.tier.permissionLevel), 0);
  const user = await db.user.findUnique({ where: { id: userId }, select: { isLifetime: true } });
  if (user?.isLifetime) level = Math.max(level, 2); // lifetime floors to Builder
  const prods = await db.purchase.findMany({ where: { userId, status: "completed" } });
  for (const p of prods) {
    try {
      const gs = JSON.parse(p.grantedAccessJson || "[]") as Array<{ type: string; value?: number }>;
      for (const g of gs) {
        if (g.type === "permissionLevel" && g.value) level = Math.max(level, g.value);
        // A still-completed enterprise-hours pack keeps the enterprise floor, so
        // refunding ONE of several packs doesn't strip the others' access.
        else if (g.type === "enterprise_hours") level = Math.max(level, ENTERPRISE_HOURS_LEVEL);
      }
    } catch {
      /* ignore malformed */
    }
  }
  await db.user.update({ where: { id: userId }, data: { permissionLevel: level } });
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
    where: { stripePaymentIntentId: paymentIntentId, status: { in: ["completed", "pending"] } },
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

/**
 * Dispute won (charge.dispute.closed, status="won"): the charge stands, so undo
 * the revoke done on dispute.created — re-grant lifetime (via the stored tierId)
 * or un-revoke the course grants, and mark the purchase completed again.
 */
async function restoreAfterDisputeWon(paymentIntentId: string): Promise<void> {
  const purchases = await db.purchase.findMany({
    where: { stripePaymentIntentId: paymentIntentId, status: "refunded" },
  });
  for (const purchase of purchases) {
    if (purchase.grantedAccessJson.includes('"lifetime"') && purchase.tierId) {
      await grantLifetimeAccess(purchase.userId, purchase.tierId);
    } else {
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
      await recomputePaymentLevel(purchase.userId);
    }
    await db.purchase.update({ where: { id: purchase.id }, data: { status: "completed" } });
    await syncDiscordRolesForUser(purchase.userId).catch(() => {});
    console.warn(`[billing] access restored after dispute won purchase=${purchase.id}`);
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
    await revokeAbusedUpgrade(paymentIntentId, "refund");
    await revokeProductGrantsForRefund(paymentIntentId, "refund");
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
        { displayName: user.displayName, tierName: tier?.name ?? "membership" },
      );
    }
  }
}

async function handleSubscriptionUpdated(
  subscription: Stripe.Subscription,
): Promise<void> {
  const md = subscription.metadata ?? {};
  const isActivation = ["active", "trialing"].includes(subscription.status);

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
      stripeSub: subscription,
      interval: md.interval ?? md.billing ?? null,
      metadataSeats: md.seats ?? null,
      fallbackCurrency: null,
      fallbackTotal: null,
      intakeId: md.intakeId ?? null,
      session: null,
    });
  }

  await syncSubscriptionStatus(subscription.id);

  const localSub = await db.subscription.findUnique({
    where: { stripeSubscriptionId: subscription.id },
    include: { tier: true },
  });
  if (!localSub) return;

  // Infer canonical interval from the active price, not metadata. Works for
  // Stripe Customer Portal swaps where our app doesn't author the update.
  const priceInterval = subscription.items.data[0]?.price.recurring?.interval;
  const derivedInterval =
    priceInterval === "year"
      ? "yearly"
      : priceInterval === "month"
        ? "monthly"
        : priceInterval === "week"
          ? "weekly"
          : null;

  const metaTierId = subscription.metadata?.tierId;
  const metaInterval =
    subscription.metadata?.interval ?? subscription.metadata?.billing;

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
    await db.subscription.update({
      where: { id: localSub.id },
      data: updates,
    });

    if (updates.tierId) {
      await grantSubscriptionAccess(localSub.userId, updates.tierId);
    }
    // Tier OR cadence changed — RECONCILE (not add-only). A downgrade
    // (Elite→Builder) or a cadence switch (monthly→yearly) must STRIP the old
    // tier/cadence role; the add-only sync left it behind, and MAX() then kept
    // restoring the higher access.
    if (updates.tierId || updates.interval) {
      void reconcileUserRoles(localSub.userId);
    }
  }

  // Fire confirmation email for portal-driven yearly conversions. EmailLog
  // dedups so the in-app endpoint and the portal path can't double-send.
  if (becameYearly) {
    void sendPortalConversionEmail(localSub.userId, localSub.tier).catch(
      (err) => console.error("[webhook] portal conversion email failed:", err),
    );
  }
}

async function sendPortalConversionEmail(
  userId: string,
  tier: { name: string; price: number; yearlyPrice: number | null },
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

  const savings = Math.max(0, tier.price * 12 - tier.yearlyPrice);
  const result = await EmailSender.send(
    "conversion.sendYearlyConversionConfirmation",
    { userId, email: user.email },
    {
      displayName: user.displayName,
      tierName: tier.name,
      yearlyPriceCents: tier.yearlyPrice,
      savingsCents: savings,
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
    actionUrl: "/pricing",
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
    body: `Your ${localSub.tier.name} trial ends on ${formattedDate}. Add a payment method to continue your access.`,
    actionUrl: "/settings/billing",
  });
}

