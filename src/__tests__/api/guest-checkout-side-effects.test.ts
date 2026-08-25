import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  db: {
    product: { findUnique: vi.fn(), findMany: vi.fn() },
    purchase: { findFirst: vi.fn(), findMany: vi.fn() },
    user: { findUnique: vi.fn(), update: vi.fn() },
    subscriptionTier: { findUnique: vi.fn() },
    subscription: { findFirst: vi.fn() },
    enterpriseApplication: { findUnique: vi.fn() },
  },
  getSession: vi.fn(),
  ensureGuestUser: vi.fn(),
  sendGuestSetPassword: vi.fn(),
  linkReferralOnSignup: vi.fn(),
  checkAuthRateLimit: vi.fn(),
  authRateLimitKey: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/guest-checkout", () => ({
  ensureGuestUser: mocks.ensureGuestUser,
  sendGuestSetPassword: mocks.sendGuestSetPassword,
  backfillUserEmail: vi.fn(),
}));
vi.mock("@/lib/referral", () => ({ linkReferralOnSignup: mocks.linkReferralOnSignup }));
vi.mock("@/lib/auth-rate-limit", () => ({
  checkAuthRateLimit: mocks.checkAuthRateLimit,
  authRateLimitKey: mocks.authRateLimitKey,
}));
vi.mock("@/lib/stripe", () => ({
  getStripeInstance: vi.fn(),
  getOrCreateCustomer: vi.fn(),
  getCustomerPinnedCurrency: vi.fn(),
  upsertSubscriptionRecord: vi.fn(),
  validateLifetimeTierFloor: vi.fn(),
}));
vi.mock("@/lib/billing-tier", () => ({ resolveBillingTier: vi.fn(async () => null) }));
vi.mock("@/lib/access-control", () => ({
  ACCESS_LEVEL: { BUILDER: 2, ELITE: 3 },
  entitlementsFor: vi.fn(async () => ({ isMember: false, isLifetime: false, effectiveLevel: 0 })),
}));
vi.mock("@/lib/xray-slots-db", () => ({
  xraySlotStatus: vi.fn(async () => ({ full: false })),
  recordXrayOverflow: vi.fn(),
}));
vi.mock("next-intl/server", () => ({ getTranslations: vi.fn() }));

function post(url: string, body: Record<string, unknown>) {
  return new NextRequest(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-real-ip": "203.0.113.10" },
    body: JSON.stringify(body),
  });
}

function approvedProduct() {
  return {
    id: "product-1",
    slug: "server-audit",
    title: "Mutable title",
    description: "Mutable description",
    outcomePromise: "Mutable outcome",
    price: 7_999,
    type: "service",
    isActive: true,
    stripePriceId: null,
    accessGrantsJson: "[]",
    deliveryChannel: "ticket",
    membershipRequired: false,
  };
}

describe("guest checkout pre-mutation boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue(null);
    mocks.ensureGuestUser.mockResolvedValue({ ok: true, userId: "guest-1", created: true });
    mocks.checkAuthRateLimit.mockResolvedValue({ allowed: true });
    mocks.authRateLimitKey.mockReturnValue("ip-only");
    mocks.db.product.findMany.mockResolvedValue([]);
    mocks.db.purchase.findMany.mockResolvedValue([]);
    mocks.db.purchase.findFirst.mockResolvedValue(null);
  });

  it("does not create or email a guest for an unknown one-time product", async () => {
    mocks.db.product.findUnique.mockResolvedValue(null);
    const { POST } = await import("@/app/api/billing/products/intent/route");

    const response = await POST(post("/api/billing/products/intent", {
      productId: "invented-product",
      email: "rotate-1@example.com",
    }));

    expect(response.status).toBe(404);
    expect(mocks.ensureGuestUser).not.toHaveBeenCalled();
    expect(mocks.sendGuestSetPassword).not.toHaveBeenCalled();
  });

  it("does not create or email a guest for a cart containing an unknown product", async () => {
    const { POST } = await import("@/app/api/billing/cart-checkout/route");

    const response = await POST(post("/api/billing/cart-checkout", {
      items: [{ productId: "invented-product", qty: 1 }],
      email: "rotate-2@example.com",
    }));

    expect(response.status).toBe(400);
    expect(mocks.ensureGuestUser).not.toHaveBeenCalled();
    expect(mocks.sendGuestSetPassword).not.toHaveBeenCalled();
  });

  it("does not create or email a guest for an unknown membership tier", async () => {
    mocks.db.subscriptionTier.findUnique.mockResolvedValue(null);
    const { POST } = await import("@/app/api/billing/intent/route");

    const response = await POST(post("/api/billing/intent", {
      tierSlug: "invented-tier",
      billing: "monthly",
      email: "rotate-3@example.com",
    }));

    expect(response.status).toBe(404);
    expect(mocks.ensureGuestUser).not.toHaveBeenCalled();
    expect(mocks.sendGuestSetPassword).not.toHaveBeenCalled();
  });

  it.each(["quarterly", "lifetime"])(
    "rejects a crafted new Membership %s checkout before guest or billing writes",
    async (billing) => {
      const { POST } = await import("@/app/api/billing/intent/route");

      const response = await POST(post("/api/billing/intent", {
        tierSlug: "pro",
        billing,
        email: "rotate-cadence@example.com",
      }));

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({
        detail: "unsupported_public_billing_cadence",
      });
      expect(mocks.ensureGuestUser).not.toHaveBeenCalled();
      expect(mocks.sendGuestSetPassword).not.toHaveBeenCalled();
    },
  );

  it("rejects a retired membership add-on before creating a guest", async () => {
    mocks.db.subscriptionTier.findUnique.mockResolvedValue({
      id: "tier-pro",
      slug: "pro",
      name: "Membership",
      isActive: true,
      stripePriceId: "price_membership_monthly",
    });
    mocks.db.product.findMany.mockResolvedValue([
      {
        id: "retired-addon",
        slug: "strategy-sessions-3pack",
        title: "Retired calls",
        description: "Retired",
        outcomePromise: "Retired",
        price: 15_000,
        type: "service",
        isActive: true,
        stripePriceId: null,
        accessGrantsJson: "[]",
        deliveryChannel: "ticket",
        membershipRequired: false,
      },
    ]);
    const { POST } = await import("@/app/api/billing/intent/route");

    const response = await POST(post("/api/billing/intent", {
      tierSlug: "pro",
      billing: "monthly",
      email: "retired-addon@example.com",
      orderBumpProductIds: ["retired-addon"],
    }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      detail: "order_bump_unavailable",
    });
    expect(mocks.ensureGuestUser).not.toHaveBeenCalled();
  });

  it("uses one IP-only signup bucket when a caller rotates guest emails", async () => {
    mocks.db.product.findUnique.mockResolvedValue(approvedProduct());
    mocks.ensureGuestUser.mockResolvedValue({ ok: false, reason: "invalid_email" });
    const { POST } = await import("@/app/api/billing/products/intent/route");

    await POST(post("/api/billing/products/intent", {
      productId: "server-audit",
      email: "rotate-a@example.com",
    }));
    await POST(post("/api/billing/products/intent", {
      productId: "server-audit",
      email: "rotate-b@example.com",
    }));

    expect(mocks.authRateLimitKey).toHaveBeenCalledTimes(2);
    for (const call of mocks.authRateLimitKey.mock.calls) {
      expect(call).toHaveLength(1);
    }
  });
});
