import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  productFindUnique: vi.fn(),
  purchaseFindFirst: vi.fn(),
  signLeadUpsell: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/db", () => ({
  db: {
    product: { findUnique: mocks.productFindUnique },
    purchase: { findFirst: mocks.purchaseFindFirst },
  },
}));
vi.mock("@/lib/lead-upsell", () => ({
  getUpsellMapEntry: vi.fn(),
  signLeadUpsell: mocks.signLeadUpsell,
}));

describe("retired lead upsell", () => {
  it("fails closed without reading customer or catalog data or signing a token", async () => {
    const { POST } = await import("@/app/api/billing/lead-upsell/sign/route");
    const response = await POST();

    expect(response.status).toBe(410);
    expect(await response.json()).toMatchObject({ detail: "lead_upsell_retired" });
    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(mocks.productFindUnique).not.toHaveBeenCalled();
    expect(mocks.purchaseFindFirst).not.toHaveBeenCalled();
    expect(mocks.signLeadUpsell).not.toHaveBeenCalled();
  });
});
