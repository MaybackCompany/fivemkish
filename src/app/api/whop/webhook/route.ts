import type { NextRequest } from "next/server";
import type { Whop } from "@whop/sdk";
import { createHash } from "crypto";
import { db } from "@/lib/db";
import { grantLifetimeAccess, validateLifetimeTierFloor } from "@/lib/stripe";
import { revokeLifetimeAccess } from "@/lib/billing-credit";
import { tierFromWhopPlan } from "@/lib/whop";
import { getWhopSdk } from "@/lib/whop-sdk";
import { sendEmail } from "@/lib/email";
import { reconcileUserRoles, syncUserRolesWithResult } from "@/lib/discord-roles";
import { logPurchaseToDiscord, type DiscordRoleSyncResult } from "@/lib/discord-purchase-webhook";
import { HOUR_PACKAGES } from "@/lib/enterprise-hours";
import {
  accrueCommissionForPayment,
  markCommissionRefunded,
} from "@/lib/commissions";
import { isZeroDecimal } from "@/i18n/config";
import { recomputeTeammateAccess, syncTeamAccess } from "@/lib/team";
import { notifyOwner } from "@/lib/owner-alert";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";
import { withPostgresAdvisoryTransactionLock } from "@/lib/postgres-advisory-lock";
import { convertLeadByEmail } from "@/lib/lead-nurture";

// Where Enterprise dev-hours purchase alerts land. Falls back to the sending
// inbox so the owner is never left in the dark if the env var is unset.
const ENTERPRISE_NOTIFY_EMAIL =
  process.env.ENTERPRISE_NOTIFY_EMAIL ?? "hello@quasaruniversity.com";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ---------------------------------------------------------------------------
// POST /api/whop/webhook
//
// Whop fires this (Standard Webhooks signed) when a Whop-rail purchase completes
// — PayPal, Cash App, or financing on a one-time product. We verify the
// signature via the SDK, then grant the buyer the same lifetime access a Stripe
// one-time purchase would, provisioning the account by email if needed.
//
// Whop = one-time only, so `payment.succeeded` fulfills access. Verified Whop
// refund, dispute, and terminal membership events revoke that fulfillment.
// ---------------------------------------------------------------------------

interface WhopPaymentData {
  id: string;
  plan: { id: string } | null;
  user: { email: string | null } | null;
  // Whop reports amounts in MAJOR units (e.g. 54.99) in the payment currency.
  settlement_amount?: number | null;
  settlement_currency?: string | null;
}

type WhopWebhookEvent = ReturnType<Whop["webhooks"]["unwrap"]>;
type WhopPayment = Awaited<ReturnType<Whop["payments"]["retrieve"]>>;
type WhopRefundEvent = Extract<
  WhopWebhookEvent,
  { type: "refund.created" | "refund.updated" }
>;
type WhopDisputeEvent = Extract<
  WhopWebhookEvent,
  { type: "dispute.created" | "dispute.updated" }
>;
type WhopMembershipDeactivatedEvent = Extract<
  WhopWebhookEvent,
  { type: "membership.deactivated" }
>;

interface StoredWhopPurchase {
  id: string;
  userId: string;
  productId: string | null;
  upgradeFromPurchaseId: string | null;
  grantedAccessJson: string;
}

function whopPaymentLockKey(paymentId: string): string {
  return `whop_${createHash("sha1").update(paymentId).digest("hex")}`;
}

/** Serialize success/refund/dispute deliveries for one Whop payment. */
async function withWhopPaymentLock<T>(
  paymentId: string,
  work: () => Promise<T>,
): Promise<T> {
  return withPostgresAdvisoryTransactionLock(
    whopPaymentLockKey(paymentId),
    work,
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const body = await req.text();
  const headers = Object.fromEntries(req.headers);

  let whopSdk: ReturnType<typeof getWhopSdk>;
  try {
    whopSdk = getWhopSdk();
  } catch {
    return new Response("webhook is not configured", { status: 503 });
  }

  let event: ReturnType<(typeof whopSdk)["webhooks"]["unwrap"]>;
  try {
    event = whopSdk.webhooks.unwrap(body, { headers });
  } catch (err) {
    console.error("[whop-webhook] signature verification failed:", err);
    return new Response("invalid signature", { status: 400 });
  }

  try {
    switch (event.type) {
      case "payment.succeeded":
        await withWhopPaymentLock(event.data.id, () =>
          fulfill(event.data as WhopPaymentData),
        );
        break;
      case "refund.created":
      case "refund.updated":
        await handleRefund(event);
        break;
      case "dispute.created":
      case "dispute.updated":
        await handleDispute(event);
        break;
      case "membership.deactivated":
        await handleMembershipDeactivated(event);
        break;
    }
    // Other event types are acknowledged (200) without action for now.
    return new Response("ok", { status: 200 });
  } catch (err) {
    // 500 → Whop retries with backoff (the event is idempotent on our side).
    console.error("[whop-webhook] fulfillment error:", err);
    return new Response("fulfillment error", { status: 500 });
  }
}

/**
 * Refund events can be pending or partial. Re-read the canonical payment and
 * revoke only once Whop reports a succeeded refund covering the full charge.
 */
async function handleRefund(event: WhopRefundEvent): Promise<void> {
  const refund = event.data;
  const paymentId = refund.payment?.id;
  if (refund.status !== "succeeded" || !paymentId) return;

  await withWhopPaymentLock(paymentId, async () => {
    const payment = await getWhopSdk().payments.retrieve(paymentId);
    const charged = payment.settlement_amount;
    const refunded = payment.refunded_amount ?? 0;
    if (!(charged > 0) || refunded < charged) return;
    await revokeWhopPayment(paymentId, `refund ${refund.id}`);
  });
}

/**
 * A created/open dispute is a live chargeback risk, so access is suspended
 * immediately. A later won/closed update does not revoke again. Restoring a
 * won dispute needs a separate, explicit fulfillment path and is not guessed.
 */
async function handleDispute(event: WhopDisputeEvent): Promise<void> {
  const dispute = event.data;
  const paymentId = dispute.payment?.id;
  if (!paymentId) return;

  await withWhopPaymentLock(paymentId, async () => {
    // A stale created/open delivery can arrive after a won update. Re-read the
    // dispute inside the payment lock and only revoke while it is still unsafe.
    const current = await getWhopSdk().disputes.retrieve(dispute.id);
    if (["won", "warning_closed"].includes(current.status)) {
      await markWhopWonForManualReconciliation(paymentId, dispute.id);
      return;
    }
    if (current.payment && current.payment.id !== paymentId) return;
    await revokeWhopPayment(paymentId, `dispute ${dispute.id}`);
  });
}

async function markWhopWonForManualReconciliation(
  paymentId: string,
  disputeId: string,
): Promise<void> {
  const payment = await getWhopSdk().payments.retrieve(paymentId);
  if (isReversedWhopPayment(payment) || payment.status !== "paid") return;
  const direct = await db.purchase.findMany({
    where: { stripeSessionId: `whop_${paymentId}` },
    select: {
      id: true,
      userId: true,
      productId: true,
      upgradeFromPurchaseId: true,
      grantedAccessJson: true,
    },
  });
  if (direct.length === 0) return;
  const lineage = await expandWhopUpgradeLineage(direct);
  const changed = await db.purchase.updateMany({
    where: {
      id: { in: lineage.map((purchase) => purchase.id) },
      status: "refunded",
    },
    data: { status: "manual_review" },
  });
  if (changed.count === 0) return;
  await notifyOwner({
    kind: "purchase",
    source: "whop_dispute_reconciliation",
    title: "Won Whop dispute needs manual access reconciliation",
    details: {
      "Payment ID": paymentId,
      "Dispute ID": disputeId,
      "Required action": "Verify the canonical Whop payment, then restore or refund access from Admin access.",
    },
    intent: "high",
  });
}

/**
 * A terminal canceled/expired membership is the verified Whop cancellation
 * signal. This app sells Whop one-time products, so a normal `completed`
 * deactivation is fulfillment completion and must keep lifetime access.
 */
async function handleMembershipDeactivated(
  event: WhopMembershipDeactivatedEvent,
): Promise<void> {
  const membership = event.data;
  if (!["canceled", "expired"].includes(membership.status)) return;

  const payments = getWhopSdk().payments.list({
    query: membership.id,
    first: 50,
  });
  // The SDK PagePromise auto-paginates, so older payments are not skipped when
  // a membership has accumulated more than one page of attempts.
  for await (const payment of payments) {
    if (payment.membership?.id !== membership.id) continue;
    await withWhopPaymentLock(payment.id, async () => {
      const current = await getWhopSdk().payments.retrieve(payment.id);
      if (current.membership?.id !== membership.id) return;
      if (!["canceled", "expired"].includes(current.membership.status)) return;
      await revokeWhopPayment(
        payment.id,
        `membership deactivated ${membership.id}`,
      );
    });
  }
}

/**
 * Idempotently revoke every local grant tied to one Whop payment. The Purchase
 * status is the durable gate shared with resolveOwnedPaymentAccess.
 */
async function revokeWhopPayment(
  paymentId: string,
  why: string,
): Promise<void> {
  const purchases = await db.purchase.findMany({
    where: {
      stripeSessionId: `whop_${paymentId}`,
    },
    select: {
      id: true,
      userId: true,
      productId: true,
      upgradeFromPurchaseId: true,
      grantedAccessJson: true,
    },
  });

  if (purchases.length === 0) {
    // Commission may exist even if fulfillment crashed before Purchase write.
    await clawbackWhopCommission(paymentId);
    return;
  }

  const allPurchases = await expandWhopUpgradeLineage(purchases);

  await db.purchase.updateMany({
    where: {
      id: { in: allPurchases.map((purchase) => purchase.id) },
      status: { not: "refunded" },
    },
    data: { status: "refunded" },
  });
  await clawbackWhopCommission(paymentId);

  // Every cleanup below is idempotent. Always replay it for an already-refunded
  // row so a retry can finish work interrupted after the durable status flip.

  const purchasesByUser = new Map<string, StoredWhopPurchase[]>();
  for (const purchase of allPurchases) {
    const current = purchasesByUser.get(purchase.userId) ?? [];
    current.push(purchase);
    purchasesByUser.set(purchase.userId, current);
  }

  for (const [userId, userPurchases] of purchasesByUser) {
    let revokedLifetime = false;
    let needsAccessRecompute = false;

    for (const purchase of userPurchases) {
      const grants = parseWhopGrants(purchase.grantedAccessJson);
      for (const grant of grants) {
        if (grant.type === "lifetime") {
          revokedLifetime = true;
        } else if (grant.type === "course" && grant.id) {
          await db.accessGrant.updateMany({
            where: {
              userId,
              courseId: grant.id,
              productId: purchase.productId ?? undefined,
              revokedAt: null,
            },
            data: { revokedAt: new Date() },
          });
        } else if (
          grant.type === "permissionLevel" ||
          grant.type === "enterprise_hours"
        ) {
          needsAccessRecompute = true;
        }
      }

      await db.serviceTicket.updateMany({
        where: {
          purchaseId: purchase.id,
          status: { notIn: ["completed", "cancelled"] },
        },
        data: { status: "cancelled" },
      });
    }

    if (revokedLifetime) {
      await revokeLifetimeAccess(userId, `Whop ${why}`);
    } else if (needsAccessRecompute) {
      await recomputeTeammateAccess(userId);
    }
    if (revokedLifetime || needsAccessRecompute) {
      // revokeLifetimeAccess performs a best-effort team sync; repeat it here
      // without swallowing failures so Whop retries incomplete propagation.
      await syncTeamAccess(userId);
    }
    const roleTarget = await db.user.findUnique({
      where: { id: userId },
      select: { discordId: true },
    });
    const roleSync = await reconcileUserRoles(userId);
    if (roleTarget?.discordId && !roleSync.ok) {
      throw new Error(
        `Whop role revocation failed for ${userId}: ${roleSync.error ?? "unknown error"}`,
      );
    }
  }
}

/** Verify the helper's best-effort write so a transient failure gets retried. */
async function clawbackWhopCommission(paymentId: string): Promise<void> {
  await markCommissionRefunded({ chargeId: paymentId });
  const outstanding = await db.commission.findFirst({
    where: { chargeId: paymentId, status: { not: "refunded" } },
    select: { id: true },
  });
  if (outstanding) {
    throw new Error(`Whop commission clawback failed for ${paymentId}`);
  }
}

/**
 * A Whop lifetime purchase can later become the credited parent of a Stripe
 * upgrade. Reversing either paid leg invalidates the whole linked entitlement,
 * so include ancestors and descendants before recomputing access.
 */
async function expandWhopUpgradeLineage(
  purchases: StoredWhopPurchase[],
): Promise<StoredWhopPurchase[]> {
  const byId = new Map(purchases.map((purchase) => [purchase.id, purchase]));
  const queue = [...purchases];

  while (queue.length > 0) {
    const purchase = queue.shift();
    if (!purchase) break;

    if (purchase.upgradeFromPurchaseId && !byId.has(purchase.upgradeFromPurchaseId)) {
      const parent = await db.purchase.findUnique({
        where: { id: purchase.upgradeFromPurchaseId },
        select: {
          id: true,
          userId: true,
          productId: true,
          upgradeFromPurchaseId: true,
          grantedAccessJson: true,
        },
      });
      if (parent && parent.userId === purchase.userId) {
        byId.set(parent.id, parent);
        queue.push(parent);
      }
    }

    const children = await db.purchase.findMany({
      where: {
        upgradeFromPurchaseId: purchase.id,
        userId: purchase.userId,
        grantedAccessJson: { contains: '"lifetime"' },
      },
      select: {
        id: true,
        userId: true,
        productId: true,
        upgradeFromPurchaseId: true,
        grantedAccessJson: true,
      },
    });
    for (const child of children) {
      if (byId.has(child.id)) continue;
      byId.set(child.id, child);
      queue.push(child);
    }
  }

  return [...byId.values()];
}

interface StoredWhopGrant {
  type: string;
  id?: string;
}

function parseWhopGrants(raw: string): StoredWhopGrant[] {
  try {
    const parsed: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [];
    const grants: StoredWhopGrant[] = [];
    for (const grant of parsed) {
      if (typeof grant !== "object" || grant === null || Array.isArray(grant)) {
        continue;
      }
      const candidate = grant as Record<string, unknown>;
      if (typeof candidate.type !== "string") continue;
      grants.push({
        type: candidate.type,
        ...(typeof candidate.id === "string" ? { id: candidate.id } : {}),
      });
    }
    return grants;
  } catch {
    return [];
  }
}

function isReversedWhopPayment(payment: WhopPayment): boolean {
  const fullyRefunded =
    payment.auto_refunded === true ||
    (payment.settlement_amount > 0 &&
      (payment.refunded_amount ?? 0) >= payment.settlement_amount);
  const disputed = Boolean(
    payment.disputes?.some(
      (dispute) =>
        !["won", "warning_closed"].includes(dispute.status),
    ),
  );
  const membershipTerminated = ["canceled", "expired"].includes(
    payment.membership?.status ?? "",
  );
  return fullyRefunded || disputed || membershipTerminated;
}

function paymentAmount(payment: WhopPaymentData): {
  amountMinor: number;
  currency: string;
} {
  const currency = payment.settlement_currency?.toUpperCase() ?? "USD";
  const amountMajor =
    typeof payment.settlement_amount === "number" ? payment.settlement_amount : 0;
  const amountMinor =
    amountMajor > 0
      ? isZeroDecimal(currency)
        ? Math.round(amountMajor)
        : Math.round(amountMajor * 100)
      : 0;
  return { amountMinor, currency };
}

async function fulfill(payment: WhopPaymentData): Promise<void> {
  // Webhook deliveries can arrive out of order. Read Whop's canonical payment
  // state FIRST while holding the payment lock. The webhook payload is allowed
  // to omit buyer email and plan, while the canonical payment usually contains
  // both. It also proves that the event still represents collected funds.
  const livePayment = await getWhopSdk().payments.retrieve(payment.id);
  if (isReversedWhopPayment(livePayment)) {
    await revokeWhopPayment(payment.id, "reversed before fulfillment");
    return;
  }
  const canonicalIsPaid =
    livePayment.status === "paid" && Boolean(livePayment.paid_at);
  if (!canonicalIsPaid) {
    await alertUnresolvedWhopPayment(payment.id, [
      "canonical payment is not paid",
    ], livePayment.status);
    throw new Error(
      `Whop payment ${payment.id} is not canonically paid`,
    );
  }

  const planId = livePayment.plan?.id ?? payment.plan?.id;
  const email = (livePayment.user?.email ?? payment.user?.email)
    ?.trim()
    .toLowerCase();
  const unresolved = [
    !planId ? "missing plan id" : null,
    !email ? "missing buyer email" : null,
  ].filter((reason): reason is string => Boolean(reason));
  if (unresolved.length > 0) {
    await alertUnresolvedWhopPayment(
      payment.id,
      unresolved,
      livePayment.status,
    );
    throw new Error(
      `Whop paid payment ${payment.id} is not fulfillable: ${unresolved.join(", ")}`,
    );
  }
  if (!planId || !email) {
    throw new Error(`Whop payment ${payment.id} identity narrowing failed`);
  }

  // Use canonical monetary and identity fields for every durable record and
  // downstream side effect. Event fields are only the fallback for nullable
  // identity fields because the canonical API is the source of truth.
  const canonicalPayment: WhopPaymentData = {
    id: livePayment.id,
    plan: { id: planId },
    user: { email },
    settlement_amount: livePayment.settlement_amount,
    settlement_currency: livePayment.settlement_currency,
  };
  await convertLeadByEmail(email);

  // Enterprise dev-hours are a one-time service purchase, NOT a membership —
  // no tier to grant. Alert the owner so he can reach out and scope the work,
  // and send the buyer a "we'll be in touch" receipt.
  const hourPack = HOUR_PACKAGES.find((p) => p.whopPlanId === planId);
  if (hourPack) {
    await fulfillEnterpriseHours(hourPack.hours, email, canonicalPayment);
    return;
  }

  const tierSlug = tierFromWhopPlan(planId);
  if (!tierSlug) {
    throw new Error(
      `Whop paid event ${payment.id} is not fulfillable: unmapped plan ${planId}`,
    );
  }

  const tier = await db.subscriptionTier.findUnique({
    where: { slug: tierSlug },
    select: { id: true, name: true, permissionLevel: true },
  });
  if (!tier) {
    throw new Error(
      `Whop paid event ${payment.id} is not fulfillable: tier ${tierSlug} does not exist`,
    );
  }

  // Find or provision the buyer's account by email. Whop buyers may never have
  // signed in here — same email lets them log in (OAuth/email) and keep access.
  let user = await db.user.findUnique({
    where: { email },
    select: { id: true, isLifetime: true, discordId: true },
  });
  const isNewAccount = !user;
  if (!user) {
    const created = await db.user.create({
      data: { email, displayName: email.split("@")[0] || "Member" },
      select: { id: true, isLifetime: true, discordId: true },
    });
    user = created;
  }

  const alreadyLifetime = user.isLifetime;

  const floor = await validateLifetimeTierFloor(user.id, tier.id);
  if (!floor.allowed) {
    await notifyOwner({
      kind: "purchase",
      source: "whop_fulfillment_blocked",
      title: "Paid lifetime tier is below current access",
      details: {
        payment: payment.id,
        action: "Refund or fulfill at the buyer's current tier or higher",
      },
      intent: "high",
    });
    throw new Error(
      `paid Whop lifetime tier ${tier.id} is below current entitlement for ${user.id}`,
    );
  }

  // Create the durable revocation target before granting. A retry resumes a
  // pending row; a refund/dispute can flip that same row to refunded, and the
  // conditional completion below cannot overwrite the reversal.
  const whopRef = `whop_${payment.id}`;
  const existingPurchase = await db.purchase.findFirst({
    where: { stripeSessionId: whopRef },
    select: { id: true, status: true },
  });
  if (existingPurchase?.status === "refunded") {
    await revokeWhopPayment(payment.id, "local purchase already reversed");
    return;
  }
  if (existingPurchase?.status === "completed") {
    // Retry the idempotent canonical recompute so a delivery that completed the
    // row but stopped before access/Discord propagation self-heals.
    await grantLifetimeAccess(user.id, tier.id);
    if (user.discordId) {
      const roleSync = await syncUserRolesWithResult(user.id);
      if (!roleSync.ok) {
        throw new Error(
          `Whop role grant failed for ${user.id}: ${roleSync.error ?? "unknown error"}`,
        );
      }
    }
    return;
  }
  if (existingPurchase && existingPurchase.status !== "pending") return;
  const { amountMinor, currency: purchaseCurrency } =
    paymentAmount(canonicalPayment);
  const purchase =
    existingPurchase ??
    (await db.purchase.create({
      data: {
        userId: user.id,
        tierId: tier.id,
        stripeSessionId: whopRef,
        amount: amountMinor,
        currency: purchaseCurrency,
        amountCharged: amountMinor,
        status: "pending",
        grantedAccessJson: JSON.stringify([
          { type: "lifetime", tierId: tier.id },
        ]),
        email,
      },
    }));

  if (
    purchase.status === "pending" &&
    !(await finalizeWhopPurchase(purchase.id, payment.id))
  ) {
    return;
  }

  // Only a completed Purchase participates in the canonical access resolver.
  await grantLifetimeAccess(user.id, tier.id);

  // R4: use the SAME reconciling-cache sync the Stripe lifetime path uses, not a
  // bare assignTierRoles — so discordRolesJson + discordRolesClaimed are written
  // and the app stops nagging "unclaimed" until the next login. grantLifetimeAccess
  // above already set the floor, so activeTierFor resolves the right tier here.
  let whopRoleSync: DiscordRoleSyncResult;
  if (user.discordId) {
    const r = await syncUserRolesWithResult(user.id);
    whopRoleSync = { ok: r.ok, roleIds: r.roleIds, error: r.error };
    if (!r.ok) {
      throw new Error(
        `Whop role grant failed for ${user.id}: ${r.error ?? "unknown error"}`,
      );
    }
  } else {
    whopRoleSync = { ok: false, roleIds: [], error: "no discordId on user" };
  }

  // Compute amount in minor units for the purchase log.
  const whopAmountMajor = typeof canonicalPayment.settlement_amount === "number" ? canonicalPayment.settlement_amount : null;
  const whopCurrency = canonicalPayment.settlement_currency?.toUpperCase() ?? "USD";
  const whopAmountMinor = whopAmountMajor != null
    ? (isZeroDecimal(whopCurrency) ? Math.round(whopAmountMajor) : Math.round(whopAmountMajor * 100))
    : null;

  // Affiliate accrual: a Whop one-time membership purchase by a referred
  // member is a commissionable payment (20% recurring model). Idempotent on
  // the Whop payment id. No-ops when the buyer has no referral attribution
  // (e.g. accounts provisioned by this webhook were never referred).
  await accrueWhopCommission(user.id, canonicalPayment);

  const publicTierName =
    publicOfferNameForLegacyTier(tierSlug) ??
    publicOfferLabelForLegacyPlanLabel(tier.name);

  void logPurchaseToDiscord({
    userId: user.id,
    name: null,
    email,
    discordId: user.discordId ?? null,
    itemLabel: `${publicTierName} Lifetime`,
    tierSlug,
    amountMinor: whopAmountMinor,
    currency: whopCurrency,
    billing: "lifetime",
    provider: "whop",
    roleSync: whopRoleSync,
  });

  // Confirmation email — only on the first grant so webhook retries don't spam.
  if (!alreadyLifetime) {
    try {
      await sendEmail(
        email,
        `Your ${publicTierName} access is live`,
        confirmationHtml(publicTierName, isNewAccount),
      );
    } catch (err) {
      console.error("[whop-webhook] confirmation email failed:", err);
    }
  }

  console.log(
    `[whop-webhook] granted ${tierSlug} to ${email} (payment ${payment.id}, newAccount=${isNewAccount})`,
  );
}

/**
 * Alert the owner without copying buyer PII or provider payloads into the
 * message. Returning 500 after this alert keeps Whop's retry ledger as the
 * durable recovery queue until the canonical identity can be resolved.
 */
async function alertUnresolvedWhopPayment(
  paymentId: string,
  reasons: string[],
  canonicalStatus: string | null,
): Promise<void> {
  await notifyOwner({
    kind: "purchase",
    source: "whop_fulfillment_blocked",
    title: "Whop payment needs manual fulfillment review",
    details: {
      "Payment ID": paymentId,
      "Blocked because": reasons.join(", "),
      "Canonical status": canonicalStatus ?? "missing",
    },
    intent: "high",
  });
}

/**
 * Complete only an unreversed pending fulfillment. If a reversal won the
 * status race, compensate the idempotent grant work before acknowledging.
 */
async function finalizeWhopPurchase(
  purchaseId: string,
  paymentId: string,
): Promise<boolean> {
  const finalized = await db.purchase.updateMany({
    where: { id: purchaseId, status: "pending" },
    data: { status: "completed" },
  });
  if (finalized.count === 1) return true;

  const current = await db.purchase.findUnique({
    where: { id: purchaseId },
    select: { status: true },
  });
  if (current?.status === "completed") return true;

  await revokeWhopPayment(paymentId, "reversed during fulfillment");
  return false;
}

/**
 * Convert Whop's major-unit settlement amount to minor units and accrue.
 * Skips (never guesses) when the payload omits amount or currency.
 */
async function accrueWhopCommission(
  userId: string,
  payment: WhopPaymentData,
): Promise<void> {
  const amountMajor = payment.settlement_amount;
  const currency = payment.settlement_currency?.toUpperCase();
  if (typeof amountMajor !== "number" || amountMajor <= 0 || !currency) return;

  const grossMinor = isZeroDecimal(currency)
    ? Math.round(amountMajor)
    : Math.round(amountMajor * 100);

  await accrueCommissionForPayment({
    userId,
    grossMinor,
    currency,
    chargeId: payment.id,
  });
}

async function fulfillEnterpriseHours(
  hours: number,
  email: string,
  payment: WhopPaymentData,
): Promise<void> {
  const paymentId = payment.id;
  // R12: enterprise dev-hours grants the buyer the highest access (enterprise
  // level) + their Discord roles (Enterprise + Elite via tierRoleIdsFor) — same
  // as the Stripe hours path. Provision the account by email if the buyer never
  // signed in here; floor-only so it never lowers an existing level.
  const existingUser = await db.user.findUnique({
    where: { email },
    select: { id: true, permissionLevel: true, discordId: true },
  });
  const buyer =
    existingUser ??
    (await db.user.create({
      data: { email, displayName: email.split("@")[0] || "Member" },
      select: { id: true, permissionLevel: true, discordId: true },
    }));

  const whopRef = `whop_${paymentId}`;
  const existingPurchase = await db.purchase.findFirst({
    where: { stripeSessionId: whopRef },
    select: { id: true, status: true },
  });
  if (existingPurchase?.status === "refunded") {
    await revokeWhopPayment(paymentId, "local purchase already reversed");
    return;
  }
  if (existingPurchase && existingPurchase.status !== "pending") return;
  const { amountMinor, currency } = paymentAmount(payment);
  const purchase =
    existingPurchase ??
    (await db.purchase.create({
      data: {
        userId: buyer.id,
        stripeSessionId: whopRef,
        amount: amountMinor,
        currency,
        amountCharged: amountMinor,
        status: "pending",
        grantedAccessJson: JSON.stringify([
          { type: "enterprise_hours", hours },
        ]),
        email,
      },
    }));

  const ENTERPRISE_HOURS_LEVEL = 5;
  if ((buyer.permissionLevel ?? 0) < ENTERPRISE_HOURS_LEVEL) {
    await db.user.update({
      where: { id: buyer.id },
      data: { permissionLevel: ENTERPRISE_HOURS_LEVEL },
    });
  }
  let hoursRoleSync: DiscordRoleSyncResult = {
    ok: false,
    roleIds: [],
    error: "no discordId on user",
  };
  if (buyer.discordId) {
    const r = await syncUserRolesWithResult(buyer.id);
    hoursRoleSync = { ok: r.ok, roleIds: r.roleIds, error: r.error };
    if (!r.ok) {
      throw new Error(
        `Whop Enterprise role grant failed for ${buyer.id}: ${r.error ?? "unknown error"}`,
      );
    }
  }

  if (
    purchase.status === "pending" &&
    !(await finalizeWhopPurchase(purchase.id, paymentId))
  ) {
    return;
  }

  // Owner alert — the actionable one. He scopes + schedules the build.
  try {
    await sendEmail(
      ENTERPRISE_NOTIFY_EMAIL,
      `New Enterprise purchase — ${hours} dev hours`,
      `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#101317">
        <h2 style="font-size:18px;margin:0 0 10px">${hours} dev hours purchased</h2>
        <p style="font-size:14px;line-height:1.6;color:#5b6470;margin:0 0 6px">
          Buyer: <strong>${email}</strong>
        </p>
        <p style="font-size:13px;color:#9aa1ab;margin:0">Whop payment ${paymentId}. Reach out to scope the build.</p>
      </div>`,
    );
  } catch (err) {
    console.error("[whop-webhook] owner hours alert failed:", err);
  }

  // Buyer receipt — sets the expectation that this is hands-on, not instant access.
  try {
    await sendEmail(
      email,
      `Your ${hours} dev hours are booked`,
      `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#101317">
        <h2 style="font-size:20px;margin:0 0 12px">Thanks — your ${hours} dev hours are booked</h2>
        <p style="font-size:14px;line-height:1.6;color:#5b6470;margin:0 0 12px">
          Our team will contact you to confirm scope and scheduling. Reply here any time.
        </p>
        <p style="font-size:12px;color:#9aa1ab;margin:18px 0 0">
          FiveMCoach
        </p>
      </div>`,
    );
  } catch (err) {
    console.error("[whop-webhook] buyer hours receipt failed:", err);
  }

  void logPurchaseToDiscord({
    userId: buyer.id,
    name: null,
    email,
    discordId: buyer.discordId,
    itemLabel: `${hours} Enterprise Dev Hours`,
    tierSlug: "enterprise",
    amountMinor,
    currency,
    billing: "one-time",
    provider: "whop",
    roleSync: hoursRoleSync,
  });

  console.log(
    `[whop-webhook] enterprise hours: ${hours}h bought by ${email} (payment ${paymentId})`,
  );
}

function confirmationHtml(tierName: string, isNewAccount: boolean): string {
  const signInLine = isNewAccount
    ? "Sign in with this email (Google, Discord, or GitHub) to open your account."
    : "Sign in to your account to access everything.";
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#101317">
      <h2 style="font-size:20px;margin:0 0 12px">You're in — ${tierName} access is active</h2>
      <p style="font-size:14px;line-height:1.6;color:#5b6470;margin:0 0 12px">
        Your payment went through and your ${tierName} access is now live. ${signInLine}
      </p>
      <a href="${(process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "")}/login"
         style="display:inline-block;background:#0091ff;color:#fff;text-decoration:none;
                font-weight:600;font-size:14px;padding:12px 22px;border-radius:10px">
        Open my account
      </a>
      <p style="font-size:12px;color:#9aa1ab;margin:18px 0 0">
        FiveMCoach · Questions? Reply to this email.
      </p>
    </div>`;
}
