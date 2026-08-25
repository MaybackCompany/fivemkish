import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  getStripeInstance: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stripe", () => ({
  getStripeInstance: mocks.getStripeInstance,
  getOrCreateCustomer: vi.fn(),
  getCustomerPinnedCurrency: vi.fn(),
}));

describe("SCHOOL15 cart boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
  });

  it("rejects the School subscription campaign before cart or Stripe work", async () => {
    const request = new NextRequest(
      "http://localhost/api/billing/cart-checkout",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: [{ productId: "product-1", qty: 1 }],
          promotionCode: "school15",
        }),
      },
    );

    const { POST } = await import("@/app/api/billing/cart-checkout/route");
    const response = await POST(request);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      detail: "school15_cart_ineligible",
    });
    expect(mocks.getStripeInstance).not.toHaveBeenCalled();
  });
});
