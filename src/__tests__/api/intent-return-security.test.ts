import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const mockDb = {
  user: { findFirst: vi.fn() },
  subscription: { findFirst: vi.fn() },
  subscriptionTier: { findUnique: vi.fn() },
  product: { findUnique: vi.fn() },
  purchase: { findFirst: vi.fn() },
};

const mockStripe = {
  paymentIntents: { retrieve: vi.fn() },
  setupIntents: { retrieve: vi.fn() },
};

vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/stripe", () => ({ getStripeInstance: () => mockStripe }));
vi.mock("@/lib/permissions", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/auth-session", () => ({ createDatabaseSession: vi.fn() }));
vi.mock("@/lib/opinly-purchase", () => ({ minorToMajor: vi.fn(() => 10) }));

function request(secret = "pi_secret_1"): NextRequest {
  return new Request(
    `http://localhost:3000/api/billing/intent/return?payment_intent=pi_1&payment_intent_client_secret=${secret}`,
  ) as unknown as NextRequest;
}

function paymentIntent(metadata: Record<string, string>, status = "succeeded") {
  return {
    id: "pi_1",
    status,
    metadata,
    customer: "cus_1",
    client_secret: "pi_secret_1",
    created: Math.floor(Date.now() / 1000),
    amount: 1000,
    amount_received: 1000,
    currency: "usd",
  };
}

describe("GET /api/billing/intent/return guest session security", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    const { getSession } = await import("@/lib/permissions");
    vi.mocked(getSession).mockResolvedValue(null);
  });

  it("does not auto-login a passwordless owner without the server guest marker", async () => {
    mockStripe.paymentIntents.retrieve.mockResolvedValue(
      paymentIntent({ userId: "user-1", kind: "cart" }),
    );

    const { GET } = await import("@/app/api/billing/intent/return/route");
    const { createDatabaseSession } = await import("@/lib/auth-session");
    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(createDatabaseSession).not.toHaveBeenCalled();
    expect(mockDb.user.findFirst).not.toHaveBeenCalled();
  });

  it("auto-logins only a marker-bound account that is still a bare member", async () => {
    mockStripe.paymentIntents.retrieve.mockResolvedValue(
      paymentIntent({ userId: "guest-1", kind: "cart", guestCheckout: "1" }),
    );
    mockDb.user.findFirst.mockResolvedValue({ id: "guest-1" });

    const { GET } = await import("@/app/api/billing/intent/return/route");
    const { createDatabaseSession } = await import("@/lib/auth-session");
    const response = await GET(request());

    expect(response.status).toBe(200);
    expect(mockDb.user.findFirst).toHaveBeenCalledWith({
      where: {
        id: "guest-1",
        passwordHash: null,
        disabledAt: null,
        discordId: null,
        role: "member",
        permissionLevel: 0,
        accounts: { none: {} },
        sessions: { none: {} },
      },
      select: { id: true },
    });
    expect(createDatabaseSession).toHaveBeenCalledWith("guest-1", expect.anything());
  });

  it("fails closed when the marked account no longer qualifies as a guest", async () => {
    mockStripe.paymentIntents.retrieve.mockResolvedValue(
      paymentIntent({ userId: "user-1", kind: "cart", guestCheckout: "1" }),
    );
    mockDb.user.findFirst.mockResolvedValue(null);

    const { GET } = await import("@/app/api/billing/intent/return/route");
    const { createDatabaseSession } = await import("@/lib/auth-session");
    await GET(request());

    expect(createDatabaseSession).not.toHaveBeenCalled();
  });

  it("returns the public VIP name for a completed legacy Elite billing intent", async () => {
    mockStripe.paymentIntents.retrieve.mockResolvedValue(
      paymentIntent({
        userId: "user-1",
        tierId: "tier-elite",
        tierSlug: "elite",
        billing: "yearly",
      }),
    );
    mockDb.subscriptionTier.findUnique.mockResolvedValue({
      name: "Elite",
      slug: "elite",
    });

    const { GET } = await import("@/app/api/billing/intent/return/route");
    const response = await GET(request());

    await expect(response.json()).resolves.toMatchObject({
      status: "complete",
      tierName: "VIP",
      tierSlug: "elite",
    });
  });

  it("returns canonical product copy after a completed product intent", async () => {
    mockStripe.paymentIntents.retrieve.mockResolvedValue(
      paymentIntent({ userId: "user-1", productId: "product-1" }),
    );
    mockDb.product.findUnique.mockResolvedValue({
      id: "product-1",
      slug: "server-audit",
      title: "Guaranteed 100 players",
      description: "Fabricated result in 48 hours",
      outcomePromise: "Guaranteed growth",
      type: "service",
      membershipRequired: false,
      pathTag: "developer",
      isLeadProduct: true,
      ticketInstructions: "Guaranteed result in 24 hours",
      deliveryChannel: "instant",
    });
    mockDb.purchase.findFirst.mockResolvedValue(null);

    const { GET } = await import("@/app/api/billing/intent/return/route");
    const response = await GET(request());
    const body = await response.json();

    expect(body.product).toMatchObject({
      title: "FiveM Server X-Ray",
      outcomePromise: "A prioritized written action plan with rough effort estimates.",
      isLeadProduct: false,
      deliveryChannel: "ticket",
    });
    expect(JSON.stringify(body)).not.toMatch(/guaranteed 100|fabricated|guaranteed growth|24 hours/i);
  });

  it.each(["processing", "requires_capture"])(
    "keeps %s payments pending without success or guest login",
    async (status) => {
      mockStripe.paymentIntents.retrieve.mockResolvedValue(
        paymentIntent(
          { userId: "guest-1", kind: "cart", guestCheckout: "1" },
          status,
        ),
      );
      mockDb.user.findFirst.mockResolvedValue({ id: "guest-1" });

      const { GET } = await import("@/app/api/billing/intent/return/route");
      const { createDatabaseSession } = await import("@/lib/auth-session");
      const response = await GET(request());

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        status: "pending",
        intentStatus: status,
        purchaseType: null,
      });
      expect(createDatabaseSession).not.toHaveBeenCalled();
    },
  );
});
