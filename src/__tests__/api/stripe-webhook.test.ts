/**
 * Integration tests: Stripe webhook handling
 *
 * Tests POST /api/webhooks/stripe for all critical subscription events.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import Stripe from "stripe";
import type { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// Mock dependencies
// ---------------------------------------------------------------------------

const mockDb = {
  subscription: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    findFirst: vi.fn(),
  },
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  purchase: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  subscriptionTier: {
    findUnique: vi.fn(),
  },
  product: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  accessGrant: {
    findFirst: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
  serviceTicket: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  teamMembership: {
    findMany: vi.fn(),
    update: vi.fn(),
  },
  abandonedCart: {
    updateMany: vi.fn(),
  },
  referral: {
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  commission: {
    findFirst: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
  emailLog: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  // Advisory-lock query used for cross-delivery idempotency.
  $queryRaw: vi.fn(async () => [{ locked: 1 }]),
  // Interactive transaction that pins the advisory lock to one connection. The
  // handler dispatch runs inside; pass mockDb as the tx so tx.$queryRaw resolves
  // the lock and the handler's global-db queries hit the same mocks.
  $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(mockDb)),
};

vi.mock("@/lib/db", () => ({ db: mockDb }));

const mockStripe = {
  webhooks: {
    constructEvent: vi.fn(),
  },
  subscriptions: {
    retrieve: vi.fn(),
    update: vi.fn(),
    cancel: vi.fn(),
  },
  checkout: {
    sessions: { retrieve: vi.fn() },
  },
  paymentIntents: {
    retrieve: vi.fn(),
  },
  charges: {
    retrieve: vi.fn(),
  },
  invoices: {
    retrieve: vi.fn(),
  },
  invoicePayments: {
    list: vi.fn(),
  },
  prices: {
    retrieve: vi.fn(),
  },
};

const mockCampaignSend = vi.fn();
const mockSendGuestSetPasswordAfterPurchase = vi.fn();

const mockFinalizePaidPendingTierChange = vi.fn(async () => ({
  finalized: false,
}));
const mockValidateLifetimeTierFloor = vi.fn(async () => ({
  allowed: true,
  targetPermissionLevel: 2,
  ownedPermissionLevel: 0,
}));

vi.mock("@/lib/stripe", () => ({
  getStripeInstance: vi.fn(() => mockStripe),
  syncSubscriptionStatus: vi.fn(),
  grantSubscriptionAccess: vi.fn(),
  revokeSubscriptionAccess: vi.fn(),
  grantLifetimeAccess: vi.fn(),
  // Idempotent provisioning helper the webhook delegates to. Default returns
  // activatedNow:false so provisionSubscription returns right after the upsert
  // (no downstream role/email side effects to mock).
  upsertSubscriptionRecord: vi.fn(async () => ({ id: "sub-local-1", activatedNow: false })),
  finalizePaidPendingTierChange: mockFinalizePaidPendingTierChange,
  validateLifetimeTierFloor: mockValidateLifetimeTierFloor,
}));

vi.mock("@/lib/notify", () => ({ notify: vi.fn() }));
vi.mock("@/lib/email/sender", () => ({
  EmailSender: { send: mockCampaignSend },
}));
vi.mock("@/lib/guest-checkout", () => ({
  sendGuestSetPasswordAfterPurchase: mockSendGuestSetPasswordAfterPurchase,
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeStripeWebhookRequest(payload: string, signature = "test-sig"): NextRequest {
  return new Request("http://localhost:3000/api/webhooks/stripe", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "stripe-signature": signature,
    },
    body: payload,
  }) as unknown as NextRequest;
}

function buildStripeEvent(
  type: string,
  data: Record<string, unknown>,
): Stripe.Event {
  return {
    id: `evt_${Math.random().toString(36).slice(2)}`,
    type,
    object: "event",
    api_version: "2024-06-20",
    created: Math.floor(Date.now() / 1000),
    data: { object: data },
    livemode: false,
    pending_webhooks: 0,
    request: null,
  } as unknown as Stripe.Event;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("POST /api/webhooks/stripe", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFinalizePaidPendingTierChange.mockResolvedValue({ finalized: false });
    mockValidateLifetimeTierFloor.mockResolvedValue({
      allowed: true,
      targetPermissionLevel: 2,
      ownedPermissionLevel: 0,
    });
    mockDb.subscription.create.mockResolvedValue({});
    mockDb.subscription.update.mockResolvedValue({});
    mockDb.subscription.updateMany.mockResolvedValue({});
    mockDb.subscription.findMany.mockResolvedValue([]);
    mockDb.subscriptionTier.findUnique.mockResolvedValue({ id: "tier-1", name: "Builder" });
    mockDb.user.findUnique.mockResolvedValue({ id: "user-1", permissionLevel: 0 });
    mockDb.user.update.mockResolvedValue({});
    mockDb.purchase.findMany.mockResolvedValue([]);
    mockDb.purchase.findUnique.mockResolvedValue({ status: "completed" });
    mockDb.purchase.update.mockResolvedValue({});
    mockDb.purchase.updateMany.mockResolvedValue({ count: 1 });
    mockDb.purchase.create.mockResolvedValue({ id: "pur-new" });
    mockDb.product.findMany.mockResolvedValue([]);
    mockDb.serviceTicket.findUnique.mockResolvedValue(null);
    mockDb.serviceTicket.update.mockResolvedValue({});
    mockDb.teamMembership.findMany.mockResolvedValue([]);
    mockDb.teamMembership.update.mockResolvedValue({});
    mockDb.accessGrant.findFirst.mockResolvedValue(null);
    mockDb.accessGrant.updateMany.mockResolvedValue({ count: 0 });
    mockDb.referral.findFirst.mockResolvedValue(null);
    mockDb.referral.update.mockResolvedValue({});
    mockDb.commission.findFirst.mockResolvedValue(null);
    mockDb.commission.create.mockResolvedValue({});
    mockDb.commission.updateMany.mockResolvedValue({ count: 0 });
    mockDb.emailLog.findUnique.mockResolvedValue(null);
    mockDb.emailLog.create.mockResolvedValue({});
    mockDb.$queryRaw.mockResolvedValue([{ locked: 1 }]);
    mockDb.$transaction.mockImplementation(
      async (fn: (tx: unknown) => Promise<unknown>) => fn(mockDb),
    );
    mockStripe.paymentIntents.retrieve.mockResolvedValue({
      status: "succeeded",
      latest_charge: {
        refunded: false,
        disputed: false,
        amount: 10_000,
        amount_refunded: 0,
      },
    });
    mockStripe.invoicePayments.list.mockResolvedValue({ data: [] });
    mockStripe.prices.retrieve.mockResolvedValue({
      currency: "eur",
      unit_amount: 39_900,
      currency_options: {},
    });
    mockCampaignSend.mockResolvedValue({ success: true });
  });

  it("returns 400 when stripe-signature header is missing", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const req = new Request("http://localhost:3000/api/webhooks/stripe", {
      method: "POST",
      body: "{}",
    }) as unknown as NextRequest;
    const res = await POST(req);
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/stripe-signature/i);
  });

  it("returns 400 when signature verification fails", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    mockStripe.webhooks.constructEvent.mockImplementation(() => {
      throw new Error("No signatures found matching the expected signature");
    });

    const res = await POST(makeStripeWebhookRequest("{}", "bad-sig"));
    expect(res.status).toBe(400);
  });

  it("emits only PostgreSQL transaction-scoped advisory-lock SQL", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("customer.created", { id: "cus_sql_dialect" }),
    );

    const response = await POST(makeStripeWebhookRequest("{}"));

    expect(response.status).toBe(200);
    const sql = (mockDb.$queryRaw.mock.calls as unknown as Array<[readonly string[]]>)
      .map(([strings]) => Array.from(strings as readonly string[]).join("?"))
      .join("\n");
    expect(sql).toContain("pg_advisory_xact_lock");
    expect(sql).not.toMatch(/GET_LOCK|RELEASE_LOCK/i);
  });

  // -------------------------------------------------------------------------
  // checkout.session.completed — subscription
  // -------------------------------------------------------------------------

  it("provisions subscription on checkout.session.completed (subscription mode)", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { upsertSubscriptionRecord } = await import("@/lib/stripe");

    const session = {
      id: "cs_test_123",
      mode: "subscription",
      status: "complete",
      subscription: "sub_abc123",
      metadata: {
        userId: "user-1",
        tierId: "tier-1",
        tierSlug: "pro",
        billing: "monthly",
      },
      customer_details: { email: "test@example.com" },
      amount_total: 3499,
    };

    const stripeSub = {
      id: "sub_abc123",
      status: "active",
      cancel_at_period_end: false,
      items: {
        data: [{
          current_period_start: Math.floor(Date.now() / 1000),
          current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400,
          price: { currency: "usd", unit_amount: 3499, recurring: { interval: "month" } },
        }],
      },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("checkout.session.completed", session),
    );
    mockStripe.subscriptions.retrieve.mockResolvedValue(stripeSub);
    mockDb.subscription.findUnique.mockResolvedValue(null); // No existing sub

    const res = await POST(makeStripeWebhookRequest(JSON.stringify(session)));
    expect(res.status).toBe(200);

    // Provisioning is delegated to the idempotent upsertSubscriptionRecord
    // (which writes the row + grants access internally); the route no longer
    // calls db.subscription.create / grantSubscriptionAccess directly.
    expect(upsertSubscriptionRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        tierId: "tier-1",
        stripeSubscriptionId: "sub_abc123",
      }),
    );
    expect(mockDb.subscription.create).not.toHaveBeenCalled();
  });

  it("is idempotent — delegates duplicate subscription to the upsert", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { upsertSubscriptionRecord } = await import("@/lib/stripe");

    const session = {
      id: "cs_test_123",
      mode: "subscription",
      subscription: "sub_existing",
      metadata: { userId: "user-1", tierId: "tier-1", tierSlug: "pro", billing: "monthly" },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("checkout.session.completed", session),
    );
    mockStripe.subscriptions.retrieve.mockResolvedValue({ id: "sub_existing", status: "active", items: { data: [] } });
    // Subscription already exists
    mockDb.subscription.findUnique.mockResolvedValue({ id: "sub-local-1", stripeSubscriptionId: "sub_existing" });

    const res = await POST(makeStripeWebhookRequest(JSON.stringify(session)));
    expect(res.status).toBe(200);
    // Idempotency now lives in upsertSubscriptionRecord (a race-safe upsert keyed
    // on stripeSubscriptionId); the route always delegates to it and never calls
    // db.subscription.create directly, so a duplicate event can't double-create.
    expect(upsertSubscriptionRecord).toHaveBeenCalledWith(
      expect.objectContaining({ stripeSubscriptionId: "sub_existing" }),
    );
    expect(mockDb.subscription.create).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // checkout.session.completed — lifetime
  // -------------------------------------------------------------------------

  it("grants lifetime access on checkout.session.completed (lifetime mode)", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { grantLifetimeAccess } = await import("@/lib/stripe");

    const session = {
      id: "cs_lifetime_1",
      mode: "payment",
      status: "complete",
      payment_intent: "pi_lifetime_1",
      metadata: {
        userId: "user-1",
        tierId: "tier-1",
        tierSlug: "pro",
        billing: "lifetime",
      },
      customer_details: { email: "test@example.com" },
      amount_total: 24999,
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("checkout.session.completed", session),
    );
    mockDb.purchase.findFirst.mockResolvedValue(null); // No existing purchase
    mockDb.purchase.create.mockResolvedValue({ id: "pur-lifetime-1" });

    const res = await POST(makeStripeWebhookRequest(JSON.stringify(session)));
    expect(res.status).toBe(200);

    // Paid-but-unfulfilled fix: the row is created "pending" and only flipped to
    // "completed" after every grant/role side effect ran.
    expect(mockDb.purchase.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "user-1",
          status: "pending",
        }),
      }),
    );
    expect(grantLifetimeAccess).toHaveBeenCalledWith("user-1", "tier-1");
    expect(mockDb.purchase.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pur-lifetime-1", status: "pending" },
        data: { status: "completed" },
      }),
    );
  });

  it("does not fulfill a tier upgrade when its credited Whop purchase was reversed before the webhook claim", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { grantLifetimeAccess } = await import("@/lib/stripe");

    const sourcePurchase = {
      id: "pur-whop-source",
      userId: "user-1",
      status: "completed",
      stripeSessionId: "whop_pay-source",
      grantedAccessJson: JSON.stringify([
        { type: "lifetime", tierId: "tier-pro" },
      ]),
    };
    const upgradePurchase = {
      id: "pur-upgrade-delta",
      userId: "user-1",
      tierId: "tier-elite",
      status: "pending",
      upgradeFromPurchaseId: sourcePurchase.id,
      grantedAccessJson: JSON.stringify([
        { type: "lifetime", tierId: "tier-elite" },
      ]),
    };
    const session = {
      id: "cs_upgrade_after_whop_refund",
      mode: "payment",
      status: "complete",
      payment_intent: "pi_upgrade_after_whop_refund",
      metadata: {
        userId: "user-1",
        tierId: "tier-elite",
        tierSlug: "elite",
        billing: "lifetime",
        kind: "tier_upgrade",
        fromPurchaseId: sourcePurchase.id,
      },
      customer_details: { email: "buyer@example.test" },
      currency: "usd",
      amount_total: 15_000,
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("checkout.session.completed", session),
    );
    mockDb.purchase.findFirst.mockResolvedValue(null);
    mockDb.purchase.create.mockResolvedValue(upgradePurchase);
    // The wrapper first identifies the Whop payment so it can share that
    // provider's lock. Once inside the lock, the conditional source claim loses
    // because a refund/dispute changed the source to refunded in between.
    mockDb.purchase.findUnique
      .mockResolvedValueOnce(sourcePurchase)
      .mockResolvedValueOnce({ ...sourcePurchase, status: "refunded" });
    mockDb.purchase.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });

    const response = await POST(
      makeStripeWebhookRequest(JSON.stringify(session)),
    );

    expect(response.status).toBe(200);
    expect(mockDb.purchase.updateMany).toHaveBeenCalledWith({
      where: {
        id: sourcePurchase.id,
        userId: "user-1",
        status: "completed",
        grantedAccessJson: { contains: '"lifetime"' },
      },
      data: { status: "superseded" },
    });
    expect(mockDb.purchase.updateMany).toHaveBeenCalledWith({
      where: { id: upgradePurchase.id, status: "pending" },
      data: { status: "refunded" },
    });
    expect(grantLifetimeAccess).not.toHaveBeenCalled();
  });

  it("resumes a pending Whop-backed tier upgrade after its own source claim", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { grantLifetimeAccess } = await import("@/lib/stripe");

    const sourcePurchase = {
      id: "pur-whop-claimed",
      userId: "user-1",
      status: "superseded",
      stripeSessionId: "whop_pay-claimed",
      grantedAccessJson: JSON.stringify([{ type: "lifetime" }]),
    };
    const pendingUpgrade = {
      id: "pur-upgrade-pending",
      userId: "user-1",
      tierId: "tier-elite",
      status: "pending",
      upgradeFromPurchaseId: sourcePurchase.id,
      grantedAccessJson: JSON.stringify([
        { type: "lifetime", tierId: "tier-elite" },
      ]),
    };
    const session = {
      id: "cs_upgrade_pending_resume",
      mode: "payment",
      status: "complete",
      payment_intent: "pi_upgrade_pending_resume",
      metadata: {
        userId: "user-1",
        tierId: "tier-elite",
        billing: "lifetime",
        kind: "tier_upgrade",
        fromPurchaseId: sourcePurchase.id,
      },
      currency: "usd",
      amount_total: 15_000,
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("checkout.session.completed", session),
    );
    mockDb.purchase.findFirst.mockResolvedValue(pendingUpgrade);
    mockDb.purchase.findUnique
      .mockResolvedValueOnce(sourcePurchase)
      .mockResolvedValueOnce(sourcePurchase);
    mockDb.purchase.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });

    const response = await POST(
      makeStripeWebhookRequest(JSON.stringify(session)),
    );

    expect(response.status).toBe(200);
    expect(mockDb.purchase.create).not.toHaveBeenCalled();
    expect(grantLifetimeAccess).toHaveBeenCalledWith("user-1", "tier-elite");
    expect(mockDb.purchase.updateMany).toHaveBeenLastCalledWith({
      where: { id: pendingUpgrade.id, status: "pending" },
      data: { status: "completed" },
    });
    expect(mockDb.purchase.updateMany).not.toHaveBeenCalledWith({
      where: { id: pendingUpgrade.id, status: "pending" },
      data: { status: "refunded" },
    });
  });

  // -------------------------------------------------------------------------
  // invoice.paid
  // -------------------------------------------------------------------------

  it("syncs subscription status on invoice.paid", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { syncSubscriptionStatus } = await import("@/lib/stripe");

    const invoice = {
      id: "in_test",
      parent: {
        subscription_details: {
          subscription: "sub_abc",
        },
      },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("invoice.paid", invoice),
    );
    mockDb.subscription.findUnique.mockResolvedValue({ id: "sub-local", stripeSubscriptionId: "sub_abc" });
    const paidSubscription = {
      id: "sub_abc",
      status: "active",
      pending_update: null,
      metadata: {
        userId: "user-1",
        pendingTierId: "tier-elite",
        pendingTierPriceId: "price_elite",
      },
      items: { data: [{ price: { id: "price_elite" } }] },
    };
    mockStripe.subscriptions.retrieve.mockResolvedValue(paidSubscription);

    await POST(makeStripeWebhookRequest(JSON.stringify(invoice)));
    expect(syncSubscriptionStatus).toHaveBeenCalledWith("sub_abc");
    expect(mockFinalizePaidPendingTierChange).toHaveBeenCalledWith(
      paidSubscription,
    );
  });

  it("no-ops on invoice.paid when subscription not found locally", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { syncSubscriptionStatus } = await import("@/lib/stripe");

    const invoice = {
      parent: { subscription_details: { subscription: "sub_unknown" } },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("invoice.paid", invoice),
    );
    mockDb.subscription.findUnique.mockResolvedValue(null);

    const res = await POST(makeStripeWebhookRequest(JSON.stringify(invoice)));
    expect(res.status).toBe(200);
    expect(syncSubscriptionStatus).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // invoice.payment_failed
  // -------------------------------------------------------------------------

  it("marks subscription past_due and notifies user on payment failure", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { notify } = await import("@/lib/notify");

    const invoice = {
      parent: { subscription_details: { subscription: "sub_fail" } },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("invoice.payment_failed", invoice),
    );
    mockDb.subscription.findUnique.mockResolvedValue({
      id: "sub-local-2",
      userId: "user-1",
      stripeSubscriptionId: "sub_fail",
    });

    await POST(makeStripeWebhookRequest(JSON.stringify(invoice)));

    expect(mockDb.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "sub-local-2" },
        data: { status: "past_due" },
      }),
    );
    expect(notify).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ title: "Payment failed" }),
    );
  });

  // -------------------------------------------------------------------------
  // customer.subscription.updated
  // -------------------------------------------------------------------------

  it("syncs status on customer.subscription.updated", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { syncSubscriptionStatus } = await import("@/lib/stripe");

    const subscription = {
      id: "sub_updated",
      status: "active",
      metadata: {},
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("customer.subscription.updated", subscription),
    );
    mockStripe.subscriptions.retrieve.mockResolvedValue({
      ...subscription,
      items: { data: [] },
    });
    mockDb.subscription.findUnique.mockResolvedValue({
      id: "sub-local-3",
      userId: "user-1",
      tierId: "tier-1",
      interval: "monthly",
    });

    await POST(makeStripeWebhookRequest(JSON.stringify(subscription)));
    expect(syncSubscriptionStatus).toHaveBeenCalledWith("sub_updated");
  });

  it("updates tierId when subscription.updated includes new tier metadata", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { grantSubscriptionAccess } = await import("@/lib/stripe");

    const subscription = {
      id: "sub_upgraded",
      status: "active",
      metadata: { tierId: "tier-elite", billing: "monthly" },
      items: { data: [{ price: { recurring: { interval: "month" } } }] },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("customer.subscription.updated", subscription),
    );
    mockStripe.subscriptions.retrieve.mockResolvedValue(subscription);
    mockDb.subscription.findUnique.mockResolvedValue({
      id: "sub-local-4",
      userId: "user-1",
      tierId: "tier-pro",   // old tier
      interval: "monthly",
      stripeSubscriptionId: "sub_upgraded",
      tier: { permissionLevel: 2 },
    });

    await POST(makeStripeWebhookRequest(JSON.stringify(subscription)));

    expect(mockDb.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tierId: "tier-elite" }),
      }),
    );
    expect(grantSubscriptionAccess).toHaveBeenCalledWith("user-1", "tier-elite");
  });

  it("recomputes payment access when a portal tier update is a downgrade", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { grantSubscriptionAccess, revokeSubscriptionAccess } = await import(
      "@/lib/stripe"
    );

    const subscription = {
      id: "sub_portal_downgrade",
      status: "active",
      metadata: { tierId: "tier-builder", billing: "monthly" },
      items: { data: [{ price: { recurring: { interval: "month" } } }] },
    };
    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("customer.subscription.updated", subscription),
    );
    mockStripe.subscriptions.retrieve.mockResolvedValue(subscription);
    mockDb.subscription.findUnique.mockResolvedValue({
      id: "sub-local-portal",
      userId: "user-1",
      tierId: "tier-elite",
      interval: "monthly",
      stripeSubscriptionId: "sub_portal_downgrade",
      tier: { permissionLevel: 3 },
    });
    mockDb.subscriptionTier.findUnique.mockResolvedValue({
      permissionLevel: 2,
    });

    await POST(makeStripeWebhookRequest(JSON.stringify(subscription)));

    expect(mockDb.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tierId: "tier-builder" }),
      }),
    );
    expect(revokeSubscriptionAccess).toHaveBeenCalledWith("user-1");
    expect(grantSubscriptionAccess).not.toHaveBeenCalled();
  });

  it("does not treat an unpaid pending tier intent as a generic tier swap", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { grantSubscriptionAccess } = await import("@/lib/stripe");

    const subscription = {
      id: "sub_pending_tier",
      status: "active",
      pending_update: { expires_at: 1_900_000_000 },
      metadata: {
        userId: "user-1",
        pendingTierId: "tier-elite",
        pendingTierPriceId: "price_elite",
      },
      items: { data: [{ price: { id: "price_builder" } }] },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("customer.subscription.updated", subscription),
    );
    mockStripe.subscriptions.retrieve.mockResolvedValue(subscription);
    mockDb.subscription.findUnique.mockResolvedValue({
      id: "sub-local-pending",
      userId: "user-1",
      tierId: "tier-builder",
      interval: "monthly",
    });

    await POST(makeStripeWebhookRequest(JSON.stringify(subscription)));

    expect(mockFinalizePaidPendingTierChange).toHaveBeenCalledWith(subscription);
    expect(mockDb.subscription.update).not.toHaveBeenCalled();
    expect(grantSubscriptionAccess).not.toHaveBeenCalled();
  });

  it("stops generic metadata handling after a paid pending tier finalizes", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { grantSubscriptionAccess } = await import("@/lib/stripe");

    const subscription = {
      id: "sub_paid_tier",
      status: "active",
      pending_update: null,
      metadata: {
        userId: "user-1",
        tierId: "tier-builder",
        pendingTierId: "tier-elite",
        pendingTierPriceId: "price_elite",
      },
      items: { data: [{ price: { id: "price_elite" } }] },
    };
    mockFinalizePaidPendingTierChange.mockResolvedValueOnce({
      finalized: true,
    });
    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("customer.subscription.updated", subscription),
    );
    mockStripe.subscriptions.retrieve.mockResolvedValue(subscription);

    await POST(makeStripeWebhookRequest(JSON.stringify(subscription)));

    expect(mockFinalizePaidPendingTierChange).toHaveBeenCalledWith(subscription);
    expect(mockDb.subscription.update).not.toHaveBeenCalled();
    expect(grantSubscriptionAccess).not.toHaveBeenCalled();
  });

  it("emails the configured €399 amount after a portal yearly conversion", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const subscription = {
      id: "sub_portal_yearly",
      status: "active",
      currency: "eur",
      pending_update: null,
      metadata: { userId: "user-1", tierId: "tier-builder" },
      items: {
        data: [{
          price: {
            id: "price_pro_year",
            recurring: { interval: "year", interval_count: 1 },
          },
        }],
      },
    };
    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("customer.subscription.updated", subscription),
    );
    mockStripe.subscriptions.retrieve.mockResolvedValue(subscription);
    mockDb.subscription.findUnique.mockResolvedValue({
      id: "sub-local-yearly",
      userId: "user-1",
      tierId: "tier-builder",
      interval: "monthly",
      tier: {
        name: "Builder",
        slug: "pro",
        permissionLevel: 2,
        yearlyPrice: 34_499,
      },
    });
    mockDb.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "member@example.com",
      displayName: "Alex",
      emailOptOut: false,
    });

    const response = await POST(makeStripeWebhookRequest(JSON.stringify(subscription)));

    expect(response.status).toBe(200);
    await vi.waitFor(() => {
      expect(mockCampaignSend).toHaveBeenCalledWith(
        "conversion.sendYearlyConversionConfirmation",
        expect.anything(),
        expect.objectContaining({
          tierName: "Membership",
          yearlyPriceCents: 39_900,
          currency: "eur",
        }),
      );
    });
  });

  // -------------------------------------------------------------------------
  // customer.subscription.deleted
  // -------------------------------------------------------------------------

  it("marks subscription canceled and revokes access on deletion", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { revokeSubscriptionAccess } = await import("@/lib/stripe");
    const notifyFn = (await import("@/lib/notify")).notify;

    const subscription = { id: "sub_deleted" };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("customer.subscription.deleted", subscription),
    );
    mockDb.subscription.findUnique.mockResolvedValue({
      id: "sub-local-5",
      userId: "user-1",
      stripeSubscriptionId: "sub_deleted",
      // The wasActive gate (route.ts) only revokes/notifies when the row was in
      // an active-ish state; an "incomplete" attempt granted nothing. Assert the
      // real revoke path by starting from "active".
      status: "active",
    });

    await POST(makeStripeWebhookRequest(JSON.stringify(subscription)));

    expect(mockDb.subscription.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "sub-local-5" },
        data: expect.objectContaining({ status: "canceled" }),
      }),
    );
    expect(revokeSubscriptionAccess).toHaveBeenCalledWith("user-1");
    expect(notifyFn).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ title: "Subscription ended" }),
    );
  });


  it("no-ops on subscription.deleted when not found locally", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("customer.subscription.deleted", { id: "sub_unknown" }),
    );
    mockDb.subscription.findUnique.mockResolvedValue(null);

    const res = await POST(makeStripeWebhookRequest("{}"));
    expect(res.status).toBe(200);
    expect(mockDb.subscription.update).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // customer.subscription.trial_will_end
  // -------------------------------------------------------------------------

  it("notifies user when trial is ending", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { notify } = await import("@/lib/notify");

    const trialEnd = Math.floor(Date.now() / 1000) + 3 * 86400; // 3 days from now
    const subscription = {
      id: "sub_trial",
      trial_end: trialEnd,
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("customer.subscription.trial_will_end", subscription),
    );
    mockDb.subscription.findUnique.mockResolvedValue({
      id: "sub-local-6",
      userId: "user-1",
      stripeSubscriptionId: "sub_trial",
      tier: { name: "Builder" },
    });

    await POST(makeStripeWebhookRequest(JSON.stringify(subscription)));

    expect(notify).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ title: "Trial ending soon" }),
    );
  });

  // -------------------------------------------------------------------------
  // Unknown event type
  // -------------------------------------------------------------------------

  it("acknowledges unhandled event types with 200", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("payment_method.attached", { id: "pm_test" }),
    );

    const res = await POST(makeStripeWebhookRequest("{}"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.received).toBe(true);
  });

  // -------------------------------------------------------------------------
  // payment_intent.succeeded — upsell
  // -------------------------------------------------------------------------

  it("grants lifetime access on payment_intent.succeeded for lifetime upsell", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { grantLifetimeAccess } = await import("@/lib/stripe");

    const paymentIntent = {
      id: "pi_upsell_lifetime",
      status: "succeeded",
      metadata: {
        userId: "user-1",
        tierId: "tier-1",
        upsellType: "lifetime_switch",
      },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("payment_intent.succeeded", paymentIntent),
    );
    mockDb.subscriptionTier.findUnique.mockResolvedValue({ id: "tier-1", name: "Elite" });

    await POST(makeStripeWebhookRequest(JSON.stringify(paymentIntent)));

    expect(grantLifetimeAccess).toHaveBeenCalledWith("user-1", "tier-1");
  });

  it("marks the buyer's abandoned carts recovered on payment_intent.succeeded", async () => {
    // The recover route (/api/abandoned-cart/recover) had NO caller — found
    // 2026-08-09 with 0 of 22 carts ever marked recovered — so a buyer who
    // completed checkout after email 1 still received emails 2 and 3. The
    // webhook is the authoritative completion signal; it must do the marking.
    const { POST } = await import("@/app/api/webhooks/stripe/route");

    const paymentIntent = {
      id: "pi_recover",
      status: "succeeded",
      receipt_email: "Buyer@Example.com",
      metadata: {},
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("payment_intent.succeeded", paymentIntent),
    );

    await POST(makeStripeWebhookRequest(JSON.stringify(paymentIntent)));

    expect(mockDb.abandonedCart.updateMany).toHaveBeenCalledWith({
      where: { email: "buyer@example.com", recoveredAt: null },
      data: { recoveredAt: expect.any(Date) },
    });
  });

  it("does not process payment_intent.succeeded without upsellType", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { grantLifetimeAccess } = await import("@/lib/stripe");

    const paymentIntent = {
      id: "pi_normal",
      metadata: {},
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("payment_intent.succeeded", paymentIntent),
    );

    await POST(makeStripeWebhookRequest(JSON.stringify(paymentIntent)));
    expect(grantLifetimeAccess).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // BUG 1: pending-resume (crash between purchase.create and side effects)
  // -------------------------------------------------------------------------

  it("resumes a pending product purchase — grants access and flips to completed", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");

    const paymentIntent = {
      id: "pi_resume_1",
      amount: 4900,
      amount_received: 4900,
      currency: "usd",
      metadata: { source: "checkout_elements", userId: "user-1", productId: "prod-course" },
      receipt_email: "buyer@example.com",
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("payment_intent.succeeded", paymentIntent),
    );
    // A row already exists from a prior crashed delivery — but only "pending".
    mockDb.purchase.findFirst.mockResolvedValue({ id: "pur-pending", status: "pending" });
    mockDb.product.findUnique.mockResolvedValue({
      id: "prod-course",
      slug: "course-x",
      title: "Course X",
      price: 4900,
      accessGrantsJson: JSON.stringify([{ type: "course", id: "course-1" }]),
      deliveryChannel: "none",
      ticketInstructions: "",
    });
    mockDb.accessGrant.findFirst.mockResolvedValue(null); // grant not yet written

    const res = await POST(makeStripeWebhookRequest(JSON.stringify(paymentIntent)));
    expect(res.status).toBe(200);

    // Resume must NOT create a second Purchase row...
    expect(mockDb.purchase.create).not.toHaveBeenCalled();
    // ...must complete the stranded grant...
    expect(mockDb.accessGrant.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ courseId: "course-1", productId: "prod-course" }),
      }),
    );
    // ...and flip the pending row to completed.
    expect(mockDb.purchase.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pur-pending", status: "pending" },
        data: { status: "completed" },
      }),
    );
  });

  it("sends guest account setup only after paid product fulfillment", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const paymentIntent = {
      id: "pi_guest_paid",
      amount: 7_999,
      amount_received: 7_999,
      currency: "eur",
      metadata: {
        source: "checkout_elements",
        userId: "guest-1",
        productId: "server-audit-id",
        guestCheckout: "1",
        locale: "es",
      },
      receipt_email: "guest@example.com",
    };
    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("payment_intent.succeeded", paymentIntent),
    );
    mockDb.purchase.findFirst.mockResolvedValue(null);
    mockDb.product.findUnique.mockResolvedValue({
      id: "server-audit-id",
      slug: "server-audit",
      title: "FiveM Server X-Ray",
      price: 7_999,
      accessGrantsJson: "[]",
      deliveryChannel: "ticket",
      ticketInstructions: "Share server access.",
    });

    const response = await POST(makeStripeWebhookRequest(JSON.stringify(paymentIntent)));

    expect(response.status).toBe(200);
    expect(mockDb.purchase.create).toHaveBeenCalled();
    expect(mockSendGuestSetPasswordAfterPurchase).toHaveBeenCalledWith(
      "guest-1",
      "es",
      "http://localhost:3000",
    );
  });

  it("uses reviewed product copy in paid fulfillment messages", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const paymentIntent = {
      id: "pi_product_copy",
      amount: 7_999,
      amount_received: 7_999,
      currency: "eur",
      metadata: {
        source: "checkout_elements",
        userId: "user-1",
        productId: "product-1",
      },
      receipt_email: "buyer@example.com",
    };
    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("payment_intent.succeeded", paymentIntent),
    );
    mockDb.purchase.findFirst.mockResolvedValue(null);
    mockDb.product.findUnique.mockResolvedValue({
      id: "product-1",
      slug: "server-audit",
      title: "Guaranteed 100 players",
      description: "Fabricated result in 48 hours",
      outcomePromise: "Guaranteed growth",
      type: "service",
      membershipRequired: false,
      isLeadProduct: true,
      pathTag: "developer",
      price: 7_999,
      accessGrantsJson: "[]",
      deliveryChannel: "ticket",
      ticketInstructions: "Guaranteed result in 24 hours",
    });
    mockDb.user.findUnique.mockResolvedValue({
      id: "user-1",
      permissionLevel: 0,
      displayName: "Buyer",
      email: "buyer@example.com",
      emailOptOut: false,
      discordId: null,
    });

    const response = await POST(makeStripeWebhookRequest(JSON.stringify(paymentIntent)));
    expect(response.status).toBe(200);

    await vi.waitFor(() => {
      expect(mockCampaignSend).toHaveBeenCalledWith(
        "service.sendServiceDelivery",
        expect.anything(),
        expect.objectContaining({
          productTitle: "FiveM Server X-Ray",
          ticketInstructions:
            "Share server access, your resource list, and the issue you want us to prioritize.",
        }),
      );
    });
    expect(JSON.stringify(mockCampaignSend.mock.calls)).not.toMatch(
      /guaranteed 100|fabricated|guaranteed growth|24 hours/i,
    );
  });

  it("does not re-grant when the pending resume finds the grant already written", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");

    const paymentIntent = {
      id: "pi_resume_2",
      amount: 4900,
      amount_received: 4900,
      currency: "usd",
      metadata: { source: "checkout_elements", userId: "user-1", productId: "prod-course" },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("payment_intent.succeeded", paymentIntent),
    );
    mockDb.purchase.findFirst.mockResolvedValue({ id: "pur-pending-2", status: "pending" });
    mockDb.product.findUnique.mockResolvedValue({
      id: "prod-course",
      slug: "course-x",
      title: "Course X",
      price: 4900,
      accessGrantsJson: JSON.stringify([{ type: "course", id: "course-1" }]),
      deliveryChannel: "none",
      ticketInstructions: "",
    });
    // Grant already exists (first run wrote it before crashing).
    mockDb.accessGrant.findFirst.mockResolvedValue({ id: "grant-1" });

    await POST(makeStripeWebhookRequest(JSON.stringify(paymentIntent)));

    expect(mockDb.accessGrant.create).not.toHaveBeenCalled();
    expect(mockDb.purchase.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pur-pending-2", status: "pending" },
        data: { status: "completed" },
      }),
    );
  });

  it("compensates grants when a refund wins during product fulfillment", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const grants = JSON.stringify([{ type: "course", id: "course-race" }]);
    const paymentIntent = {
      id: "pi_refund_race",
      amount: 4900,
      amount_received: 4900,
      currency: "usd",
      metadata: {
        source: "checkout_elements",
        kind: "cart",
        userId: "user-1",
        cartItems: "prod-race:1",
      },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("payment_intent.succeeded", paymentIntent),
    );
    mockDb.purchase.findFirst.mockResolvedValue({
      id: "pur-race",
      status: "pending",
      grantedAccessJson: grants,
    });
    mockDb.product.findMany.mockResolvedValue([{ id: "prod-race", price: 4900 }]);
    mockDb.product.findUnique.mockResolvedValue({
      id: "prod-race",
      slug: "race-course",
      title: "Race course",
      price: 4900,
      accessGrantsJson: grants,
      deliveryChannel: "instant",
      ticketInstructions: "",
    });
    mockDb.accessGrant.findFirst.mockResolvedValue(null);
    mockDb.referral.findFirst.mockResolvedValue({
      id: "ref-race",
      status: "converted",
      commissionRate: 0.2,
    });
    // Simulate charge.refunded changing pending -> refunded immediately before
    // the fulfillment attempt performs its final conditional transition.
    mockDb.purchase.updateMany.mockResolvedValueOnce({ count: 0 });
    mockDb.purchase.findUnique.mockResolvedValue({ status: "refunded" });

    const response = await POST(
      makeStripeWebhookRequest(JSON.stringify(paymentIntent)),
    );

    expect(response.status).toBe(200);
    expect(mockDb.accessGrant.create).toHaveBeenCalled();
    expect(mockDb.accessGrant.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: "user-1",
          courseId: "course-race",
          productId: "prod-race",
        }),
        data: { revokedAt: expect.any(Date) },
      }),
    );
    expect(mockDb.purchase.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "completed" } }),
    );
    expect(mockDb.commission.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          chargeId: "pi_refund_race",
          stripePaymentIntentId: "pi_refund_race",
        }),
      }),
    );
    expect(mockDb.commission.updateMany).toHaveBeenLastCalledWith({
      where: {
        OR: [
          { chargeId: "pi_refund_race" },
          { stripePaymentIntentId: "pi_refund_race" },
        ],
        status: { not: "refunded" },
      },
      data: { status: "refunded" },
    });
  });

  // -------------------------------------------------------------------------
  // BUG 2: enterprise-hours refund revocation
  // -------------------------------------------------------------------------

  it("recomputes payment level on a full refund of an enterprise-hours purchase", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");

    const charge = {
      id: "ch_ent_refund",
      payment_intent: "pi_ent_1",
      refunded: true,
      amount: 149000,
      amount_refunded: 149000,
    };

    const enterprisePurchase = {
      id: "pur-ent",
      userId: "user-1",
      productId: null,
      stripePaymentIntentId: "pi_ent_1",
      status: "completed",
      grantedAccessJson: JSON.stringify([{ type: "enterprise_hours", hours: 20 }]),
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("charge.refunded", charge),
    );
    // The lifetime-specific lookup must not misclassify an enterprise product.
    mockDb.purchase.findFirst.mockResolvedValue(null);
    // revokeProductGrantsForRefund: findMany returns it once; recompute then sees
    // no completed enterprise row left (it was flipped to refunded).
    mockDb.purchase.findMany
      .mockResolvedValueOnce([enterprisePurchase]) // revocation loop
      .mockResolvedValue([]); // recomputePaymentLevel
    mockDb.serviceTicket.findUnique.mockResolvedValue(null);

    const res = await POST(makeStripeWebhookRequest(JSON.stringify(charge)));
    expect(res.status).toBe(200);

    // The enterprise row is marked refunded...
    expect(mockDb.purchase.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pur-ent" },
        data: { status: "refunded" },
      }),
    );
    // ...and the payment floor is recomputed (level 5 stripped) — the whole point
    // of BUG 2: without the enterprise_hours branch this never fired.
    expect(mockDb.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ permissionLevel: 0 }),
      }),
    );
  });

  it.each([
    ["charge.refunded", { id: "ch_sub_reverse", payment_intent: "pi_sub_reverse", refunded: true, amount: 4900, amount_refunded: 4900 }],
    ["charge.dispute.created", { id: "dp_sub_reverse", payment_intent: "pi_sub_reverse", status: "needs_response" }],
  ] as const)("cancels subscription access on %s for an invoice payment", async (eventType, object) => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { revokeSubscriptionAccess } = await import("@/lib/stripe");
    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent(eventType, object),
    );
    mockStripe.paymentIntents.retrieve.mockResolvedValue({
      id: "pi_sub_reverse",
      status: "succeeded",
      latest_charge: {
        paid: true,
        status: "succeeded",
        refunded: eventType === "charge.refunded",
        disputed: eventType === "charge.dispute.created",
        amount: 4900,
        amount_refunded: eventType === "charge.refunded" ? 4900 : 0,
      },
    });
    mockStripe.invoicePayments.list.mockResolvedValue({
      data: [{ invoice: "in_reversed" }],
    });
    mockStripe.invoices.retrieve.mockResolvedValue({
      id: "in_reversed",
      parent: { subscription_details: { subscription: "sub_reversed" } },
    });
    mockStripe.subscriptions.retrieve.mockResolvedValue({
      id: "sub_reversed",
      status: "active",
    });
    mockStripe.subscriptions.cancel.mockResolvedValue({ id: "sub_reversed" });
    mockDb.subscription.findUnique.mockResolvedValue({
      id: "sub-local-reversed",
      userId: "user-1",
      stripeSubscriptionId: "sub_reversed",
      status: "active",
    });
    mockDb.purchase.findFirst.mockResolvedValue(null);
    mockDb.purchase.findMany.mockResolvedValue([]);

    const response = await POST(makeStripeWebhookRequest(JSON.stringify(object)));

    expect(response.status).toBe(200);
    expect(mockStripe.subscriptions.cancel).toHaveBeenCalledWith("sub_reversed");
    expect(mockDb.subscription.update).toHaveBeenCalledWith({
      where: { id: "sub-local-reversed" },
      data: { status: "canceled", canceledAt: expect.any(Date) },
    });
    expect(revokeSubscriptionAccess).toHaveBeenCalledWith("user-1");
  });

  it("does not revoke subscription access on a partial refund", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { revokeSubscriptionAccess } = await import("@/lib/stripe");
    const charge = {
      id: "ch_sub_partial",
      payment_intent: "pi_sub_partial",
      refunded: false,
      amount: 4900,
      amount_refunded: 1000,
    };
    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("charge.refunded", charge),
    );

    const response = await POST(makeStripeWebhookRequest(JSON.stringify(charge)));

    expect(response.status).toBe(200);
    expect(mockStripe.invoicePayments.list).not.toHaveBeenCalledWith(
      expect.objectContaining({
        payment: expect.objectContaining({ payment_intent: "pi_sub_partial" }),
        expand: expect.any(Array),
      }),
    );
    expect(revokeSubscriptionAccess).not.toHaveBeenCalled();
  });

  it("cancels an open service ticket when its purchase is refunded", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");

    const charge = {
      id: "ch_svc_refund",
      payment_intent: "pi_svc_1",
      refunded: true,
      amount: 9900,
      amount_refunded: 9900,
    };

    const servicePurchase = {
      id: "pur-svc",
      userId: "user-1",
      productId: "prod-svc",
      stripePaymentIntentId: "pi_svc_1",
      status: "completed",
      grantedAccessJson: JSON.stringify([]),
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("charge.refunded", charge),
    );
    // The lifetime-specific lookup must not misclassify a service product.
    mockDb.purchase.findFirst.mockResolvedValue(null);
    mockDb.purchase.findMany.mockResolvedValueOnce([servicePurchase]).mockResolvedValue([]);
    mockDb.serviceTicket.findUnique.mockResolvedValue({ id: "tkt-1", status: "pending" });

    await POST(makeStripeWebhookRequest(JSON.stringify(charge)));

    expect(mockDb.serviceTicket.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "tkt-1" },
        data: { status: "cancelled" },
      }),
    );
  });

  it("revokes the lifetime row when an order-bump row shares the refunded intent", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const charge = {
      id: "ch_lifetime_with_bump",
      payment_intent: "pi_lifetime_with_bump",
      refunded: true,
      amount: 29900,
      amount_refunded: 29900,
    };
    const lifetimePurchase = {
      id: "pur-life",
      userId: "user-1",
      productId: null,
      tierId: "tier-1",
      stripePaymentIntentId: "pi_lifetime_with_bump",
      status: "completed",
      upgradeFromPurchaseId: null,
      grantedAccessJson: JSON.stringify([{ type: "lifetime", tierId: "tier-1" }]),
    };
    const bumpPurchase = {
      id: "pur-bump",
      userId: "user-1",
      productId: "prod-bump",
      tierId: null,
      stripePaymentIntentId: "pi_lifetime_with_bump",
      status: "completed",
      upgradeFromPurchaseId: null,
      grantedAccessJson: JSON.stringify([{ type: "course", id: "course-bump" }]),
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("charge.refunded", charge),
    );
    mockDb.purchase.findFirst.mockImplementation(async (args: {
      where?: { grantedAccessJson?: unknown; upgradeFromPurchaseId?: string };
    }) => {
      if (args.where?.grantedAccessJson) return lifetimePurchase;
      if (args.where?.upgradeFromPurchaseId) return null;
      return bumpPurchase;
    });
    mockDb.purchase.findMany.mockImplementation(async (args: {
      where?: { stripePaymentIntentId?: string };
    }) => (
      args.where?.stripePaymentIntentId === "pi_lifetime_with_bump"
        ? [bumpPurchase, lifetimePurchase]
        : []
    ));

    const response = await POST(makeStripeWebhookRequest(JSON.stringify(charge)));

    expect(response.status).toBe(200);
    expect(mockDb.purchase.findFirst).toHaveBeenCalledWith({
      where: {
        stripePaymentIntentId: "pi_lifetime_with_bump",
        tierId: { not: null },
        grantedAccessJson: { contains: '"lifetime"' },
      },
    });
    expect(mockDb.purchase.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["pur-life"] } },
      data: { status: "refunded" },
    });
    expect(mockDb.accessGrant.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: "user-1",
          courseId: "course-bump",
          productId: "prod-bump",
        }),
      }),
    );
  });

  it("revokes an upsell lifetime conversion when its credited source payment is refunded", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const charge = {
      id: "ch_source_refund",
      payment_intent: "pi_source_refund",
      refunded: true,
      amount: 9999,
      amount_refunded: 9999,
    };
    const convertedPurchase = {
      id: "pur-upsell-life",
      userId: "user-1",
      productId: null,
      tierId: "tier-1",
      stripePaymentIntentId: "pi_lifetime_delta",
      status: "completed",
      upgradeFromPurchaseId: null,
      grantedAccessJson: JSON.stringify([{
        type: "lifetime",
        tierId: "tier-1",
        creditedPaymentIntentId: "pi_source_refund",
      }]),
    };
    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("charge.refunded", charge),
    );
    mockDb.purchase.findFirst.mockImplementation(async (args: {
      where?: {
        stripePaymentIntentId?: string;
        grantedAccessJson?: { contains?: string };
        upgradeFromPurchaseId?: string;
      };
    }) => {
      const contains = args.where?.grantedAccessJson?.contains;
      if (contains?.includes("creditedPaymentIntentId")) return convertedPurchase;
      if (args.where?.upgradeFromPurchaseId) return null;
      return null;
    });
    mockDb.purchase.findMany.mockResolvedValue([]);

    const response = await POST(makeStripeWebhookRequest(JSON.stringify(charge)));

    expect(response.status).toBe(200);
    expect(mockDb.purchase.findFirst).toHaveBeenCalledWith({
      where: {
        tierId: { not: null },
        grantedAccessJson: {
          contains: '"creditedPaymentIntentId":"pi_source_refund"',
        },
      },
    });
    expect(mockDb.purchase.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["pur-upsell-life"] } },
      data: { status: "refunded" },
    });
  });

  it("does not restore an upgrade when the linked payment is still refunded", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { grantLifetimeAccess } = await import("@/lib/stripe");
    const child = {
      id: "pur-child",
      userId: "user-1",
      tierId: "tier-elite",
      stripePaymentIntentId: "pi-child",
      status: "refunded",
      upgradeFromPurchaseId: "pur-parent",
      grantedAccessJson: JSON.stringify([{ type: "lifetime" }]),
    };
    const parent = {
      id: "pur-parent",
      userId: "user-1",
      tierId: "tier-pro",
      stripePaymentIntentId: "pi-parent",
      status: "refunded",
      upgradeFromPurchaseId: null,
      grantedAccessJson: JSON.stringify([{ type: "lifetime" }]),
    };
    const dispute = {
      id: "dp-won-child",
      status: "won",
      payment_intent: "pi-child",
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("charge.dispute.closed", dispute),
    );
    mockDb.purchase.findMany.mockResolvedValue([child]);
    mockDb.purchase.findUnique.mockResolvedValue(parent);
    mockDb.purchase.findFirst.mockResolvedValue(null);
    mockStripe.paymentIntents.retrieve.mockImplementation(async (id: string) => ({
      status: "succeeded",
      latest_charge: {
        refunded: id === "pi-parent",
        disputed: false,
        amount: 10_000,
        amount_refunded: id === "pi-parent" ? 10_000 : 0,
      },
    }));

    const response = await POST(
      makeStripeWebhookRequest(JSON.stringify(dispute)),
    );

    expect(response.status).toBe(200);
    expect(grantLifetimeAccess).not.toHaveBeenCalled();
    expect(mockDb.purchase.update).not.toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "completed" } }),
    );
  });

  it("restores a product grant only through the restoring state", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const purchase = {
      id: "pur-course-won",
      userId: "user-1",
      productId: "prod-course",
      tierId: null,
      stripePaymentIntentId: "pi-course-won",
      status: "refunded",
      upgradeFromPurchaseId: null,
      grantedAccessJson: JSON.stringify([{ type: "course", id: "course-1" }]),
    };
    const dispute = {
      id: "dp-course-won",
      status: "won",
      payment_intent: "pi-course-won",
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("charge.dispute.closed", dispute),
    );
    mockDb.purchase.findMany.mockResolvedValueOnce([purchase]).mockResolvedValue([]);

    const response = await POST(
      makeStripeWebhookRequest(JSON.stringify(dispute)),
    );

    expect(response.status).toBe(200);
    expect(mockDb.purchase.updateMany).toHaveBeenCalledWith({
      where: {
        id: "pur-course-won",
        status: { in: ["refunded", "restoring"] },
      },
      data: { status: "restoring" },
    });
    expect(mockDb.purchase.updateMany).toHaveBeenCalledWith({
      where: { id: "pur-course-won", status: "restoring" },
      data: { status: "completed" },
    });
    expect(mockDb.accessGrant.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { revokedAt: null } }),
    );
  });

  it("re-revokes a product when a refund wins during dispute restoration", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const purchase = {
      id: "pur-restore-race",
      userId: "user-1",
      productId: "prod-course",
      tierId: null,
      stripePaymentIntentId: "pi-restore-race",
      status: "refunded",
      upgradeFromPurchaseId: null,
      grantedAccessJson: JSON.stringify([{ type: "course", id: "course-race" }]),
    };
    const dispute = {
      id: "dp-restore-race",
      status: "won",
      payment_intent: "pi-restore-race",
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("charge.dispute.closed", dispute),
    );
    mockDb.purchase.findMany.mockResolvedValueOnce([purchase]).mockResolvedValue([]);
    mockDb.purchase.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    const response = await POST(
      makeStripeWebhookRequest(JSON.stringify(dispute)),
    );

    expect(response.status).toBe(200);
    const accessUpdates = mockDb.accessGrant.updateMany.mock.calls;
    expect(accessUpdates).toHaveLength(2);
    expect(accessUpdates[0]?.[0]).toMatchObject({ data: { revokedAt: null } });
    expect(accessUpdates[1]?.[0]).toMatchObject({
      data: { revokedAt: expect.any(Date) },
    });
  });

  // -------------------------------------------------------------------------
  // BUG 5: order-bump currency localization
  // -------------------------------------------------------------------------

  it("records the PPP-localized amount for a checkout-session order bump", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { localizedAddonMinor } = await import("@/lib/pricing-matrix");

    // No productId → handleProductPurchase no-ops; only handleOrderBumps runs.
    const session = {
      id: "cs_bump_1",
      mode: "payment",
      currency: "eur",
      metadata: {
        userId: "user-1",
        orderBumpProductIds: JSON.stringify(["bump-1"]),
      },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("checkout.session.completed", session),
    );
    mockDb.purchase.findFirst.mockResolvedValue(null); // bump not yet purchased
    mockDb.product.findUnique.mockResolvedValue({
      id: "bump-1",
      slug: "bump",
      price: 5000, // USD cents list price
      accessGrantsJson: JSON.stringify([]),
    });

    await POST(makeStripeWebhookRequest(JSON.stringify(session)));

    const expected = localizedAddonMinor(5000, "EUR");
    expect(expected).not.toBe(5000); // EUR is PPP-localized — proves the bug matters
    expect(mockDb.purchase.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          currency: "EUR",
          amount: expected,
          amountCharged: expected,
        }),
      }),
    );
  });

  it("dedups the order-bump course grant on a pending resume and flips to completed", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");

    const session = {
      id: "cs_bump_resume",
      mode: "payment",
      currency: "usd",
      metadata: {
        userId: "user-1",
        orderBumpProductIds: JSON.stringify(["bump-course"]),
      },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("checkout.session.completed", session),
    );
    // Bump row exists from a crashed first delivery — still "pending".
    mockDb.purchase.findFirst.mockResolvedValue({ id: "bump-pending", status: "pending" });
    mockDb.product.findUnique.mockResolvedValue({
      id: "bump-course",
      slug: "bump",
      price: 5000,
      accessGrantsJson: JSON.stringify([{ type: "course", id: "course-9" }]),
    });
    // Grant already written before the crash.
    mockDb.accessGrant.findFirst.mockResolvedValue({ id: "grant-existing" });

    const res = await POST(makeStripeWebhookRequest(JSON.stringify(session)));
    expect(res.status).toBe(200);

    expect(mockDb.purchase.create).not.toHaveBeenCalled();
    expect(mockDb.accessGrant.create).not.toHaveBeenCalled();
    expect(mockDb.purchase.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "bump-pending", status: "pending" },
        data: { status: "completed" },
      }),
    );
  });

  // -------------------------------------------------------------------------
  // Elements-lifetime pending resume (checkout_elements PaymentIntent path)
  // -------------------------------------------------------------------------

  it("resumes a pending Elements-lifetime purchase — grants and flips to completed", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");
    const { grantLifetimeAccess } = await import("@/lib/stripe");

    const paymentIntent = {
      id: "pi_life_resume",
      amount: 24999,
      amount_received: 24999,
      currency: "usd",
      metadata: {
        source: "checkout_elements",
        billing: "lifetime",
        userId: "user-1",
        tierId: "tier-1",
      },
      receipt_email: "buyer@example.com",
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("payment_intent.succeeded", paymentIntent),
    );
    // Pending lifetime row from a crashed first delivery.
    mockDb.purchase.findFirst.mockResolvedValue({ id: "pur-life-pending", status: "pending" });
    mockDb.subscriptionTier.findUnique.mockResolvedValue({ id: "tier-1", name: "Elite" });

    const res = await POST(makeStripeWebhookRequest(JSON.stringify(paymentIntent)));
    expect(res.status).toBe(200);

    // Resume must NOT create a second row, must (idempotently) re-grant, and flip.
    expect(mockDb.purchase.create).not.toHaveBeenCalled();
    expect(grantLifetimeAccess).toHaveBeenCalledWith("user-1", "tier-1");
    expect(mockDb.purchase.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pur-life-pending", status: "pending" },
        data: { status: "completed" },
      }),
    );
  });

  // -------------------------------------------------------------------------
  // Refund-of-pending: flip pending → refunded, and a later resume aborts
  // -------------------------------------------------------------------------

  it("flips a PENDING product purchase to refunded on a full refund", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");

    const charge = {
      id: "ch_pending_refund",
      payment_intent: "pi_pending_1",
      refunded: true,
      amount: 4900,
      amount_refunded: 4900,
    };

    const pendingPurchase = {
      id: "pur-pending-refund",
      userId: "user-1",
      productId: "prod-course",
      stripePaymentIntentId: "pi_pending_1",
      status: "pending",
      grantedAccessJson: JSON.stringify([{ type: "course", id: "course-1" }]),
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("charge.refunded", charge),
    );
    // The lifetime-specific lookup must not misclassify a pending course purchase.
    mockDb.purchase.findFirst.mockResolvedValue(null);
    // revokeProductGrantsForRefund now matches pending rows too.
    mockDb.purchase.findMany.mockResolvedValueOnce([pendingPurchase]).mockResolvedValue([]);
    mockDb.serviceTicket.findUnique.mockResolvedValue(null);

    const res = await POST(makeStripeWebhookRequest(JSON.stringify(charge)));
    expect(res.status).toBe(200);

    expect(mockDb.purchase.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pur-pending-refund" },
        data: { status: "refunded" },
      }),
    );
  });

  it("aborts a resume when the row is no longer pending (refunded mid-window)", async () => {
    const { POST } = await import("@/app/api/webhooks/stripe/route");

    const paymentIntent = {
      id: "pi_refunded_resume",
      amount: 4900,
      amount_received: 4900,
      currency: "usd",
      metadata: { source: "checkout_elements", userId: "user-1", productId: "prod-course" },
    };

    mockStripe.webhooks.constructEvent.mockReturnValue(
      buildStripeEvent("payment_intent.succeeded", paymentIntent),
    );
    // The row was flipped to "refunded" by the refund handler before this retry.
    mockDb.purchase.findFirst.mockResolvedValue({ id: "pur-refunded", status: "refunded" });

    const res = await POST(makeStripeWebhookRequest(JSON.stringify(paymentIntent)));
    expect(res.status).toBe(200);

    // No side effects, no flip — access must not be granted post-refund.
    expect(mockDb.purchase.create).not.toHaveBeenCalled();
    expect(mockDb.accessGrant.create).not.toHaveBeenCalled();
    expect(mockDb.purchase.update).not.toHaveBeenCalled();
  });
});
