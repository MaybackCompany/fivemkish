import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/db", () => ({
  db: { user: { upsert: mocks.upsert } },
}));

import { POST } from "./route";

describe("POST /api/user/onboarding-complete", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects logged-out callers without writing", async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await POST();
    expect(response.status).toBe(401);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("is idempotent for a signed-in member", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: "user-1", name: "Kishi" },
    });
    mocks.upsert.mockResolvedValue({ onboardingCompletedAt: new Date() });

    expect((await POST()).status).toBe(200);
    expect((await POST()).status).toBe(200);
    expect(mocks.upsert).toHaveBeenCalledTimes(2);
  });

  it("returns non-2xx when persistence fails so the client can retry", async () => {
    mocks.getSession.mockResolvedValue({
      user: { id: "user-1", name: "Kishi" },
    });
    mocks.upsert.mockRejectedValue(new Error("offline"));

    const response = await POST();
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to mark onboarding complete",
    });
  });
});
