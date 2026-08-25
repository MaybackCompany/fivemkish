import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  db: {
    product: { findUnique: vi.fn() },
    subscription: { findFirst: vi.fn() },
    purchase: { findFirst: vi.fn() },
    user: { findUnique: vi.fn() },
  },
  getSession: vi.fn(),
  getOrCreateCustomer: vi.fn(),
  createCheckout: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/stripe", () => ({
  getStripeInstance: () => ({
    checkout: { sessions: { create: mocks.createCheckout } },
  }),
  getOrCreateCustomer: mocks.getOrCreateCustomer,
  getAppUrl: () => "https://fivemcoach.com",
}));
vi.mock("@/lib/lead-upsell", () => ({ verifyLeadUpsell: vi.fn() }));

function request(productId: string) {
  return new NextRequest("http://localhost/api/billing/products/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ productId }),
  });
}

function product(overrides: Record<string, unknown> = {}) {
  return {
    id: "prod-real",
    slug: "server-audit",
    title: "Server review",
    description: "A scoped review",
    outcomePromise: "A prioritized written action plan with rough effort estimates.",
    isActive: true,
    price: 9_900,
    type: "service",
    stripePriceId: null,
    accessGrantsJson: "[]",
    deliveryChannel: "ticket",
    membershipRequired: false,
    ...overrides,
  };
}

describe("legacy product checkout safety", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
    mocks.db.purchase.findFirst.mockResolvedValue(null);
    mocks.db.user.findUnique.mockResolvedValue({
      email: "buyer@example.com",
      displayName: "Buyer",
    });
    mocks.getOrCreateCustomer.mockResolvedValue("cus_1");
    mocks.createCheckout.mockResolvedValue({ client_secret: "cs_secret" });
  });

  it("refuses to charge a product with no configured fulfillment", async () => {
    mocks.db.product.findUnique.mockResolvedValue(
      product({ deliveryChannel: "instant" }),
    );

    const { POST } = await import("@/app/api/billing/products/checkout/route");
    const response = await POST(request("prod-real"));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      code: "no_fulfillment",
    });
    expect(mocks.createCheckout).not.toHaveBeenCalled();
  });

  it("checks duplicate ownership against the canonical product id", async () => {
    mocks.db.product.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(product());
    mocks.db.purchase.findFirst.mockResolvedValue({ id: "purchase-1" });

    const { POST } = await import("@/app/api/billing/products/checkout/route");
    const response = await POST(request("server-audit"));

    expect(response.status).toBe(409);
    expect(mocks.db.purchase.findFirst).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        productId: "prod-real",
        status: { in: ["completed", "pending"] },
      },
    });
    expect(mocks.createCheckout).not.toHaveBeenCalled();
  });

  it("refuses an active database product that is not approved for public sale", async () => {
    mocks.db.product.findUnique.mockResolvedValue(
      product({ slug: "legacy-unreviewed-product", stripePriceId: "price_legacy" }),
    );

    const { POST } = await import("@/app/api/billing/products/checkout/route");
    const response = await POST(request("prod-real"));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({
      code: "public_product_not_approved",
    });
    expect(mocks.createCheckout).not.toHaveBeenCalled();
  });

  it.each([
    { field: "type", override: { type: "course" } },
    { field: "membership requirement", override: { membershipRequired: true } },
  ])("refuses a canonical slug with altered $field", async ({ override }) => {
    mocks.db.product.findUnique.mockResolvedValue(
      product({ ...override, stripePriceId: "price_server_audit" }),
    );

    const { POST } = await import("@/app/api/billing/products/checkout/route");
    const response = await POST(request("prod-real"));

    expect(response.status).toBe(404);
    expect(mocks.createCheckout).not.toHaveBeenCalled();
  });

  it("uses reviewed presentation copy instead of mutable database claims", async () => {
    mocks.db.product.findUnique.mockResolvedValue(
      product({
        title: "Guaranteed 100 players",
        description: "Fabricated result in 48 hours",
        stripePriceId: "price_with_stale_product_copy",
      }),
    );

    const { POST } = await import("@/app/api/billing/products/checkout/route");
    const response = await POST(request("prod-real"));

    expect(response.status).toBe(200);
    const checkoutInput = mocks.createCheckout.mock.calls[0]?.[0];
    expect(checkoutInput.line_items[0].price_data.product_data).toEqual({
      name: "FiveM Server X-Ray",
      description:
        "A written technical audit covering performance, resource layout, configuration, and security.",
    });
    expect(JSON.stringify(checkoutInput)).not.toContain("Guaranteed 100 players");
    expect(JSON.stringify(checkoutInput)).not.toContain("Fabricated result");
  });
});
