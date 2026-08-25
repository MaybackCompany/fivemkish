import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  memberGateWithSync: vi.fn(),
  resolveEntitlementForSession: vi.fn(),
  findUser: vi.fn(),
  resolveBillingTier: vi.fn(),
  getVipCallQuota: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT:${path}`);
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
  useRouter: vi.fn(),
}));
vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/access-control", () => ({
  ACCESS_LEVEL: { ENTERPRISE: 5 },
  memberGateWithSync: mocks.memberGateWithSync,
  resolveEntitlementForSession: mocks.resolveEntitlementForSession,
}));
vi.mock("@/lib/db", () => ({
  db: { user: { findUnique: mocks.findUser } },
}));
vi.mock("@/lib/billing-tier", () => ({
  resolveBillingTier: mocks.resolveBillingTier,
}));
vi.mock("@/lib/vip-call-quota", () => ({
  getVipCallQuota: mocks.getVipCallQuota,
}));

import OnboardingPage from "./page";

const params = Promise.resolve({ locale: "en" });
const query = (path?: string) => Promise.resolve(path ? { path } : {});

describe("onboarding page gate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      user: { id: "user-1", name: "Kishi" },
      permissionLevel: 2,
    });
    mocks.memberGateWithSync.mockResolvedValue({
      isMember: true,
      effectiveLevel: 2,
    });
    mocks.findUser.mockResolvedValue({
      onboardingCompletedAt: null,
      selectedAudiencePath: null,
      selectedPath: null,
    });
    mocks.resolveBillingTier.mockResolvedValue({
      status: "active",
      cadence: "monthly",
    });
    mocks.resolveEntitlementForSession.mockReturnValue({ tier: "pro" });
    mocks.getVipCallQuota.mockResolvedValue({
      eligible: false,
      limit: 0,
      used: 0,
      remaining: 0,
      periodStart: null,
      periodEnd: null,
    });
  });

  it("redirects logged-out visitors to sign-in", async () => {
    mocks.getSession.mockResolvedValue(null);
    await expect(OnboardingPage({ params, searchParams: query() })).rejects.toThrow(
      "REDIRECT:/sign-in?callbackUrl=/onboarding",
    );
  });

  it("redirects genuine non-members but keeps paid provisioning races retryable", async () => {
    mocks.memberGateWithSync.mockResolvedValue({
      isMember: false,
      effectiveLevel: 1,
    });
    mocks.resolveBillingTier.mockResolvedValue(null);
    await expect(OnboardingPage({ params, searchParams: query() })).rejects.toThrow(
      "REDIRECT:/services",
    );

    mocks.resolveBillingTier.mockResolvedValue({
      status: "active",
      cadence: "monthly",
    });
    const pending = await OnboardingPage({ params, searchParams: query() });
    expect(pending.props.children.props.children[0].props.children).toBe(
      "Your access is still provisioning",
    );
    expect(mocks.getVipCallQuota).not.toHaveBeenCalled();
  });

  it("redirects members who already completed onboarding", async () => {
    mocks.findUser.mockResolvedValue({
      onboardingCompletedAt: new Date(),
      selectedAudiencePath: "developer",
      selectedPath: "developer",
    });
    await expect(OnboardingPage({ params, searchParams: query() })).rejects.toThrow(
      "REDIRECT:/dashboard",
    );
  });

  it("passes the saved audience to the wizard ahead of the query fallback", async () => {
    mocks.findUser.mockResolvedValue({
      onboardingCompletedAt: null,
      selectedAudiencePath: "tebex_seller",
      selectedPath: "developer",
    });
    const saved = await OnboardingPage({
      params,
      searchParams: query("existing_server"),
    });
    expect(saved.props.initialPath).toBe("tebex_seller");
    expect(saved.props.initialPathPersisted).toBe(true);

    mocks.findUser.mockResolvedValue({
      onboardingCompletedAt: null,
      selectedAudiencePath: null,
      selectedPath: null,
    });
    const fallback = await OnboardingPage({
      params,
      searchParams: query("existing_server"),
    });
    expect(fallback.props.initialPath).toBe("existing_server");
    expect(fallback.props.initialPathPersisted).toBe(false);
  });
});
