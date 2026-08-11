import { db } from "@/lib/db";
import { getStripeInstance } from "@/lib/stripe";
import { logActivity } from "@/lib/activity-log";

// Seat purchasing: extra seats are Stripe line items on the owner's existing
// subscription (30% of the plan price, per the tier's seat prices). The local
// Subscription.seats column is updated immediately after Stripe accepts the
// change; the webhook never writes seats, so there is no clobber risk.

export const MAX_SEATS = 10;

export interface SeatBilling {
  subscriptionId: string;
  stripeSubscriptionId: string | null;
  interval: string; // "monthly" | "quarterly" | "yearly"
  currency: string;
  seats: number;
  tierName: string;
  seatPriceMinor: number | null;
  stripeSeatPriceId: string | null;
}

/** The owner's active subscription + per-seat price for its billing cadence. */
export async function seatBilling(ownerId: string): Promise<SeatBilling | null> {
  const sub = await db.subscription.findFirst({
    where: { userId: ownerId, status: { in: ["active", "trialing"] } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      stripeSubscriptionId: true,
      interval: true,
      currency: true,
      seats: true,
      tier: {
        select: {
          name: true,
          seatPriceMonthly: true,
          seatPriceQuarterly: true,
          seatPriceYearly: true,
          stripeSeatPriceMonthly: true,
          stripeSeatPriceQuarterly: true,
          stripeSeatPriceYearly: true,
        },
      },
    },
  });
  if (!sub) return null;

  const byInterval: Record<string, { amount: number | null; priceId: string | null }> = {
    monthly: { amount: sub.tier.seatPriceMonthly, priceId: sub.tier.stripeSeatPriceMonthly },
    quarterly: { amount: sub.tier.seatPriceQuarterly, priceId: sub.tier.stripeSeatPriceQuarterly },
    yearly: { amount: sub.tier.seatPriceYearly, priceId: sub.tier.stripeSeatPriceYearly },
  };
  const seat = byInterval[sub.interval] ?? { amount: null, priceId: null };

  return {
    subscriptionId: sub.id,
    stripeSubscriptionId: sub.stripeSubscriptionId,
    interval: sub.interval,
    currency: sub.currency,
    seats: sub.seats,
    tierName: sub.tier.name,
    seatPriceMinor: seat.amount,
    stripeSeatPriceId: seat.priceId,
  };
}

export type AddSeatsResult =
  | { ok: true; seats: number }
  | { ok: false; code: "no_subscription" | "seat_price_missing" | "max_seats" | "stripe_error"; error: string };

/**
 * Add `add` seats to the owner's active subscription. Updates (or creates) the
 * seat line item on Stripe with an immediate prorated invoice, then mirrors
 * the new total into Subscription.seats.
 */
export async function addSeats(ownerId: string, add: number): Promise<AddSeatsResult> {
  const billing = await seatBilling(ownerId);
  if (!billing || !billing.stripeSubscriptionId) {
    return {
      ok: false,
      code: "no_subscription",
      error: "No active subscription to add seats to. Contact support if you are on a lifetime plan.",
    };
  }
  if (!billing.stripeSeatPriceId) {
    return { ok: false, code: "seat_price_missing", error: "Seat pricing is not configured for your plan. Contact support." };
  }

  const newSeats = billing.seats + add;
  if (newSeats > MAX_SEATS) {
    return { ok: false, code: "max_seats", error: `Plans support up to ${MAX_SEATS} seats. Contact support for larger teams.` };
  }

  const stripe = getStripeInstance();
  try {
    const stripeSub = await stripe.subscriptions.retrieve(billing.stripeSubscriptionId);
    const seatItem = stripeSub.items.data.find((item) => item.price.id === billing.stripeSeatPriceId);
    const extraSeats = newSeats - 1; // owner occupies seat 1 on the base price

    await stripe.subscriptions.update(billing.stripeSubscriptionId, {
      items: seatItem
        ? [{ id: seatItem.id, quantity: extraSeats }]
        : [{ price: billing.stripeSeatPriceId, quantity: extraSeats }],
      proration_behavior: "always_invoice",
    });
  } catch (err) {
    console.error("addSeats: stripe update failed", err);
    return { ok: false, code: "stripe_error", error: "Could not update your subscription. Try again or contact support." };
  }

  await db.subscription.update({ where: { id: billing.subscriptionId }, data: { seats: newSeats } });
  await logActivity({
    userId: ownerId,
    actorUserId: ownerId,
    type: "plan_change",
    title: `Added ${add} seat${add === 1 ? "" : "s"} (${newSeats} total)`,
    meta: { add, seats: newSeats },
  });

  return { ok: true, seats: newSeats };
}

