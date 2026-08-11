/**
 * Integration tests: Upsell API endpoint
 *
 * Tests POST /api/billing/upsell — tier upgrades, yearly switches, lifetime conversions.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// Mock dependencies
// ---------------------------------------------------------------------------

const mockDb = {
  subscriptionTier: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
  },
  subscription: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  purchase: {
    create: vi.fn(),
  },
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  product: {
    findUnique: vi.fn(),
  },
};

vi.mock("@/lib/db", () => ({ db: mockDb }));

const mockStripe = {
  checkout: {
    sessions: {
      retrieve: vi.fn(),
    },
  },
  subscriptions: {
    retrieve: vi.fn(),
    update: vi.fn(),
    cancel: vi.fn(),
    list: vi.fn(),
  },
  paymentMethods: {
    list: vi.fn(),
  },
  paymentIntents: {
    create: vi.fn(),
    retrieve: vi.fn(),
  },
  setupIntents: {
    retrieve: vi.fn(),
  },
};

vi.mock("@/lib/stripe", () => ({
  getStripeInstance: vi.fn(() => mockStripe),
  getOrCreateCustomer: vi.fn(),
  getAppUrl: vi.fn().mockReturnValue("http://localhost:3000"),
  grantLifetimeAccess: vi.fn(),
  // Used by handleGoLifetime (cross-currency guard) and the intent-based
  // upgrade path. Default to "no pin" / no-op so handlers reach their charge
  // logic under test.
  getCustomerPinnedCurrency: vi.fn().mockResolvedValue(null),
  grantSubscriptionAccess: vi.fn(),
  syncSubscriptionStatus: vi.fn(),
}));

vi.mock("@/lib/notify", () => ({ notify: vi.fn() }));
vi.mock("@/lib/permissions", () => ({ getSession: vi.fn() }));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const mockProTier = {
  id: "tier-pro",
  slug: "pro",
  name: "Builder",
  isActive: true,
  permissionLevel: 20,
  stripePriceId: "price_monthly_pro",
  stripeYearlyPriceId: "price_yearly_pro",
  stripeQuarterlyPriceId: "price_quarterly_pro",
  stripeLifetimePriceId: "price_lifetime_pro",
  lifetimePrice: 24999,
};

const mockEliteTier = {
  id: "tier-elite",
  slug: "elite",
  name: "Elite",
  isActive: true,
  permissionLevel: 30,
  stripePriceId: "price_monthly_elite",
  stripeYearlyPriceId: "price_yearly_elite",
  stripeQuarterlyPriceId: null,
  stripeLifetimePriceId: "price_lifetime_elite",
  lifetimePrice: 59999,
};

function makeRequest(body: Record<string, unknown>): NextRequest {
  return new Request("http://localhost:3000/api/billing/upsell", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

function mockAuthSession(userId = "user-1") {
  return { user: { id: userId } };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("POST /api/billing/upsell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.subscription.create.mockResolvedValue({});
    mockDb.subscription.update.mockResolvedValue({});
    mockDb.subscription.updateMany.mockResolvedValue({});
    mockDb.subscriptionTier.findUnique.mockResolvedValue(mockProTier);
  });

  // -------------------------------------------------------------------------
  // Auth & validation
  // -------------------------------------------------------------------------

  it("returns 401 when not authenticated", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValueOnce(null);

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ action: "switch_yearly", sessionId: "cs_123" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when action is missing", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ sessionId: "cs_123" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when sessionId is missing", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ action: "switch_yearly" }));
    expect(res.status).toBe(400);
  });

  it("returns 403 when session belongs to different user", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession("user-1") as any);

    mockStripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_123",
      customer: "cus_1",
      metadata: { userId: "user-99" }, // Different user
      subscription: "sub_1",
    });

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ action: "switch_yearly", sessionId: "cs_123" }));
    expect(res.status).toBe(403);
  });

  // -------------------------------------------------------------------------
  // switch_yearly
  // -------------------------------------------------------------------------

  it("switches monthly subscription to yearly", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);

    mockStripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_123",
      customer: "cus_1",
      subscription: "sub_monthly",
      metadata: { userId: "user-1", tierSlug: "pro", billing: "monthly" },
    });

    mockStripe.subscriptions.retrieve.mockResolvedValue({
      id: "sub_monthly",
      items: { data: [{ id: "si_1" }] },
      metadata: {},
    });
    mockStripe.subscriptions.update.mockResolvedValue({});

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ action: "switch_yearly", sessionId: "cs_123" }));

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.action).toBe("switch_yearly");

    expect(mockStripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_monthly",
      expect.objectContaining({
        items: [{ id: "si_1", price: "price_yearly_pro" }],
        proration_behavior: "create_prorations",
      }),
    );

    expect(mockDb.subscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { interval: "yearly" },
      }),
    );
  });

  it("returns 400 for switch_yearly when no subscription on session", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);

    mockStripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_123",
      customer: "cus_1",
      subscription: null,
      metadata: { userId: "user-1", tierSlug: "pro" },
    });

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ action: "switch_yearly", sessionId: "cs_123" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 for switch_yearly when yearly price not configured", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);

    mockStripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_123",
      customer: "cus_1",
      subscription: "sub_1",
      metadata: { userId: "user-1", tierSlug: "archive" },
    });

    // Tier without yearly price
    mockDb.subscriptionTier.findUnique.mockResolvedValue({
      ...mockProTier,
      stripeYearlyPriceId: null,
    });

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ action: "switch_yearly", sessionId: "cs_123" }));
    expect(res.status).toBe(400);
  });

  // -------------------------------------------------------------------------
  // go_lifetime
  // -------------------------------------------------------------------------

  it("charges lifetime fee and cancels subscription on go_lifetime", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);
    const { grantLifetimeAccess } = await import("@/lib/stripe");

    mockStripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_123",
      customer: "cus_1",
      subscription: "sub_monthly",
      metadata: { userId: "user-1", tierSlug: "pro" },
    });

    mockStripe.paymentMethods.list.mockResolvedValue({
      data: [{ id: "pm_card_1" }],
    });

    mockStripe.paymentIntents.create.mockResolvedValue({
      id: "pi_lifetime",
      status: "succeeded",
    });

    mockStripe.subscriptions.cancel.mockResolvedValue({});

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ action: "go_lifetime", sessionId: "cs_123" }));

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.action).toBe("go_lifetime");

    expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 24999,
        customer: "cus_1",
        payment_method: "pm_card_1",
        off_session: true,
        confirm: true,
      }),
      expect.objectContaining({
        idempotencyKey: expect.stringContaining("upsell_user-1_go_lifetime_"),
      }),
    );

    expect(mockStripe.subscriptions.cancel).toHaveBeenCalledWith("sub_monthly");
    expect(grantLifetimeAccess).toHaveBeenCalledWith("user-1", "tier-pro");

    // Local subscription should be canceled + new lifetime sub created
    expect(mockDb.subscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "canceled" }),
      }),
    );
    expect(mockDb.subscription.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ interval: "lifetime", status: "active" }),
      }),
    );
  });

  it("returns 400 for go_lifetime when no payment method on file", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);

    mockStripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_123",
      customer: "cus_1",
      subscription: "sub_1",
      metadata: { userId: "user-1", tierSlug: "pro" },
    });

    mockStripe.paymentMethods.list.mockResolvedValue({ data: [] });

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ action: "go_lifetime", sessionId: "cs_123" }));
    expect(res.status).toBe(400);
  });

  it("returns 402 for go_lifetime when payment fails", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);

    mockStripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_123",
      customer: "cus_1",
      subscription: "sub_1",
      metadata: { userId: "user-1", tierSlug: "pro" },
    });

    mockStripe.paymentMethods.list.mockResolvedValue({ data: [{ id: "pm_1" }] });
    mockStripe.paymentIntents.create.mockResolvedValue({
      id: "pi_fail",
      status: "requires_action",
    });

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ action: "go_lifetime", sessionId: "cs_123" }));
    expect(res.status).toBe(402);
  });

  // -------------------------------------------------------------------------
  // upgrade_tier
  // -------------------------------------------------------------------------

  it("upgrades subscription from Builder to Elite", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);

    mockStripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_123",
      customer: "cus_1",
      subscription: "sub_pro",
      metadata: { userId: "user-1", tierSlug: "pro", billing: "monthly" },
    });

    mockDb.subscriptionTier.findUnique.mockResolvedValue(mockEliteTier);

    mockStripe.subscriptions.retrieve.mockResolvedValue({
      id: "sub_pro",
      items: { data: [{ id: "si_1" }] },
    });

    mockStripe.subscriptions.update.mockResolvedValue({});

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({
      action: "upgrade_tier",
      sessionId: "cs_123",
      targetTierSlug: "elite",
    }));

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.action).toBe("upgrade_tier");

    expect(mockStripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_pro",
      expect.objectContaining({
        items: [{ id: "si_1", price: "price_monthly_elite" }],
      }),
    );

    expect(mockDb.subscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { tierId: "tier-elite" },
      }),
    );
  });

  it("uses yearly price for upgrade_tier when original billing was yearly", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);

    mockStripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_yearly",
      customer: "cus_1",
      subscription: "sub_yearly",
      metadata: { userId: "user-1", tierSlug: "pro", billing: "yearly" },
    });

    mockDb.subscriptionTier.findUnique.mockResolvedValue(mockEliteTier);

    mockStripe.subscriptions.retrieve.mockResolvedValue({
      id: "sub_yearly",
      items: { data: [{ id: "si_1" }] },
    });

    const { POST } = await import("@/app/api/billing/upsell/route");
    await POST(makeRequest({
      action: "upgrade_tier",
      sessionId: "cs_yearly",
      targetTierSlug: "elite",
    }));

    expect(mockStripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_yearly",
      expect.objectContaining({
        items: [{ id: "si_1", price: "price_yearly_elite" }],
      }),
    );
  });

  it("returns 400 for upgrade_tier without targetTierSlug", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);

    mockStripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_123",
      customer: "cus_1",
      subscription: "sub_1",
      metadata: { userId: "user-1" },
    });

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ action: "upgrade_tier", sessionId: "cs_123" }));
    expect(res.status).toBe(400);
  });

  // -------------------------------------------------------------------------
  // upgrade_tier — live Elements rail (payment_intent, no Checkout Session)
  // -------------------------------------------------------------------------

  /** Resolve the buyer's live Builder sub from Stripe for the intent path. */
  function mockLiveBuilderSub() {
    mockStripe.paymentIntents.retrieve.mockResolvedValue({
      id: "pi_1",
      customer: "cus_1",
      metadata: { userId: "user-1" },
      currency: "usd",
      amount: 9999,
    });
    // Status-aware: the just-purchased Builder sub is `active`; nothing trialing.
    // (Real Stripe never returns a sub in both lists.)
    const builderSub = {
      id: "sub_pro",
      metadata: {},
      items: {
        data: [
          {
            id: "si_1",
            price: {
              id: "price_monthly_pro",
              recurring: { interval: "month", interval_count: 1 },
            },
          },
        ],
      },
    };
    mockStripe.subscriptions.list.mockImplementation(
      ({ status }: { status: string }) =>
        Promise.resolve({ data: status === "active" ? [builderSub] : [] }),
    );
    // The authed buyer's own Stripe customer matches the intent's customer.
    mockDb.user.findUnique.mockResolvedValue({ stripeCustomerId: "cus_1" });
    // Target tier = Elite; current tier (resolved by price id) = Builder.
    mockDb.subscriptionTier.findUnique.mockResolvedValue(mockEliteTier);
    mockDb.subscriptionTier.findFirst.mockResolvedValue(mockProTier);
    mockStripe.subscriptions.update.mockResolvedValue({});
  }

  it("upgrades Builder to Elite from a payment_intent (no sessionId)", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);
    mockLiveBuilderSub();

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(
      makeRequest({
        action: "upgrade_tier",
        paymentIntent: "pi_1",
        targetTierSlug: "elite",
      }),
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.action).toBe("upgrade_tier");

    // Swaps to the Elite monthly price with immediate proration.
    expect(mockStripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_pro",
      expect.objectContaining({
        items: [{ id: "si_1", price: "price_monthly_elite" }],
        proration_behavior: "always_invoice",
      }),
      expect.objectContaining({
        idempotencyKey: "upsell_upgrade_sub_pro_elite",
      }),
    );
    expect(mockDb.subscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { tierId: "tier-elite" } }),
    );
  });

  it("rejects an intent that belongs to another user (403, no charge)", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession("user-1") as any);
    mockStripe.paymentIntents.retrieve.mockResolvedValue({
      id: "pi_x",
      customer: "cus_1",
      metadata: { userId: "user-99" },
    });

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(
      makeRequest({
        action: "upgrade_tier",
        paymentIntent: "pi_x",
        targetTierSlug: "elite",
      }),
    );
    expect(res.status).toBe(403);
    expect(mockStripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("rejects an intent whose customer is not the caller's own (403, no charge)", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession("user-1") as any);
    // Intent has no userId metadata but resolves to a DIFFERENT customer than
    // the caller's own — the victim-charge vector. Must 403 before any charge.
    mockStripe.paymentIntents.retrieve.mockResolvedValue({
      id: "pi_victim",
      customer: "cus_victim",
      metadata: {},
      currency: "usd",
      amount: 9999,
    });
    mockDb.user.findUnique.mockResolvedValue({ stripeCustomerId: "cus_1" });

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(
      makeRequest({
        action: "upgrade_tier",
        paymentIntent: "pi_victim",
        targetTierSlug: "elite",
      }),
    );
    expect(res.status).toBe(403);
    expect(mockStripe.subscriptions.list).not.toHaveBeenCalled();
    expect(mockStripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("is idempotent: a repeat accept when already on Elite 400s without charging", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);
    mockLiveBuilderSub();
    // The live sub is already on Elite (current tier resolves to Elite).
    mockDb.subscriptionTier.findFirst.mockResolvedValue(mockEliteTier);

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(
      makeRequest({
        action: "upgrade_tier",
        paymentIntent: "pi_1",
        targetTierSlug: "elite",
      }),
    );
    expect(res.status).toBe(400);
    expect(mockStripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("returns 409 without charging when the base sub has not activated yet", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);
    mockStripe.paymentIntents.retrieve.mockResolvedValue({
      id: "pi_1",
      customer: "cus_1",
      metadata: { userId: "user-1" },
      currency: "usd",
      amount: 9999,
    });
    mockDb.user.findUnique.mockResolvedValue({ stripeCustomerId: "cus_1" });
    // Neither active nor trialing subs exist yet (webhook/payment still settling).
    mockStripe.subscriptions.list.mockResolvedValue({ data: [] });

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(
      makeRequest({
        action: "upgrade_tier",
        paymentIntent: "pi_1",
        targetTierSlug: "elite",
      }),
    );
    expect(res.status).toBe(409);
    expect(mockStripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("ignores an unrelated non-tier sub and upgrades only the Builder sub", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);
    mockStripe.paymentIntents.retrieve.mockResolvedValue({
      id: "pi_1",
      customer: "cus_1",
      metadata: { userId: "user-1" },
      currency: "usd",
      amount: 9999,
    });
    mockDb.user.findUnique.mockResolvedValue({ stripeCustomerId: "cus_1" });
    mockDb.subscriptionTier.findUnique.mockResolvedValue(mockEliteTier);

    // A non-tier recurring sub (e.g. Care Plan) is ALSO active alongside Builder.
    const careSub = {
      id: "sub_care",
      metadata: {},
      items: { data: [{ id: "si_care", price: { id: "price_care_plan", recurring: { interval: "month", interval_count: 1 } } }] },
    };
    const builderSub = {
      id: "sub_pro",
      metadata: {},
      items: { data: [{ id: "si_1", price: { id: "price_monthly_pro", recurring: { interval: "month", interval_count: 1 } } }] },
    };
    mockStripe.subscriptions.list.mockImplementation(
      ({ status }: { status: string }) =>
        Promise.resolve({ data: status === "active" ? [careSub, builderSub] : [] }),
    );
    // Only the Builder price maps to a tier; the Care Plan price maps to none.
    mockDb.subscriptionTier.findFirst.mockImplementation(({ where }: any) =>
      Promise.resolve(where.OR[0].stripePriceId === "price_monthly_pro" ? mockProTier : null),
    );
    mockStripe.subscriptions.update.mockResolvedValue({});

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(
      makeRequest({ action: "upgrade_tier", paymentIntent: "pi_1", targetTierSlug: "elite" }),
    );

    expect(res.status).toBe(200);
    // The Care Plan sub is untouched; only the Builder sub is swapped to Elite.
    expect(mockStripe.subscriptions.update).toHaveBeenCalledTimes(1);
    expect(mockStripe.subscriptions.update).toHaveBeenCalledWith(
      "sub_pro",
      expect.objectContaining({ items: [{ id: "si_1", price: "price_monthly_elite" }] }),
      expect.anything(),
    );
  });

  it("400s a quarterly buyer instead of silently moving them to monthly Elite", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);
    mockStripe.paymentIntents.retrieve.mockResolvedValue({
      id: "pi_1",
      customer: "cus_1",
      metadata: { userId: "user-1" },
      currency: "usd",
      amount: 9999,
    });
    mockDb.user.findUnique.mockResolvedValue({ stripeCustomerId: "cus_1" });
    // Elite has no quarterly price (fixture: stripeQuarterlyPriceId: null).
    mockDb.subscriptionTier.findUnique.mockResolvedValue(mockEliteTier);
    mockDb.subscriptionTier.findFirst.mockResolvedValue(mockProTier);

    const quarterlySub = {
      id: "sub_q",
      metadata: {},
      items: { data: [{ id: "si_q", price: { id: "price_quarterly_pro", recurring: { interval: "month", interval_count: 3 } } }] },
    };
    mockStripe.subscriptions.list.mockImplementation(
      ({ status }: { status: string }) =>
        Promise.resolve({ data: status === "active" ? [quarterlySub] : [] }),
    );

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(
      makeRequest({ action: "upgrade_tier", paymentIntent: "pi_1", targetTierSlug: "elite" }),
    );
    expect(res.status).toBe(400);
    expect(mockStripe.subscriptions.update).not.toHaveBeenCalled();
  });

  it("409s without charging when two upgradeable tier subs are ambiguous", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);
    mockStripe.paymentIntents.retrieve.mockResolvedValue({
      id: "pi_1",
      customer: "cus_1",
      metadata: { userId: "user-1" },
      currency: "usd",
      amount: 9999,
    });
    mockDb.user.findUnique.mockResolvedValue({ stripeCustomerId: "cus_1" });
    mockDb.subscriptionTier.findUnique.mockResolvedValue(mockEliteTier);
    // Two active subs both below Elite (drift) — refuse to guess which to charge.
    const sub = (id: string) => ({
      id,
      metadata: {},
      items: { data: [{ id: `si_${id}`, price: { id: "price_monthly_pro", recurring: { interval: "month", interval_count: 1 } } }] },
    });
    mockStripe.subscriptions.list.mockImplementation(
      ({ status }: { status: string }) =>
        Promise.resolve({ data: status === "active" ? [sub("a"), sub("b")] : [] }),
    );
    mockDb.subscriptionTier.findFirst.mockResolvedValue(mockProTier);

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(
      makeRequest({ action: "upgrade_tier", paymentIntent: "pi_1", targetTierSlug: "elite" }),
    );
    expect(res.status).toBe(409);
    expect(mockStripe.subscriptions.update).not.toHaveBeenCalled();
  });

  // -------------------------------------------------------------------------
  // Unknown action
  // -------------------------------------------------------------------------

  it("returns 400 for unknown action", async () => {
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(mockAuthSession() as any);

    mockStripe.checkout.sessions.retrieve.mockResolvedValue({
      id: "cs_123",
      customer: "cus_1",
      metadata: { userId: "user-1" },
    });

    const { POST } = await import("@/app/api/billing/upsell/route");
    const res = await POST(makeRequest({ action: "fly_to_moon", sessionId: "cs_123" }));
    expect(res.status).toBe(400);
  });
});

