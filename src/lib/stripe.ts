import Stripe from "stripe";
import { db } from "@/lib/db";
import { recomputeTeammateAccess, syncTeamAccess } from "@/lib/team";
import { logActivity } from "@/lib/activity-log";
import { reconcileUserRoles } from "@/lib/discord-roles";
import { resolveOwnedPaymentAccess } from "@/lib/payment-access";

// ---------------------------------------------------------------------------
// Stripe singleton (server-side only)
// ---------------------------------------------------------------------------

let stripeInstance: Stripe | null = null;

export function getStripeInstance(): Stripe {
  if (!stripeInstance) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error("STRIPE_SECRET_KEY is not set in environment variables");
    }
    stripeInstance = new Stripe(key, {
      typescript: true,
    });
  }
  return stripeInstance;
}

// ---------------------------------------------------------------------------
// App URL helper
// ---------------------------------------------------------------------------

export function getAppUrl(): string {
  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    "http://localhost:3000"
  );
}

// ---------------------------------------------------------------------------
// Subscription field derivation (shared by billing/intent + webhook)
// ---------------------------------------------------------------------------

export type SubscriptionInterval = "monthly" | "quarterly" | "yearly";

const MIN_SEATS = 1;
const MAX_SEATS = 10;

/**
 * Clamp a raw seat value into the valid 1..10 range. Non-numeric input -> 1.
 */
export function clampSeats(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return MIN_SEATS;
  return Math.max(MIN_SEATS, Math.min(MAX_SEATS, Math.floor(n)));
}

/**
 * Resolve the authoritative seat count for a subscription.
 *
 * Seat extensions ride as a SECOND recurring line item (the main plan item
 * always has quantity 1). The authoritative seat count is therefore
 * `1 + sum(extra-seat-item.quantity)`, so the entitlement self-heals even when
 * metadata.seats is absent or stale. Metadata is used only as a fallback when
 * the subscription carries no extra seat line item.
 */
export function deriveSubscriptionSeats(
  stripeSub: Stripe.Subscription,
  metadataSeats?: string | number | null,
): number {
  const items = stripeSub.items?.data ?? [];
  // The plan item is the recurring item with the largest unit_amount; every
  // other recurring item is a seat extension. We can't always tell which is
  // which by price, so we treat the FIRST item as the plan (matching how
  // billing/intent + checkout build the items array) and sum the rest.
  const extraSeats = items
    .slice(1)
    .reduce((sum, item) => sum + Math.max(0, item.quantity ?? 0), 0);

  if (extraSeats > 0) return clampSeats(1 + extraSeats);
  // No seat extension line — trust metadata if present, else solo.
  if (metadataSeats != null) return clampSeats(metadataSeats);
  return MIN_SEATS;
}

/**
 * Sum the true recurring charge of a subscription in minor units:
 * `Σ (item.price.unit_amount ?? 0) × (item.quantity ?? 1)` across every line
 * item, so multi-seat subscriptions report their full MRR. Falls back to a
 * provided invoice/session total when the per-item amounts can't be summed
 * (e.g. an empty items array).
 *
 * NOTE: historical Subscription rows written before this fix stored only the
 * plan item's unit_amount and understate MRR; they need a one-time backfill
 * (resync each row through syncSubscriptionStatus). Do NOT run that here.
 */
export function sumSubscriptionAmountMinor(
  stripeSub: Stripe.Subscription,
  fallbackTotal?: number | null,
): number {
  const items = stripeSub.items?.data ?? [];
  const summed = items.reduce((total, item) => {
    const unit = item.price?.unit_amount ?? 0;
    const qty = item.quantity ?? 1;
    return total + unit * qty;
  }, 0);
  if (summed > 0) return summed;
  return fallbackTotal ?? 0;
}

/**
 * Normalize an interval string (from metadata or a Stripe price recurring
 * interval) into our canonical SubscriptionInterval, defaulting to "monthly".
 */
export function normalizeSubscriptionInterval(
  raw: string | null | undefined,
): SubscriptionInterval {
  switch (raw) {
    case "yearly":
    case "year":
      return "yearly";
    case "quarterly":
      return "quarterly";
    case "monthly":
    case "month":
      return "monthly";
    default:
      return "monthly";
  }
}

export interface DerivedSubscriptionFields {
  status: string;
  interval: SubscriptionInterval;
  currency: string;
  amountMinor: number;
  seats: number;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
}

/**
 * Derive every locally-stored Subscription field from a Stripe subscription
 * object plus the metadata our checkout paths set. Single source of truth so
 * the billing/intent write and the webhook write agree exactly.
 */
export function deriveSubscriptionFields(
  stripeSub: Stripe.Subscription,
  opts: {
    interval?: string | null;
    metadataSeats?: string | number | null;
    fallbackCurrency?: string | null;
    fallbackTotal?: number | null;
  } = {},
): DerivedSubscriptionFields {
  const firstItem = stripeSub.items?.data?.[0];
  const interval = normalizeSubscriptionInterval(
    opts.interval ?? firstItem?.price.recurring?.interval ?? null,
  );
  const currency = (
    firstItem?.price.currency ??
    opts.fallbackCurrency ??
    "usd"
  ).toUpperCase();

  return {
    status: stripeSub.status,
    interval,
    currency,
    amountMinor: sumSubscriptionAmountMinor(stripeSub, opts.fallbackTotal),
    seats: deriveSubscriptionSeats(stripeSub, opts.metadataSeats),
    currentPeriodStart: firstItem
      ? new Date(firstItem.current_period_start * 1000)
      : null,
    currentPeriodEnd: firstItem
      ? new Date(firstItem.current_period_end * 1000)
      : null,
    cancelAtPeriodEnd: stripeSub.cancel_at_period_end,
  };
}

export interface UpsertSubscriptionResult {
  /** The subscription row id after the upsert. */
  id: string;
  /** True when this call moved the row INTO an active/trialing state from a
   *  non-active state (or created it directly active). Callers gate one-time
   *  side effects (welcome email, notifications, order bumps) on this. */
  activatedNow: boolean;
}

/**
 * Idempotently create or update the local Subscription row for a Stripe
 * subscription, keyed on stripeSubscriptionId. Writes all derived fields and
 * grants/revokes access based on status. Safe to call from BOTH the
 * billing/intent resilience write and the webhook — the @unique constraint on
 * stripeSubscriptionId makes the upsert race-safe, and access grants are
 * themselves idempotent (grantSubscriptionAccess only upgrades).
 *
 * Returns whether the row transitioned into an active/trialing state on THIS
 * call so the caller can fire one-time fulfillment exactly once.
 */
export async function upsertSubscriptionRecord(args: {
  userId: string;
  tierId: string;
  stripeSubscriptionId: string;
  stripeSub: Stripe.Subscription;
  interval?: string | null;
  metadataSeats?: string | number | null;
  fallbackCurrency?: string | null;
  fallbackTotal?: number | null;
}): Promise<UpsertSubscriptionResult> {
  const {
    userId,
    tierId,
    stripeSubscriptionId,
    stripeSub,
    interval,
    metadataSeats,
    fallbackCurrency,
    fallbackTotal,
  } = args;

  const fields = deriveSubscriptionFields(stripeSub, {
    interval,
    metadataSeats,
    fallbackCurrency,
    fallbackTotal,
  });

  const existing = await db.subscription.findUnique({
    where: { stripeSubscriptionId },
    select: { id: true, status: true },
  });

  const wasActive = existing
    ? ["active", "trialing"].includes(existing.status)
    : false;
  const isActive = ["active", "trialing"].includes(fields.status);

  const row = await db.subscription.upsert({
    where: { stripeSubscriptionId },
    create: {
      userId,
      tierId,
      stripeSubscriptionId,
      status: fields.status,
      interval: fields.interval,
      currency: fields.currency,
      amountMinor: fields.amountMinor,
      seats: fields.seats,
      currentPeriodStart: fields.currentPeriodStart,
      currentPeriodEnd: fields.currentPeriodEnd,
      cancelAtPeriodEnd: fields.cancelAtPeriodEnd,
    },
    update: {
      status: fields.status,
      interval: fields.interval,
      currency: fields.currency,
      amountMinor: fields.amountMinor,
      seats: fields.seats,
      currentPeriodStart: fields.currentPeriodStart,
      currentPeriodEnd: fields.currentPeriodEnd,
      cancelAtPeriodEnd: fields.cancelAtPeriodEnd,
    },
    select: { id: true },
  });

  // Access follows status. grantSubscriptionAccess only upgrades and is
  // idempotent, so calling it on every active sync is safe; revoke on
  // terminal states mirrors syncSubscriptionStatus.
  if (isActive) {
    await grantSubscriptionAccess(userId, tierId);
  } else if (["canceled", "unpaid"].includes(fields.status)) {
    await revokeSubscriptionAccess(userId);
  }

  return { id: row.id, activatedNow: isActive && !wasActive };
}

// ---------------------------------------------------------------------------
// Customer management
// ---------------------------------------------------------------------------

/**
 * Find or create a Stripe customer for the given user.
 * Persists `stripeCustomerId` on the User record.
 */
/**
 * Stripe pins a customer to ONE currency the moment any subscription,
 * invoice, discount, or quote exists. After that, creating anything in a
 * different currency throws ("cannot combine currencies on a single
 * customer"). Geo/cookie currency detection must yield to this value.
 * Returns the pinned currency uppercase, or null while still unpinned.
 */
export async function getCustomerPinnedCurrency(
  customerId: string,
  userId?: string,
): Promise<string | null> {
  const stripe = getStripeInstance();
  try {
    const customer = await stripe.customers.retrieve(customerId);
    if (!customer.deleted) {
      const currency = customer.currency;
      if (currency) return currency.toUpperCase();
    }
  } catch {
    // Unreachable customer: fall through to the local signal.
  }
  // customer.currency only sets at the first finalized invoice, but Stripe
  // also pins via subscriptions/schedules/discounts/quotes. Our local
  // subscription rows record the charge currency, so use the latest one.
  if (userId) {
    const sub = await db.subscription.findFirst({
      where: { userId, currency: { not: "" } },
      orderBy: { createdAt: "desc" },
      select: { currency: true },
    });
    if (sub?.currency) return sub.currency.toUpperCase();
  }
  return null;
}

export async function getOrCreateCustomer(
  userId: string,
  email: string,
  name?: string,
): Promise<string> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });

  if (user?.stripeCustomerId) {
    return user.stripeCustomerId;
  }

  const stripe = getStripeInstance();

  // Check if a customer already exists with this email to avoid duplicates
  const existing = await stripe.customers.list({ email, limit: 1 });
  let customerId: string;

  const candidate = existing.data[0];
  const candidateOwner = candidate?.metadata?.userId;
  // R13: only ADOPT an existing Stripe customer when it is unowned or already
  // ours. Adopting one whose metadata.userId is a DIFFERENT local user would
  // overwrite that link and attach this user's charges + pinned currency to the
  // wrong account. (Reachable only under email drift; email is @unique today,
  // so the common path is safe — this just refuses the dangerous edge.)
  if (candidate && (!candidateOwner || candidateOwner === userId)) {
    customerId = candidate.id;
    await stripe.customers.update(customerId, {
      metadata: { userId },
      ...(name ? { name } : {}),
    });
  } else {
    if (candidate) {
      console.warn(
        `[stripe] email ${email} maps to customer ${candidate.id} owned by user ${candidateOwner}, not ${userId} — creating a fresh customer`,
      );
    }
    const customer = await stripe.customers.create({
      email,
      name: name ?? undefined,
      metadata: { userId },
    });
    customerId = customer.id;
  }

  await db.user.update({
    where: { id: userId },
    data: { stripeCustomerId: customerId },
  });

  return customerId;
}

// ---------------------------------------------------------------------------
// Subscription status sync
// ---------------------------------------------------------------------------

/**
 * Read the current state of a Stripe subscription and update the local
 * Subscription record accordingly.
 */
export async function syncSubscriptionStatus(
  stripeSubscriptionId: string,
): Promise<void> {
  const stripe = getStripeInstance();
  const stripeSub = await stripe.subscriptions.retrieve(stripeSubscriptionId);

  const localSub = await db.subscription.findUnique({
    where: { stripeSubscriptionId },
  });

  if (!localSub) {
    console.warn(
      `syncSubscriptionStatus: no local subscription for ${stripeSubscriptionId}`,
    );
    return;
  }

  // In Stripe v20+, period dates live on subscription items
  const firstItem = stripeSub.items.data[0];

  // Refresh amountMinor + currency + seats from the live items so tier swaps
  // and seat quantity changes (Customer Portal or proration) keep MRR and the
  // seat entitlement accurate — they previously drifted because this handler
  // never re-summed the line items.
  const refreshedCurrency = (
    firstItem?.price.currency ?? localSub.currency
  ).toUpperCase();
  const refreshedAmountMinor = sumSubscriptionAmountMinor(
    stripeSub,
    localSub.amountMinor,
  );
  const refreshedSeats = deriveSubscriptionSeats(stripeSub, localSub.seats);

  await db.subscription.update({
    where: { id: localSub.id },
    data: {
      status: stripeSub.status,
      currency: refreshedCurrency,
      amountMinor: refreshedAmountMinor,
      seats: refreshedSeats,
      currentPeriodStart: firstItem
        ? new Date(firstItem.current_period_start * 1000)
        : null,
      currentPeriodEnd: firstItem
        ? new Date(firstItem.current_period_end * 1000)
        : null,
      cancelAtPeriodEnd: stripeSub.cancel_at_period_end,
      canceledAt: stripeSub.canceled_at
        ? new Date(stripeSub.canceled_at * 1000)
        : null,
    },
  });

  // Sync access based on status
  if (["active", "trialing"].includes(stripeSub.status)) {
    await grantSubscriptionAccess(localSub.userId, localSub.tierId);
  } else if (["canceled", "unpaid"].includes(stripeSub.status)) {
    await revokeSubscriptionAccess(localSub.userId);
  }
}

export interface PendingTierChangeResult {
  finalized: boolean;
  userId?: string;
  tierId?: string;
  direction?: "upgrade" | "downgrade" | "same";
}

/**
 * Apply a tier change only after Stripe has committed the pending update.
 *
 * `payment_behavior=pending_if_incomplete` keeps the paid price off the live
 * subscription while its proration invoice is unpaid. The route records the
 * intended tier in Stripe metadata, but this function refuses to trust that
 * metadata unless all of the following are true:
 *  - Stripe has no remaining pending update,
 *  - the subscription is active/trialing,
 *  - the live item now contains the exact target price,
 *  - the local subscription and target tier belong to the recorded user.
 *
 * That makes both the synchronous API response and webhook retries fail closed:
 * an incomplete/failed payment never raises local access. Recomputing from all
 * durable sources also makes a legitimate downgrade take effect without
 * erasing lifetime, product, or active team-seat access.
 */
export async function finalizePaidPendingTierChange(
  stripeSub: Stripe.Subscription,
): Promise<PendingTierChangeResult> {
  const metadata = stripeSub.metadata ?? {};
  const targetTierId = metadata.pendingTierId;
  const targetPriceId = metadata.pendingTierPriceId;
  const targetInterval = metadata.pendingTierInterval;
  const expectedUserId = metadata.userId;

  if (!targetTierId || !targetPriceId || !expectedUserId) {
    return { finalized: false };
  }
  if (stripeSub.pending_update) return { finalized: false };
  if (!["active", "trialing"].includes(stripeSub.status)) {
    return { finalized: false };
  }
  if (!stripeSub.items.data.some((item) => item.price.id === targetPriceId)) {
    return { finalized: false };
  }

  const [localSub, targetTier] = await Promise.all([
    db.subscription.findUnique({
      where: { stripeSubscriptionId: stripeSub.id },
      include: { tier: { select: { permissionLevel: true } } },
    }),
    db.subscriptionTier.findUnique({
      where: { id: targetTierId },
      select: { id: true, isActive: true, permissionLevel: true },
    }),
  ]);

  if (
    !localSub ||
    localSub.userId !== expectedUserId ||
    !targetTier?.isActive
  ) {
    return { finalized: false };
  }

  const direction =
    targetTier.permissionLevel > localSub.tier.permissionLevel
      ? "upgrade"
      : targetTier.permissionLevel < localSub.tier.permissionLevel
        ? "downgrade"
        : "same";
  const interval = ["monthly", "quarterly", "yearly"].includes(
    targetInterval,
  )
    ? targetInterval
    : localSub.interval;

  if (localSub.tierId !== targetTier.id || localSub.interval !== interval) {
    await db.subscription.update({
      where: { id: localSub.id },
      data: { tierId: targetTier.id, interval },
    });
  }

  // Always reconcile, even on a webhook retry where the local row already
  // changed. A process may have stopped after the DB write but before access
  // and Discord were recomputed; retries must heal that partial finalization.
  await recomputeTeammateAccess(localSub.userId);
  await syncTeamAccess(localSub.userId).catch(() => {});
  await reconcileUserRoles(localSub.userId).catch(() => {});

  // Metadata cleanup is best-effort and idempotent. Local entitlement already
  // reflects a verified live Stripe price, so a transient cleanup failure must
  // not turn a paid change into an API/webhook failure.
  void getStripeInstance()
    .subscriptions.update(stripeSub.id, {
      metadata: {
        tierId: targetTier.id,
        interval,
        pendingTierId: "",
        pendingTierPriceId: "",
        pendingTierInterval: "",
      },
    })
    .catch((error) =>
      console.error("[stripe] pending tier metadata cleanup failed:", error),
    );

  return {
    finalized: true,
    userId: localSub.userId,
    tierId: targetTier.id,
    direction,
  };
}

// ---------------------------------------------------------------------------
// Access management
// ---------------------------------------------------------------------------

/**
 * Grant subscription access by updating the user's permissionLevel
 * to match the subscription tier's level.
 */
export async function grantSubscriptionAccess(
  userId: string,
  tierId: string,
): Promise<void> {
  const tier = await db.subscriptionTier.findUnique({
    where: { id: tierId },
    select: { permissionLevel: true },
  });

  if (!tier) {
    console.error(`grantSubscriptionAccess: tier ${tierId} not found`);
    return;
  }

  // Only upgrade, never downgrade (user may have higher access from another source)
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { permissionLevel: true },
  });

  if (!user) return;

  if (tier.permissionLevel > user.permissionLevel) {
    await db.user.update({
      where: { id: userId },
      data: { permissionLevel: tier.permissionLevel },
    });
    await logActivity({ userId, type: "access_grant", title: `Access granted (level ${tier.permissionLevel})`, meta: { tierId, level: tier.permissionLevel } });
  }
  // Owner level may have changed -> re-derive any teammates on their seats.
  await syncTeamAccess(userId).catch(() => {});
}

/**
 * Recompute access after a subscription stops. Other subscriptions, completed
 * product grants, lifetime purchases, and active team seats remain intact.
 */
export async function revokeSubscriptionAccess(
  userId: string,
): Promise<void> {
  await recomputeTeammateAccess(userId);
  await logActivity({ userId, type: "access_revoke", title: "Subscription access revoked" });
  // Owner downgraded/canceled -> teammates lose inherited access.
  await syncTeamAccess(userId).catch(() => {});
}

// ---------------------------------------------------------------------------
// Lifetime purchase handling
// ---------------------------------------------------------------------------

/**
 * Grant lifetime access to a user without lowering another valid access source,
 * then cancel existing recurring subscriptions.
 */
export async function grantLifetimeAccess(
  userId: string,
  tierId: string,
): Promise<void> {
  const tier = await db.subscriptionTier.findUnique({
    where: { id: tierId },
    select: { permissionLevel: true },
  });

  if (!tier) {
    console.error(`grantLifetimeAccess: tier ${tierId} not found`);
    return;
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { permissionLevel: true },
  });
  if (!user) return;

  // A lifetime purchase must not erase access from another, higher source.
  await db.user.update({
    where: { id: userId },
    data: {
      isLifetime: true,
      permissionLevel: Math.max(user.permissionLevel, tier.permissionLevel),
    },
  });
  await logActivity({ userId, type: "plan_change", title: `Lifetime access granted (level ${tier.permissionLevel})`, meta: { tierId, level: tier.permissionLevel } });

  // Cancel any existing subscriptions in Stripe
  const activeSubscriptions = await db.subscription.findMany({
    where: {
      userId,
      status: { in: ["active", "trialing"] },
    },
  });

  const stripe = getStripeInstance();

  for (const sub of activeSubscriptions) {
    if (sub.stripeSubscriptionId) {
      try {
        await stripe.subscriptions.cancel(sub.stripeSubscriptionId);
      } catch (err) {
        console.error(`Failed to cancel subscription ${sub.stripeSubscriptionId}:`, err);
      }
    }

    await db.subscription.update({
      where: { id: sub.id },
      data: { status: "canceled", canceledAt: new Date() },
    });
  }
  await recomputeTeammateAccess(userId).catch(() => {});
  // Lifetime owner -> re-derive teammates on their seats.
  await syncTeamAccess(userId).catch(() => {});
}

/**
 * A one-time lifetime purchase may replace and cancel recurring access, so it
 * must never be cheaper than the buyer's current durable paid entitlement.
 * Team-inherited access is intentionally excluded; active subscriptions,
 * completed lifetime/product purchases, and legacy lifetime floors are not.
 */
export async function validateLifetimeTierFloor(
  userId: string,
  targetTierId: string,
): Promise<{
  allowed: boolean;
  targetPermissionLevel: number | null;
  ownedPermissionLevel: number;
}> {
  const [targetTier, owned] = await Promise.all([
    db.subscriptionTier.findUnique({
      where: { id: targetTierId },
      select: { isActive: true, permissionLevel: true },
    }),
    resolveOwnedPaymentAccess(userId),
  ]);
  const targetPermissionLevel = targetTier?.isActive
    ? targetTier.permissionLevel
    : null;
  return {
    allowed:
      targetPermissionLevel != null &&
      targetPermissionLevel >= owned.permissionLevel,
    targetPermissionLevel,
    ownedPermissionLevel: owned.permissionLevel,
  };
}

/**
 * Check if a user has active access (either lifetime or active subscription).
 */
export async function hasActiveAccess(userId: string): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { isLifetime: true },
  });

  if (user?.isLifetime) return true;

  const activeSub = await db.subscription.findFirst({
    where: {
      userId,
      status: { in: ["active", "trialing"] },
    },
  });

  return Boolean(activeSub);
}
