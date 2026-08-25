import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  milestoneCount: vi.fn(),
  activationCount: vi.fn(),
  lessonCount: vi.fn(),
  milestonesFindMany: vi.fn(),
  activationFindMany: vi.fn(),
  roadmapFindFirst: vi.fn(),
  referralFindFirst: vi.fn(),
  referralCreate: vi.fn(),
  payoutFindMany: vi.fn(),
  purchaseFindMany: vi.fn(),
  billing: vi.fn(),
  entitlement: vi.fn(),
  affiliateSummary: vi.fn(),
  tools: vi.fn(),
  continueLearning: vi.fn(),
  nextEvent: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique: mocks.userFindUnique },
    userMilestoneProgress: { count: mocks.milestoneCount },
    userActivationProgress: { count: mocks.activationCount },
    lessonProgress: { count: mocks.lessonCount },
    pathMilestone: { findMany: mocks.milestonesFindMany },
    activationTask: { findMany: mocks.activationFindMany },
    personalizedRoadmap: { findFirst: mocks.roadmapFindFirst },
    referral: { findFirst: mocks.referralFindFirst, create: mocks.referralCreate },
    affiliatePayoutRequest: { findMany: mocks.payoutFindMany },
    purchase: { findMany: mocks.purchaseFindMany },
  },
}));
vi.mock("@/lib/billing-tier", () => ({ resolveBillingTier: mocks.billing }));
vi.mock("@/lib/access-control", () => ({ resolveEntitlementForSession: mocks.entitlement }));
vi.mock("@/lib/referral", () => ({ getAffiliateSummary: mocks.affiliateSummary }));
vi.mock("@/lib/tools-query", () => ({ getToolsForAudience: mocks.tools }));
vi.mock("@/app/[locale]/dashboard/_components/serverLoaders", () => ({
  loadContinueLearning: mocks.continueLearning,
  loadNextEvent: mocks.nextEvent,
}));

import { chooseDashboardNextAction, loadDashboardData } from "./dashboard-loader";

const entitlement = {
  tier: "builder",
  cadence: "monthly",
  isAdmin: false,
  isMember: true,
  is1to1: false,
  planLabel: "Membership · Monthly",
  modules: {
    library: "unlocked",
    tools: "unlocked",
    videos: "unlocked",
    events: "unlocked",
    booking: "locked",
    community: "unlocked",
    store: "unlocked",
    admin: "hidden",
  },
} as const;

describe("dashboard server loader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userFindUnique.mockImplementation(({ select }: { select: Record<string, boolean> }) =>
      select.payoutEmail
        ? { payoutEmail: null }
        : {
            selectedPath: "server_owner",
            ninetyDayGoal: "Launch a stable server",
            createdAt: new Date("2026-08-18T00:00:00.000Z"),
            onboardingCompletedAt: new Date("2026-08-18T01:00:00.000Z"),
            discordRolesClaimed: true,
            discordId: "discord-1",
            discordRolesJson: "[]",
            _count: { milestoneProgress: 2, activationProgress: 1, progress: 4 },
          },
    );
    mocks.milestoneCount.mockResolvedValue(2);
    mocks.activationCount.mockResolvedValue(1);
    mocks.lessonCount.mockResolvedValue(4);
    mocks.milestonesFindMany.mockResolvedValue([]);
    mocks.activationFindMany.mockResolvedValue([]);
    mocks.roadmapFindFirst.mockResolvedValue(null);
    mocks.referralFindFirst.mockResolvedValue({ referralCode: "FIXED123" });
    mocks.payoutFindMany.mockResolvedValue([]);
    mocks.purchaseFindMany.mockResolvedValue([
      {
        id: "purchase-1",
        status: "completed",
        createdAt: new Date("2026-08-18T02:00:00.000Z"),
        product: {
          title: "Server audit",
          slug: "server-audit",
          type: "service",
          price: 500,
          coverImage: null,
          deliveryChannel: "ticket",
        },
        ticket: { id: "ticket-1", status: "in_progress" },
      },
    ]);
    mocks.billing.mockResolvedValue({
      tierName: "Membership",
      cadence: "monthly",
      status: "active",
      nextBillingDate: new Date("2026-09-18T00:00:00.000Z"),
      isLifetime: false,
    });
    mocks.entitlement.mockResolvedValue(entitlement);
    mocks.affiliateSummary.mockResolvedValue({
      stats: { totalReferred: 0, converted: 0, pending: 0 },
      earnings: [],
      history: [],
    });
    mocks.tools.mockResolvedValue([]);
    mocks.continueLearning.mockResolvedValue(null);
    mocks.nextEvent.mockResolvedValue(null);
  });

  it("returns one compact serializable dashboard contract with real ticket state", async () => {
    const result = await loadDashboardData({
      user: { id: "user-1", name: "Member", email: "member@example.com" },
      expires: "2099-01-01T00:00:00.000Z",
    } as never);

    expect(result.entitlement).toEqual(entitlement);
    expect(result.milestonesLoaded).toBe(true);
    expect(result.initialData.milestones?.selectedPath).toBe("server_owner");
    expect(result.initialData.activity?.lessonsCompleted).toBe(4);
    expect(result.initialData.purchases[0]).toMatchObject({
      title: "Server audit",
      ticket: { id: "ticket-1", status: "in_progress" },
    });
    expect(result.initialData.nextAction).toMatchObject({
      title: "Keep your 90-day goal moving",
      href: "/account#next-steps",
    });
    expect(mocks.affiliateSummary).toHaveBeenCalledWith("user-1", { includeHistory: false });
    expect(mocks.milestoneCount).not.toHaveBeenCalled();
    expect(mocks.activationCount).not.toHaveBeenCalled();
    expect(mocks.lessonCount).not.toHaveBeenCalled();
    expect(mocks.payoutFindMany).not.toHaveBeenCalled();
    expect(result.initialData.referrals).toMatchObject({ history: [], payoutRequests: [] });
    expect(mocks.tools).toHaveBeenCalledTimes(1);
  });

  it("does not treat a failed milestone query as a valid onboarding signal", async () => {
    mocks.milestonesFindMany.mockRejectedValueOnce(new Error("database unavailable"));

    const result = await loadDashboardData({
      user: { id: "user-1", name: "Member", email: "member@example.com" },
      expires: "2099-01-01T00:00:00.000Z",
    } as never);

    expect(result.milestonesLoaded).toBe(false);
    expect(result.initialData.milestones?.milestones).toEqual([]);
  });

  it("keeps an older active ticket alongside the six newest purchases", async () => {
    const recent = Array.from({ length: 6 }, (_, index) => ({
      id: `recent-${index}`,
      status: "completed",
      createdAt: new Date(`2026-08-${18 - index}T02:00:00.000Z`),
      product: { title: `Recent ${index}`, slug: `recent-${index}`, type: "service", price: 100, coverImage: null, deliveryChannel: "manual" },
      ticket: null,
    }));
    const olderActive = {
      id: "older-active",
      status: "completed",
      createdAt: new Date("2026-07-01T02:00:00.000Z"),
      product: { title: "Older active service", slug: "older-active", type: "service", price: 500, coverImage: null, deliveryChannel: "ticket" },
      ticket: { id: "ticket-older", status: "in_progress" },
    };
    mocks.purchaseFindMany.mockImplementation(({ where }: { where: { ticket?: unknown } }) =>
      Promise.resolve(where.ticket ? [olderActive] : recent),
    );

    const result = await loadDashboardData({
      user: { id: "user-1", name: "Member", email: "member@example.com" },
      expires: "2099-01-01T00:00:00.000Z",
    } as never);

    expect(result.initialData.purchases.some((purchase) => purchase.id === "older-active")).toBe(true);
  });

  it("prioritizes incomplete activation, milestone, then roadmap actions", () => {
    const action = (title: string, completed = false) => ({
      title,
      description: `${title} description`,
      href: `/${title}`,
      completed,
    });
    expect(chooseDashboardNextAction([action("activate")], [action("milestone")], [], null)?.title).toBe("activate");
    expect(chooseDashboardNextAction([action("done", true)], [action("milestone")], [action("roadmap")], null)?.title).toBe("milestone");
  });

  it("does not re-enter API route handlers", () => {
    const source = readFileSync(join(process.cwd(), "src/lib/dashboard-loader.ts"), "utf8");
    expect(source).not.toContain("@/app/api/");
    expect(source).not.toContain("NextRequest");
  });
});
