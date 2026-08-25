import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/enterprise-hours", () => ({
  HOUR_PACKAGES: [
    {
      hours: 8,
      whopPlanId: "plan_enterprise_hours",
    },
  ],
}));

const mocks = vi.hoisted(() => ({
  unwrap: vi.fn(),
  retrievePayment: vi.fn(),
  retrieveDispute: vi.fn(),
  listPayments: vi.fn(),
  transaction: vi.fn(),
  queryRaw: vi.fn(),
  tierFindUnique: vi.fn(),
  purchaseFindFirst: vi.fn(),
  purchaseFindMany: vi.fn(),
  purchaseCreate: vi.fn(),
  purchaseFindUnique: vi.fn(),
  purchaseUpdateMany: vi.fn(),
  commissionFindFirst: vi.fn(),
  accessGrantUpdateMany: vi.fn(),
  serviceTicketUpdateMany: vi.fn(),
  userFindUnique: vi.fn(),
  userCreate: vi.fn(),
  userUpdate: vi.fn(),
  grantLifetimeAccess: vi.fn(),
  validateLifetimeTierFloor: vi.fn(),
  revokeLifetimeAccess: vi.fn(),
  recomputeTeammateAccess: vi.fn(),
  syncTeamAccess: vi.fn(),
  reconcileUserRoles: vi.fn(),
  syncUserRolesWithResult: vi.fn(),
  accrueCommissionForPayment: vi.fn(),
  markCommissionRefunded: vi.fn(),
  notifyOwner: vi.fn(),
  sendEmail: vi.fn(),
  logPurchaseToDiscord: vi.fn(),
}));

function paymentPage(data: unknown[]) {
  return {
    data,
    async *[Symbol.asyncIterator]() {
      yield* data;
    },
  };
}

vi.mock("@/lib/whop-sdk", () => ({
  getWhopSdk: () => ({
    webhooks: { unwrap: mocks.unwrap },
    payments: {
      retrieve: mocks.retrievePayment,
      list: mocks.listPayments,
    },
    disputes: { retrieve: mocks.retrieveDispute },
  }),
}));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: mocks.transaction,
    subscriptionTier: { findUnique: mocks.tierFindUnique },
    purchase: {
      findFirst: mocks.purchaseFindFirst,
      findMany: mocks.purchaseFindMany,
      create: mocks.purchaseCreate,
      findUnique: mocks.purchaseFindUnique,
      updateMany: mocks.purchaseUpdateMany,
    },
    commission: { findFirst: mocks.commissionFindFirst },
    accessGrant: { updateMany: mocks.accessGrantUpdateMany },
    serviceTicket: { updateMany: mocks.serviceTicketUpdateMany },
    user: {
      findUnique: mocks.userFindUnique,
      create: mocks.userCreate,
      update: mocks.userUpdate,
    },
  },
}));
vi.mock("@/lib/stripe", () => ({
  grantLifetimeAccess: mocks.grantLifetimeAccess,
  validateLifetimeTierFloor: mocks.validateLifetimeTierFloor,
}));
vi.mock("@/lib/billing-credit", () => ({
  revokeLifetimeAccess: mocks.revokeLifetimeAccess,
}));
vi.mock("@/lib/team", () => ({
  recomputeTeammateAccess: mocks.recomputeTeammateAccess,
  syncTeamAccess: mocks.syncTeamAccess,
}));
vi.mock("@/lib/discord-roles", () => ({
  syncUserRolesWithResult: mocks.syncUserRolesWithResult,
  reconcileUserRoles: mocks.reconcileUserRoles,
}));
vi.mock("@/lib/commissions", () => ({
  accrueCommissionForPayment: mocks.accrueCommissionForPayment,
  markCommissionRefunded: mocks.markCommissionRefunded,
}));
vi.mock("@/lib/email", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("@/lib/discord-purchase-webhook", () => ({
  logPurchaseToDiscord: mocks.logPurchaseToDiscord,
}));
vi.mock("@/lib/owner-alert", () => ({ notifyOwner: mocks.notifyOwner }));

import { POST } from "@/app/api/whop/webhook/route";

function request(): NextRequest {
  return new NextRequest("http://localhost/api/whop/webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
}

function refundEvent(
  status: "pending" | "succeeded" = "succeeded",
  amount = 99,
) {
  return {
    id: "evt_refund_1",
    api_version: "v1",
    type: "refund.updated",
    timestamp: "2026-08-12T00:00:00.000Z",
    data: {
      id: "refund_1",
      amount,
      currency: "usd",
      status,
      payment: { id: "pay_1" },
    },
  };
}

function disputeEvent(
  status: "needs_response" | "under_review" | "won" | "lost" | "closed" =
    "needs_response",
) {
  return {
    id: "evt_dispute_1",
    api_version: "v1",
    type: status === "needs_response" ? "dispute.created" : "dispute.updated",
    timestamp: "2026-08-12T00:00:00.000Z",
    data: {
      id: "dispute_1",
      status,
      payment: { id: "pay_1" },
    },
  };
}

function membershipDeactivatedEvent(
  status: "canceled" | "expired" | "completed" = "canceled",
) {
  return {
    id: "evt_membership_1",
    api_version: "v1",
    type: "membership.deactivated",
    timestamp: "2026-08-12T00:00:00.000Z",
    data: {
      id: "membership_1",
      status,
      cancel_at_period_end: false,
      plan: { id: "plan_hNamsffmmQxeO", metadata: null },
      product: { id: "product_1", metadata: null, title: "Builder Lifetime" },
      user: {
        id: "whop_user_1",
        email: "member@example.test",
        name: "Member",
        username: "member",
      },
    },
  };
}

function paymentSucceededEvent() {
  return {
    id: "evt_payment_1",
    api_version: "v1",
    type: "payment.succeeded",
    timestamp: "2026-08-12T00:00:00.000Z",
    data: {
      id: "pay_1",
      plan: { id: "plan_hNamsffmmQxeO" },
      user: { email: "member@example.test" },
      settlement_amount: 99,
      settlement_currency: "usd",
    },
  };
}

function activeWhopPayment() {
  return {
    id: "pay_1",
    status: "paid",
    paid_at: "2026-08-12T00:00:00.000Z",
    plan: { id: "plan_hNamsffmmQxeO" },
    user: { email: "member@example.test" },
    settlement_currency: "usd",
    settlement_amount: 99,
    refunded_amount: 0,
    auto_refunded: false,
    disputes: [],
    membership: { id: "membership_1", status: "completed" },
  };
}

function enterprisePaymentSucceededEvent() {
  return {
    ...paymentSucceededEvent(),
    data: {
      ...paymentSucceededEvent().data,
      plan: { id: "plan_enterprise_hours" },
    },
  };
}

const lifetimePurchase = {
  id: "purchase_1",
  userId: "user_1",
  productId: null,
  upgradeFromPurchaseId: null,
  grantedAccessJson: JSON.stringify([{ type: "lifetime", tierId: "tier_1" }]),
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.transaction.mockImplementation(
    async (callback: (tx: { $queryRaw: typeof mocks.queryRaw }) => Promise<unknown>) =>
      callback({ $queryRaw: mocks.queryRaw }),
  );
  mocks.queryRaw.mockResolvedValue([{ locked: 1 }]);
  mocks.retrievePayment.mockResolvedValue({
    id: "pay_1",
    status: "paid",
    paid_at: "2026-08-12T00:00:00.000Z",
    settlement_amount: 99,
    refunded_amount: 99,
  });
  mocks.retrieveDispute.mockResolvedValue({
    id: "dispute_1",
    status: "needs_response",
    payment: { id: "pay_1" },
  });
  mocks.listPayments.mockReturnValue(paymentPage([]));
  mocks.tierFindUnique.mockResolvedValue({
    id: "tier_1",
    name: "Builder",
    permissionLevel: 2,
  });
  mocks.purchaseFindFirst.mockResolvedValue(null);
  mocks.purchaseFindMany.mockResolvedValue([lifetimePurchase]);
  mocks.purchaseCreate.mockResolvedValue({
    ...lifetimePurchase,
    status: "pending",
  });
  mocks.purchaseFindUnique.mockResolvedValue({ status: "completed" });
  mocks.purchaseUpdateMany.mockResolvedValue({ count: 1 });
  mocks.commissionFindFirst.mockResolvedValue(null);
  mocks.accessGrantUpdateMany.mockResolvedValue({ count: 0 });
  mocks.serviceTicketUpdateMany.mockResolvedValue({ count: 0 });
  mocks.userFindUnique.mockResolvedValue({
    id: "user_1",
    isLifetime: false,
    discordId: null,
  });
  mocks.userCreate.mockResolvedValue({
    id: "user_1",
    isLifetime: false,
    discordId: null,
  });
  mocks.grantLifetimeAccess.mockResolvedValue(undefined);
  mocks.validateLifetimeTierFloor.mockResolvedValue({
    allowed: true,
    targetPermissionLevel: 2,
    ownedPermissionLevel: 0,
  });
  mocks.accrueCommissionForPayment.mockResolvedValue(true);
  mocks.markCommissionRefunded.mockResolvedValue(true);
  mocks.revokeLifetimeAccess.mockResolvedValue(undefined);
  mocks.recomputeTeammateAccess.mockResolvedValue(undefined);
  mocks.syncTeamAccess.mockResolvedValue(undefined);
  mocks.reconcileUserRoles.mockResolvedValue({ ok: true, roleIds: [] });
  mocks.syncUserRolesWithResult.mockResolvedValue({ ok: true, roleIds: [] });
  mocks.sendEmail.mockResolvedValue({ success: true });
});

describe("Whop reversal webhooks", () => {
  it("emits only PostgreSQL transaction-scoped advisory-lock SQL", async () => {
    mocks.unwrap.mockReturnValue(paymentSucceededEvent());
    mocks.retrievePayment.mockResolvedValue(activeWhopPayment());

    const response = await POST(request());

    expect(response.status).toBe(200);
    const sql = mocks.queryRaw.mock.calls
      .map(([strings]) => Array.from(strings as readonly string[]).join("?"))
      .join("\n");
    expect(sql).toContain("pg_advisory_xact_lock");
    expect(sql).not.toMatch(/GET_LOCK|RELEASE_LOCK/i);
  });

  it("waits for the advisory lock before beginning fulfillment", async () => {
    mocks.unwrap.mockReturnValue(paymentSucceededEvent());
    mocks.retrievePayment.mockResolvedValue(activeWhopPayment());
    let resolveLock!: (value: Array<{ locked: number }>) => void;
    mocks.queryRaw.mockImplementationOnce(
      () =>
        new Promise<Array<{ locked: number }>>((resolve) => {
          resolveLock = resolve;
        }),
    );

    const responsePromise = POST(request());
    await vi.waitFor(() => expect(mocks.queryRaw).toHaveBeenCalledTimes(1));
    expect(mocks.retrievePayment).not.toHaveBeenCalled();

    resolveLock([{ locked: 1 }]);
    const response = await responsePromise;

    expect(response.status).toBe(200);
    expect(mocks.retrievePayment).toHaveBeenCalledTimes(1);
  });

  it("uses the public Membership name in a direct confirmation for a legacy Builder tier", async () => {
    mocks.unwrap.mockReturnValue(paymentSucceededEvent());
    mocks.retrievePayment.mockResolvedValue(activeWhopPayment());

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.sendEmail).toHaveBeenCalledWith(
      "member@example.test",
      "Your Membership access is live",
      expect.stringContaining("Membership access is active"),
    );
    expect(mocks.sendEmail.mock.calls[0]?.[2]).not.toContain("Builder");
    expect(mocks.logPurchaseToDiscord).toHaveBeenCalledWith(
      expect.objectContaining({ itemLabel: "Membership Lifetime", tierSlug: "pro" }),
    );
  });

  it("recovers nullable webhook identity from the canonical paid payment", async () => {
    mocks.unwrap.mockReturnValue({
      ...paymentSucceededEvent(),
      data: { ...paymentSucceededEvent().data, plan: null, user: { email: null } },
    });
    mocks.retrievePayment.mockResolvedValue(activeWhopPayment());

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.purchaseCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ email: "member@example.test" }),
    });
    expect(mocks.grantLifetimeAccess).toHaveBeenCalledWith("user_1", "tier_1");
  });

  it("alerts the owner and asks Whop to retry when canonical identity remains unresolved", async () => {
    mocks.unwrap.mockReturnValue({
      ...paymentSucceededEvent(),
      data: { ...paymentSucceededEvent().data, plan: null, user: { email: null } },
    });
    mocks.retrievePayment.mockResolvedValue({
      ...activeWhopPayment(),
      plan: null,
      user: { email: null },
    });

    const response = await POST(request());

    expect(response.status).toBe(500);
    expect(mocks.notifyOwner).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "whop_fulfillment_blocked",
        details: expect.objectContaining({ "Payment ID": "pay_1" }),
      }),
    );
    expect(mocks.purchaseCreate).not.toHaveBeenCalled();
  });

  it("returns 500 for a paid event whose Whop plan is unmapped", async () => {
    mocks.unwrap.mockReturnValue({
      ...paymentSucceededEvent(),
      data: {
        ...paymentSucceededEvent().data,
        plan: { id: "plan_not_configured" },
      },
    });
    mocks.retrievePayment.mockResolvedValue({
      ...activeWhopPayment(),
      plan: { id: "plan_not_configured" },
    });

    const response = await POST(request());

    expect(response.status).toBe(500);
    expect(mocks.grantLifetimeAccess).not.toHaveBeenCalled();
    expect(mocks.purchaseCreate).not.toHaveBeenCalled();
  });

  it("returns 500 when a mapped paid plan has no local subscription tier", async () => {
    mocks.unwrap.mockReturnValue(paymentSucceededEvent());
    mocks.retrievePayment.mockResolvedValue(activeWhopPayment());
    mocks.tierFindUnique.mockResolvedValue(null);

    const response = await POST(request());

    expect(response.status).toBe(500);
    expect(mocks.grantLifetimeAccess).not.toHaveBeenCalled();
    expect(mocks.purchaseCreate).not.toHaveBeenCalled();
  });

  it("revokes a fully refunded Whop lifetime payment", async () => {
    mocks.unwrap.mockReturnValue(refundEvent());

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.purchaseUpdateMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["purchase_1"] },
        status: { not: "refunded" },
      },
      data: { status: "refunded" },
    });
    expect(mocks.revokeLifetimeAccess).toHaveBeenCalledWith(
      "user_1",
      expect.stringContaining("Whop refund"),
    );
    expect(mocks.markCommissionRefunded).toHaveBeenCalledWith({
      chargeId: "pay_1",
    });
    expect(mocks.reconcileUserRoles).toHaveBeenCalledWith("user_1");
    expect(mocks.syncTeamAccess).toHaveBeenCalledWith("user_1");
  });

  it.each([
    ["pending", 99, 99],
    ["succeeded", 20, 20],
  ] as const)(
    "does not revoke a %s or partial refund",
    async (status, eventAmount, aggregateRefunded) => {
      mocks.unwrap.mockReturnValue(refundEvent(status, eventAmount));
      mocks.retrievePayment.mockResolvedValue({
        id: "pay_1",
        settlement_amount: 99,
        refunded_amount: aggregateRefunded,
      });

      const response = await POST(request());

      expect(response.status).toBe(200);
      expect(mocks.purchaseFindMany).not.toHaveBeenCalled();
      expect(mocks.purchaseUpdateMany).not.toHaveBeenCalled();
      expect(mocks.revokeLifetimeAccess).not.toHaveBeenCalled();
      expect(mocks.markCommissionRefunded).not.toHaveBeenCalled();
    },
  );

  it("does not revoke when a stale full-refund event has no full refund in current payment state", async () => {
    mocks.unwrap.mockReturnValue(refundEvent("succeeded", 99));
    mocks.retrievePayment.mockResolvedValue({
      id: "pay_1",
      settlement_amount: 99,
      refunded_amount: 0,
    });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.purchaseFindMany).not.toHaveBeenCalled();
    expect(mocks.revokeLifetimeAccess).not.toHaveBeenCalled();
  });

  it("still claws back a commission when no local purchase exists", async () => {
    mocks.unwrap.mockReturnValue(refundEvent());
    mocks.purchaseFindMany.mockResolvedValue([]);

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.purchaseUpdateMany).not.toHaveBeenCalled();
    expect(mocks.revokeLifetimeAccess).not.toHaveBeenCalled();
    expect(mocks.reconcileUserRoles).not.toHaveBeenCalled();
    expect(mocks.markCommissionRefunded).toHaveBeenCalledWith({
      chargeId: "pay_1",
    });
  });

  it("asks Whop to retry when commission clawback remains outstanding", async () => {
    mocks.unwrap.mockReturnValue(refundEvent());
    mocks.markCommissionRefunded.mockResolvedValue(false);
    mocks.commissionFindFirst.mockResolvedValue({ id: "commission_1" });

    const response = await POST(request());

    expect(response.status).toBe(500);
  });

  it("replays idempotent cleanup after the purchase status was already flipped", async () => {
    mocks.unwrap.mockReturnValue(refundEvent());
    mocks.purchaseUpdateMany.mockResolvedValue({ count: 0 });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.revokeLifetimeAccess).toHaveBeenCalledWith(
      "user_1",
      expect.stringContaining("Whop refund"),
    );
    expect(mocks.recomputeTeammateAccess).not.toHaveBeenCalled();
    expect(mocks.reconcileUserRoles).toHaveBeenCalledWith("user_1");
    expect(mocks.markCommissionRefunded).toHaveBeenCalledWith({
      chargeId: "pay_1",
    });
  });

  it("revokes a later lifetime upgrade when its credited Whop parent is reversed", async () => {
    mocks.unwrap.mockReturnValue(refundEvent());
    const upgradedPurchase = {
      id: "purchase_upgrade",
      userId: "user_1",
      productId: null,
      upgradeFromPurchaseId: "purchase_1",
      grantedAccessJson: JSON.stringify([
        { type: "lifetime", tierId: "tier_elite" },
      ]),
    };
    mocks.purchaseFindMany
      .mockResolvedValueOnce([lifetimePurchase])
      .mockResolvedValueOnce([upgradedPurchase])
      .mockResolvedValueOnce([]);

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.purchaseUpdateMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["purchase_1", "purchase_upgrade"] },
        status: { not: "refunded" },
      },
      data: { status: "refunded" },
    });
    expect(mocks.revokeLifetimeAccess).toHaveBeenCalledWith(
      "user_1",
      expect.stringContaining("Whop refund"),
    );
  });

  it("revokes access immediately when Whop creates a real dispute", async () => {
    mocks.unwrap.mockReturnValue(disputeEvent());

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.purchaseUpdateMany).toHaveBeenCalledTimes(1);
    expect(mocks.revokeLifetimeAccess).toHaveBeenCalledWith(
      "user_1",
      expect.stringContaining("Whop dispute"),
    );
    expect(mocks.markCommissionRefunded).toHaveBeenCalledWith({
      chargeId: "pay_1",
    });
  });

  it("does not re-revoke a dispute Whop reports as won", async () => {
    mocks.unwrap.mockReturnValue(disputeEvent("won"));
    mocks.retrievePayment.mockResolvedValue(activeWhopPayment());
    mocks.retrieveDispute.mockResolvedValue({
      id: "dispute_1",
      status: "won",
      payment: { id: "pay_1" },
    });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.purchaseUpdateMany).toHaveBeenCalledWith({
      where: {
        id: { in: ["purchase_1"] },
        status: "refunded",
      },
      data: { status: "manual_review" },
    });
    expect(mocks.notifyOwner).toHaveBeenCalledWith(
      expect.objectContaining({ source: "whop_dispute_reconciliation" }),
    );
    expect(mocks.markCommissionRefunded).not.toHaveBeenCalled();
  });

  it("revokes a generic closed dispute because only won proves the charge stands", async () => {
    mocks.unwrap.mockReturnValue(disputeEvent("closed"));
    mocks.retrieveDispute.mockResolvedValue({
      id: "dispute_1",
      status: "closed",
      payment: { id: "pay_1" },
    });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.revokeLifetimeAccess).toHaveBeenCalledWith(
      "user_1",
      expect.stringContaining("Whop dispute"),
    );
  });

  it("does not revoke for a stale open event after Whop marks the dispute won", async () => {
    mocks.unwrap.mockReturnValue(disputeEvent());
    mocks.retrieveDispute.mockResolvedValue({
      id: "dispute_1",
      status: "won",
      payment: { id: "pay_1" },
    });
    mocks.retrievePayment.mockResolvedValue(activeWhopPayment());

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.revokeLifetimeAccess).not.toHaveBeenCalled();
    expect(mocks.purchaseUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: "manual_review" } }),
    );
  });

  it("maps a terminal membership deactivation to its verified Whop payment", async () => {
    mocks.unwrap.mockReturnValue(membershipDeactivatedEvent());
    mocks.listPayments.mockReturnValue(
      paymentPage([
        {
          id: "pay_1",
          membership: { id: "membership_1", status: "canceled" },
          plan: { id: "plan_hNamsffmmQxeO" },
          user: { email: "member@example.test" },
        },
      ]),
    );
    mocks.retrievePayment.mockResolvedValue({
      id: "pay_1",
      membership: { id: "membership_1", status: "canceled" },
    });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.listPayments).toHaveBeenCalledWith({
      query: "membership_1",
      first: 50,
    });
    expect(mocks.purchaseUpdateMany).toHaveBeenCalledTimes(1);
    expect(mocks.revokeLifetimeAccess).toHaveBeenCalledWith(
      "user_1",
      expect.stringContaining("membership deactivated"),
    );
  });

  it("does not revoke for a stale deactivation after membership reactivation", async () => {
    mocks.unwrap.mockReturnValue(membershipDeactivatedEvent());
    mocks.listPayments.mockReturnValue(
      paymentPage([
        {
          id: "pay_1",
          membership: { id: "membership_1", status: "canceled" },
        },
      ]),
    );
    mocks.retrievePayment.mockResolvedValue({
      id: "pay_1",
      membership: { id: "membership_1", status: "active" },
    });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.purchaseFindMany).not.toHaveBeenCalled();
    expect(mocks.revokeLifetimeAccess).not.toHaveBeenCalled();
  });

  it("does not revoke a completed one-time membership", async () => {
    mocks.unwrap.mockReturnValue(membershipDeactivatedEvent("completed"));

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.listPayments).not.toHaveBeenCalled();
    expect(mocks.purchaseUpdateMany).not.toHaveBeenCalled();
  });

  it("cancels open tickets, revokes course grants, and recomputes roles", async () => {
    mocks.unwrap.mockReturnValue(refundEvent());
    mocks.purchaseFindMany.mockResolvedValue([
      {
        id: "purchase_product",
        userId: "user_1",
        productId: "product_1",
        upgradeFromPurchaseId: null,
        grantedAccessJson: JSON.stringify([
          { type: "course", id: "course_1" },
          { type: "permissionLevel", value: 3 },
        ]),
      },
    ]);

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.accessGrantUpdateMany).toHaveBeenCalledWith({
      where: {
        userId: "user_1",
        courseId: "course_1",
        productId: "product_1",
        revokedAt: null,
      },
      data: { revokedAt: expect.any(Date) },
    });
    expect(mocks.serviceTicketUpdateMany).toHaveBeenCalledWith({
      where: {
        purchaseId: "purchase_product",
        status: { notIn: ["completed", "cancelled"] },
      },
      data: { status: "cancelled" },
    });
    expect(mocks.recomputeTeammateAccess).toHaveBeenCalledWith("user_1");
    expect(mocks.reconcileUserRoles).toHaveBeenCalledWith("user_1");
  });

  it("recomputes payment access when refunded Whop Enterprise hours are revoked", async () => {
    mocks.unwrap.mockReturnValue(refundEvent());
    mocks.purchaseFindMany.mockResolvedValueOnce([
      {
        id: "purchase_hours",
        userId: "user_1",
        productId: null,
        upgradeFromPurchaseId: null,
        grantedAccessJson: JSON.stringify([
          { type: "enterprise_hours", hours: 8 },
        ]),
      },
    ]).mockResolvedValueOnce([]);

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.recomputeTeammateAccess).toHaveBeenCalledWith("user_1");
    expect(mocks.reconcileUserRoles).toHaveBeenCalledWith("user_1");
  });

  it("asks Whop to retry when Discord role revocation genuinely fails", async () => {
    mocks.unwrap.mockReturnValue(refundEvent());
    mocks.userFindUnique.mockResolvedValue({ discordId: "discord_1" });
    mocks.reconcileUserRoles.mockResolvedValue({
      ok: false,
      roleIds: [],
      error: "Discord API unavailable",
    });

    const response = await POST(request());

    expect(response.status).toBe(500);
  });

  it("does not fail revocation when the user has no linked Discord", async () => {
    mocks.unwrap.mockReturnValue(refundEvent());
    mocks.userFindUnique.mockResolvedValue({ discordId: null });
    mocks.reconcileUserRoles.mockResolvedValue({
      ok: false,
      roleIds: [],
      error: "no guild or discordId",
    });

    const response = await POST(request());

    expect(response.status).toBe(200);
  });

  it("does not grant a succeeded payment whose live Whop state is reversed", async () => {
    mocks.unwrap.mockReturnValue(paymentSucceededEvent());
    mocks.retrievePayment.mockResolvedValue({
      id: "pay_1",
      settlement_amount: 99,
      refunded_amount: 99,
      auto_refunded: false,
      disputes: [],
      membership: { id: "membership_1", status: "completed" },
    });
    mocks.purchaseFindMany.mockResolvedValue([]);

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.grantLifetimeAccess).not.toHaveBeenCalled();
    expect(mocks.markCommissionRefunded).toHaveBeenCalledWith({
      chargeId: "pay_1",
    });
  });

  it("does not regrant a locally refunded payment after a stale success delivery", async () => {
    mocks.unwrap.mockReturnValue(paymentSucceededEvent());
    mocks.retrievePayment.mockResolvedValue({
      ...activeWhopPayment(),
    });
    mocks.purchaseFindFirst.mockResolvedValue({
      id: "purchase_1",
      status: "refunded",
    });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.grantLifetimeAccess).not.toHaveBeenCalled();
    expect(mocks.revokeLifetimeAccess).toHaveBeenCalledWith(
      "user_1",
      expect.stringContaining("local purchase already reversed"),
    );
  });

  it.each(["completed", "superseded"])(
    "acknowledges a duplicate success for an already %s Whop purchase",
    async (status) => {
      mocks.unwrap.mockReturnValue(paymentSucceededEvent());
      mocks.retrievePayment.mockResolvedValue({
        ...activeWhopPayment(),
      });
      mocks.purchaseFindFirst.mockResolvedValue({
        id: "purchase_1",
        status,
      });

      const response = await POST(request());

      expect(response.status).toBe(200);
      if (status === "completed") {
        expect(mocks.grantLifetimeAccess).toHaveBeenCalledWith("user_1", "tier_1");
      } else {
        expect(mocks.grantLifetimeAccess).not.toHaveBeenCalled();
      }
      expect(mocks.purchaseFindMany).not.toHaveBeenCalled();
      expect(mocks.revokeLifetimeAccess).not.toHaveBeenCalled();
    },
  );

  it("records a pending purchase before granting and completes it conditionally", async () => {
    mocks.unwrap.mockReturnValue(paymentSucceededEvent());
    mocks.retrievePayment.mockResolvedValue({
      ...activeWhopPayment(),
    });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.purchaseCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user_1",
        stripeSessionId: "whop_pay_1",
        status: "pending",
      }),
    });
    expect(mocks.purchaseCreate.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.grantLifetimeAccess.mock.invocationCallOrder[0],
    );
    expect(mocks.purchaseUpdateMany).toHaveBeenCalledWith({
      where: { id: "purchase_1", status: "pending" },
      data: { status: "completed" },
    });
  });

  it("fails closed when a paid Whop lifetime tier is below current access", async () => {
    mocks.unwrap.mockReturnValue(paymentSucceededEvent());
    mocks.retrievePayment.mockResolvedValue(activeWhopPayment());
    mocks.validateLifetimeTierFloor.mockResolvedValueOnce({
      allowed: false,
      targetPermissionLevel: 2,
      ownedPermissionLevel: 3,
    });

    const response = await POST(request());

    expect(response.status).toBe(500);
    expect(mocks.grantLifetimeAccess).not.toHaveBeenCalled();
    expect(mocks.purchaseCreate).not.toHaveBeenCalled();
    expect(mocks.notifyOwner).toHaveBeenCalledWith(
      expect.objectContaining({ source: "whop_fulfillment_blocked" }),
    );
  });

  it("keeps the canonical purchase completed and requests a retry when role sync fails", async () => {
    mocks.unwrap.mockReturnValue(paymentSucceededEvent());
    mocks.retrievePayment.mockResolvedValue({
      ...activeWhopPayment(),
    });
    mocks.userFindUnique.mockResolvedValue({
      id: "user_1",
      isLifetime: false,
      discordId: "discord_1",
    });
    mocks.syncUserRolesWithResult.mockResolvedValue({
      ok: false,
      roleIds: [],
      error: "Discord API unavailable",
    });

    const response = await POST(request());

    expect(response.status).toBe(500);
    expect(mocks.purchaseCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ status: "pending" }),
    });
    expect(mocks.purchaseUpdateMany).toHaveBeenCalledWith({
      where: { id: "purchase_1", status: "pending" },
      data: { status: "completed" },
    });
  });

  it("records Enterprise hours before granting so reversals can recompute access", async () => {
    mocks.unwrap.mockReturnValue(enterprisePaymentSucceededEvent());
    mocks.retrievePayment.mockResolvedValue({
      ...activeWhopPayment(),
      plan: { id: "plan_enterprise_hours" },
    });
    mocks.userFindUnique.mockResolvedValue({
      id: "user_1",
      permissionLevel: 0,
      discordId: null,
    });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.purchaseCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user_1",
        stripeSessionId: "whop_pay_1",
        status: "pending",
        grantedAccessJson: JSON.stringify([
          { type: "enterprise_hours", hours: 8 },
        ]),
      }),
    });
    expect(mocks.purchaseCreate.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.userUpdate.mock.invocationCallOrder[0],
    );
    expect(mocks.purchaseUpdateMany).toHaveBeenCalledWith({
      where: { id: "purchase_1", status: "pending" },
      data: { status: "completed" },
    });
  });

  it("does not grant when a reversal wins the pending-status race", async () => {
    mocks.unwrap.mockReturnValue(paymentSucceededEvent());
    mocks.retrievePayment.mockResolvedValue({
      ...activeWhopPayment(),
    });
    mocks.purchaseUpdateMany.mockResolvedValue({ count: 0 });
    mocks.purchaseFindUnique.mockResolvedValue({ status: "refunded" });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(mocks.grantLifetimeAccess).not.toHaveBeenCalled();
    expect(mocks.revokeLifetimeAccess).toHaveBeenCalledWith(
      "user_1",
      expect.stringContaining("reversed during fulfillment"),
    );
    expect(mocks.markCommissionRefunded).toHaveBeenCalledWith({
      chargeId: "pay_1",
    });
  });
});
