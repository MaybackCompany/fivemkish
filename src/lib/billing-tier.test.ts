import { beforeEach, describe, expect, it, vi } from "vitest";

const { subscriptionFindFirst, purchaseFindMany } = vi.hoisted(() => ({
  subscriptionFindFirst: vi.fn(),
  purchaseFindMany: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    subscription: { findFirst: subscriptionFindFirst },
    purchase: { findMany: purchaseFindMany },
  },
}));

import { resolveBillingTier } from "./billing-tier";

describe("resolveBillingTier", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    subscriptionFindFirst.mockResolvedValue(null);
    purchaseFindMany.mockResolvedValue([]);
  });

  it("prefers the active subscription while loading lifetime fallback in parallel", async () => {
    subscriptionFindFirst.mockResolvedValue({
      status: "active",
      interval: "yearly",
      cancelAtPeriodEnd: false,
      currentPeriodEnd: new Date("2027-01-01T00:00:00.000Z"),
      tier: { name: "Builder", slug: "pro", permissionLevel: 2 },
    });

    await expect(resolveBillingTier("user-1")).resolves.toMatchObject({
      tierName: "Membership",
      tierSlug: "pro",
      cadence: "yearly",
      isLifetime: false,
    });
    expect(subscriptionFindFirst).toHaveBeenCalledOnce();
    expect(purchaseFindMany).toHaveBeenCalledOnce();
  });

  it("uses the highest completed lifetime tier without another tier query", async () => {
    purchaseFindMany.mockResolvedValue([
      { tier: { name: "Builder", slug: "pro", permissionLevel: 2 } },
      { tier: { name: "Elite", slug: "elite", permissionLevel: 3 } },
    ]);

    await expect(resolveBillingTier("user-1")).resolves.toMatchObject({
      tierName: "VIP",
      tierSlug: "elite",
      cadence: "lifetime",
      isLifetime: true,
    });
  });
});
