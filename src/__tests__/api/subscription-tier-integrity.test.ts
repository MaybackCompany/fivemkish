import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const { mockDb, mockStripe, mockSession, mockFinalize, mockRevoke, mockReconcile, mockEmailSend } =
  vi.hoisted(() => ({
    mockDb: {
      subscription: {
        findFirst: vi.fn(),
        update: vi.fn(),
      },
      subscriptionTier: {
        findUnique: vi.fn(),
        findFirst: vi.fn(),
      },
      cancelFeedback: {
        create: vi.fn(),
        updateMany: vi.fn(),
      },
      user: { findUnique: vi.fn() },
      emailLog: { findUnique: vi.fn(), create: vi.fn() },
    },
    mockStripe: {
      subscriptions: {
        retrieve: vi.fn(),
        update: vi.fn(),
      },
      prices: { retrieve: vi.fn() },
    },
    mockSession: vi.fn(),
    mockFinalize: vi.fn(),
    mockRevoke: vi.fn(),
    mockReconcile: vi.fn(),
    mockEmailSend: vi.fn(),
  }));

vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/permissions", () => ({ getSession: mockSession }));
vi.mock("@/lib/stripe", () => ({
  getStripeInstance: () => mockStripe,
  syncSubscriptionStatus: vi.fn(),
  finalizePaidPendingTierChange: mockFinalize,
  revokeSubscriptionAccess: mockRevoke,
}));
vi.mock("@/lib/discord-roles", () => ({ reconcileUserRoles: mockReconcile }));
vi.mock("@/lib/email/sender", () => ({
  EmailSender: { send: mockEmailSend },
}));

function request(path: string, body: Record<string, unknown>): NextRequest {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

const currentSubscription = {
  id: "local-sub",
  userId: "user-1",
  stripeSubscriptionId: "sub_1",
  interval: "monthly",
  status: "active",
  cancelAtPeriodEnd: false,
  tierId: "builder",
  tier: {
    id: "builder",
    slug: "pro",
    name: "Builder",
    permissionLevel: 2,
    stripeYearlyPriceId: "price_pro_year",
    price: 4_900,
    yearlyPrice: 39_900,
  },
};

describe("subscription tier integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSession.mockResolvedValue({ user: { id: "user-1" } });
    mockDb.subscription.findFirst.mockResolvedValue(currentSubscription);
    mockDb.subscription.update.mockResolvedValue({});
    mockDb.cancelFeedback.create.mockResolvedValue({});
    mockDb.cancelFeedback.updateMany.mockResolvedValue({ count: 1 });
    mockStripe.subscriptions.retrieve.mockResolvedValue({
      id: "sub_1",
      currency: "eur",
      metadata: { tierId: "builder" },
      items: { data: [{ id: "si_1", price: { id: "price_builder" } }] },
    });
    mockStripe.subscriptions.update.mockResolvedValue({
      id: "sub_1",
      status: "active",
      pending_update: { expires_at: 1_900_000_000 },
      metadata: {
        userId: "user-1",
        pendingTierId: "elite",
        pendingTierPriceId: "price_elite",
      },
      items: { data: [{ id: "si_1", price: { id: "price_builder" } }] },
    });
    mockFinalize.mockResolvedValue({ finalized: false });
    mockEmailSend.mockResolvedValue({ success: true });
    mockDb.user.findUnique.mockResolvedValue({
      email: "member@example.com",
      displayName: "Alex",
      emailOptOut: false,
    });
    mockDb.emailLog.findUnique.mockResolvedValue(null);
    mockDb.emailLog.create.mockResolvedValue({});
    mockStripe.prices.retrieve.mockImplementation(async (priceId: string) => ({
      currency: "eur",
      unit_amount:
        priceId === "price_elite"
          ? 19_900
          : priceId === "price_elite_year"
            ? 166_900
            : priceId === "price_pro_year"
              ? 39_900
              : 4_900,
      currency_options: {},
    }));
    mockRevoke.mockResolvedValue(undefined);
    mockReconcile.mockResolvedValue({ ok: true, roleIds: [] });
  });

  it("keeps local tier/access unchanged while an upgrade proration is unpaid", async () => {
    mockDb.subscriptionTier.findUnique.mockResolvedValue({
      id: "elite",
      slug: "elite",
      name: "Elite",
      isActive: true,
      visible: true,
      permissionLevel: 3,
      stripePriceId: "price_elite",
      stripeYearlyPriceId: "price_elite_year",
      stripeQuarterlyPriceId: null,
      price: 9_900,
      yearlyPrice: 99_000,
      quarterlyPrice: null,
    });

    const { POST } = await import("@/app/api/billing/tier-upgrade/route");
    const response = await POST(
      request("/api/billing/tier-upgrade", { targetTierSlug: "elite" }),
    );

    expect(response.status).toBe(402);
    expect(mockStripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_1",
      expect.objectContaining({
        payment_behavior: "pending_if_incomplete",
        proration_behavior: "always_invoice",
        metadata: expect.objectContaining({
          pendingTierId: "elite",
          pendingTierPriceId: "price_elite",
        }),
      }),
    );
    expect(mockDb.subscription.update).not.toHaveBeenCalled();
    expect(mockRevoke).not.toHaveBeenCalled();
  });

  it("fails closed before a Stripe tier swap when its EUR option differs from the public offer", async () => {
    mockDb.subscriptionTier.findUnique.mockResolvedValue({
      id: "elite",
      slug: "elite",
      name: "Elite",
      isActive: true,
      visible: true,
      permissionLevel: 3,
      stripePriceId: "price_elite",
      stripeYearlyPriceId: "price_elite_year",
      stripeQuarterlyPriceId: null,
      price: 9_900,
      yearlyPrice: 99_000,
      quarterlyPrice: null,
    });
    mockStripe.prices.retrieve.mockResolvedValue({
      currency: "eur",
      unit_amount: 9_900,
      currency_options: {},
    });

    const { POST } = await import("@/app/api/billing/tier-upgrade/route");
    const response = await POST(
      request("/api/billing/tier-upgrade", { targetTierSlug: "elite" }),
    );

    expect(response.status).toBe(503);
    expect(mockStripe.prices.retrieve).toHaveBeenCalledWith("price_elite", {
      expand: ["currency_options"],
    });
    expect(mockStripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("emails the configured canonical EUR amount after a paid VIP upgrade", async () => {
    mockFinalize.mockResolvedValue({ finalized: true });
    mockDb.subscriptionTier.findUnique.mockResolvedValue({
      id: "elite",
      slug: "elite",
      name: "Elite",
      isActive: true,
      visible: true,
      permissionLevel: 3,
      stripePriceId: "price_elite",
      stripeYearlyPriceId: "price_elite_year",
      stripeQuarterlyPriceId: null,
      price: 9_900,
      yearlyPrice: 99_000,
      quarterlyPrice: null,
    });

    const { POST } = await import("@/app/api/billing/tier-upgrade/route");
    const response = await POST(
      request("/api/billing/tier-upgrade", { targetTierSlug: "elite" }),
    );

    expect(response.status).toBe(200);
    await vi.waitFor(() => {
      expect(mockEmailSend).toHaveBeenCalledWith(
        "conversion.sendTierUpgradeConfirmation",
        expect.anything(),
        expect.objectContaining({
          fromTierName: "Membership",
          toTierName: "VIP",
          newPriceCents: 19_900,
          currency: "eur",
          intervalLabel: "month",
        }),
      );
    });
  });

  it("emails €399 from the configured price after a Membership yearly switch", async () => {
    const { POST } = await import("@/app/api/billing/yearly-upgrade/route");
    const response = await POST(
      request("/api/billing/yearly-upgrade", {}),
    );

    expect(response.status).toBe(200);
    await vi.waitFor(() => {
      expect(mockEmailSend).toHaveBeenCalledWith(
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

  it("also keeps the generic subscription upgrade pending and ungranted", async () => {
    mockDb.subscriptionTier.findUnique.mockResolvedValue({
      id: "elite",
      isActive: true,
      visible: true,
      permissionLevel: 3,
      stripePriceId: "price_elite",
      stripeYearlyPriceId: "price_elite_year",
    });

    const { PUT } = await import("@/app/api/billing/subscription/route");
    const response = await PUT(
      request("/api/billing/subscription", { newTierId: "elite" }),
    );

    expect(response.status).toBe(402);
    expect(mockStripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_1",
      expect.objectContaining({
        payment_behavior: "pending_if_incomplete",
        metadata: expect.objectContaining({
          pendingTierId: "elite",
          pendingTierPriceId: "price_elite",
        }),
      }),
    );
    expect(mockDb.subscription.update).not.toHaveBeenCalled();
    expect(mockRevoke).not.toHaveBeenCalled();
  });

  it("rejects a same-or-higher retention target before touching Stripe", async () => {
    mockDb.subscriptionTier.findFirst.mockResolvedValue({
      id: "elite",
      isActive: true,
      visible: true,
      permissionLevel: 3,
    });

    const { POST } = await import("@/app/api/billing/retention/route");
    const response = await POST(
      request("/api/billing/retention", {
        offerType: "downgrade",
        downgradeTierId: "elite",
      }),
    );

    expect(response.status).toBe(400);
    expect(mockStripe.subscriptions.retrieve).not.toHaveBeenCalled();
    expect(mockStripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("rejects a hidden cancellation-flow downgrade target", async () => {
    mockDb.subscriptionTier.findFirst.mockResolvedValue(null);

    const { POST } = await import("@/app/api/billing/cancel/route");
    const response = await POST(
      request("/api/billing/cancel", {
        reason: "price",
        outcome: "downgraded",
        newTierId: "private-tier",
      }),
    );

    expect(response.status).toBe(404);
    expect(mockDb.subscriptionTier.findFirst).toHaveBeenCalledWith({
      where: { id: "private-tier", isActive: true, visible: true },
    });
    expect(mockStripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("rejects Builder-to-Elite as a cancellation-flow downgrade", async () => {
    mockDb.subscriptionTier.findFirst.mockResolvedValue({
      id: "elite",
      isActive: true,
      visible: true,
      permissionLevel: 3,
    });

    const { POST } = await import("@/app/api/billing/cancel/route");
    const response = await POST(
      request("/api/billing/cancel", {
        reason: "price",
        outcome: "downgraded",
        newTierId: "elite",
      }),
    );

    expect(response.status).toBe(400);
    expect(mockStripe.subscriptions.retrieve).not.toHaveBeenCalled();
    expect(mockStripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("recomputes canonical access and reconciles roles after retention downgrade", async () => {
    mockDb.subscriptionTier.findFirst.mockResolvedValue({
      id: "archive",
      isActive: true,
      visible: true,
      permissionLevel: 1,
      stripePriceId: "price_archive",
      stripeYearlyPriceId: "price_archive_year",
    });

    const { POST } = await import("@/app/api/billing/retention/route");
    const response = await POST(
      request("/api/billing/retention", {
        offerType: "downgrade",
        downgradeTierId: "archive",
      }),
    );

    expect(response.status).toBe(200);
    expect(mockDb.subscription.update).toHaveBeenCalledWith({
      where: { id: "local-sub" },
      data: expect.objectContaining({ tierId: "archive" }),
    });
    expect(mockRevoke).toHaveBeenCalledWith("user-1");
    expect(mockReconcile).toHaveBeenCalledWith("user-1");
  });

  it("recomputes canonical access and reconciles roles after direct downgrade", async () => {
    mockDb.subscriptionTier.findUnique.mockResolvedValue({
      id: "archive",
      isActive: true,
      visible: true,
      permissionLevel: 1,
      stripePriceId: "price_archive",
      stripeYearlyPriceId: "price_archive_year",
    });

    const { PUT } = await import("@/app/api/billing/subscription/route");
    const response = await PUT(
      request("/api/billing/subscription", { newTierId: "archive" }),
    );

    expect(response.status).toBe(200);
    expect(mockRevoke).toHaveBeenCalledWith("user-1");
    expect(mockReconcile).toHaveBeenCalledWith("user-1");
  });
});
