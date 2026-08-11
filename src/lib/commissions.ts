/**
 * Commission ledger accrual — server only.
 *
 * One Commission row per commissionable payment a referred member makes
 * (20% recurring, locked). Called from the Stripe webhook (invoice.paid,
 * lifetime checkout) and the Whop webhook (one-time payment.succeeded).
 *
 * Idempotency: stripeInvoiceId and chargeId are unique columns. A duplicate
 * webhook delivery hits the pre-check or the unique constraint and no-ops.
 */

import { db } from "@/lib/db";
import { AFFILIATE_COMMISSION_RATE } from "@/lib/affiliates";

interface AccrueCommissionArgs {
  userId: string;
  grossMinor: number;
  currency: string;
  stripeInvoiceId?: string | null;
  chargeId?: string | null;
  stripePaymentIntentId?: string | null;
}

interface RefundKeys {
  stripeInvoiceId?: string | null;
  chargeId?: string | null;
  stripePaymentIntentId?: string | null;
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === "P2002"
  );
}

/**
 * Accrue a commission for a payment made by `userId`, if that user was
 * referred. A "pending" referral receiving a real payment is converted by
 * definition, so this also flips status -> "converted" (removes any webhook
 * ordering dependency on checkout.session.completed). No-ops when the user
 * has no referral, the amount is not positive, or the row already exists.
 */
export async function accrueCommissionForPayment(
  args: AccrueCommissionArgs,
): Promise<void> {
  const { userId, grossMinor, currency } = args;
  const stripeInvoiceId = args.stripeInvoiceId ?? null;
  const chargeId = args.chargeId ?? null;

  if (grossMinor <= 0) return;
  if (!stripeInvoiceId && !chargeId) return;

  try {
    const referral = await db.referral.findFirst({
      where: {
        referredUserId: userId,
        status: { in: ["pending", "converted", "active"] },
      },
      select: { id: true, status: true, commissionRate: true },
    });
    if (!referral) return;

    // Pre-check both idempotency keys before insert.
    const existing = await db.commission.findFirst({
      where: {
        OR: [
          ...(stripeInvoiceId ? [{ stripeInvoiceId }] : []),
          ...(chargeId ? [{ chargeId }] : []),
        ],
      },
      select: { id: true },
    });
    if (existing) return;

    if (referral.status === "pending") {
      await db.referral.update({
        where: { id: referral.id },
        data: { status: "converted", convertedAt: new Date() },
      });
    }

    const rate = referral.commissionRate || AFFILIATE_COMMISSION_RATE;
    await db.commission.create({
      data: {
        referralId: referral.id,
        stripeInvoiceId,
        chargeId,
        stripePaymentIntentId: args.stripePaymentIntentId ?? null,
        amountMinor: Math.round(grossMinor * rate),
        currency: currency.toUpperCase(),
        status: "pending",
      },
    });
  } catch (err) {
    // Concurrent duplicate delivery: the unique constraint already holds the
    // truth, swallow it. Anything else is logged — accrual must never break
    // webhook fulfillment.
    if (!isUniqueViolation(err)) {
      console.error("[commissions] accrual failed:", err);
    }
  }
}

/**
 * Mark the commission matching any of the given payment keys as refunded
 * (clawback). Returns true when at least one row was updated.
 */
export async function markCommissionRefunded(
  keys: RefundKeys,
): Promise<boolean> {
  const or = [
    ...(keys.stripeInvoiceId ? [{ stripeInvoiceId: keys.stripeInvoiceId }] : []),
    ...(keys.chargeId ? [{ chargeId: keys.chargeId }] : []),
    ...(keys.stripePaymentIntentId
      ? [{ stripePaymentIntentId: keys.stripePaymentIntentId }]
      : []),
  ];
  if (or.length === 0) return false;

  try {
    const result = await db.commission.updateMany({
      where: { OR: or, status: { not: "refunded" } },
      data: { status: "refunded" },
    });
    return result.count > 0;
  } catch (err) {
    console.error("[commissions] refund clawback failed:", err);
    return false;
  }
}

