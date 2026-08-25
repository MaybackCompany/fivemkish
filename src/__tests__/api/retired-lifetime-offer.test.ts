import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  userFindUnique: vi.fn(),
  subscriptionFindFirst: vi.fn(),
  milestoneCount: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique: mocks.userFindUnique },
    subscription: { findFirst: mocks.subscriptionFindFirst },
    userMilestoneProgress: { count: mocks.milestoneCount },
  },
}));

describe("retired lifetime new-sale offer", () => {
  it("never offers a yearly member a new lifetime checkout", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "yearly-member" } });
    mocks.userFindUnique.mockResolvedValue({ emailOptOut: false });
    mocks.subscriptionFindFirst.mockResolvedValue({
      createdAt: new Date("2025-01-01"),
      tier: {
        slug: "pro",
        name: "Membership",
        stripeLifetimePriceId: "price_retired",
        lifetimePrice: 40_399,
        yearlyPrice: 39_900,
      },
    });
    mocks.milestoneCount.mockResolvedValue(10);

    const { GET } = await import("@/app/api/me/lifetime-cta/route");
    const response = await GET();

    expect(await response.json()).toMatchObject({ show: false });
    expect(mocks.userFindUnique).not.toHaveBeenCalled();
    expect(mocks.subscriptionFindFirst).not.toHaveBeenCalled();
    expect(mocks.milestoneCount).not.toHaveBeenCalled();
  });
});
