import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  promotionCreate: vi.fn().mockResolvedValue({ code: "SPIN80-FAKE" }),
}));

vi.mock("@/lib/stripe", () => ({
  getStripeInstance: () => ({ promotionCodes: { create: mocks.promotionCreate } }),
}));
vi.mock("@/lib/auth-rate-limit", () => ({
  authRateLimitKey: () => "test",
  checkAuthRateLimit: async () => ({ allowed: true }),
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: () => ({ allowed: true }),
}));
vi.mock("@/lib/wheel-prizes", () => ({
  WHEEL_PRIZES: [{ id: "qa20", kind: "discount", label: "20%" }],
  pickWeightedPrize: () => ({ id: "qa20", kind: "discount", label: "20%" }),
}));

describe("retired wheel claim", () => {
  it("returns 410 without financial side effects even with a fake session cookie", async () => {
    const { POST } = await import("@/app/api/wheel/claim/route");
    const request = new NextRequest("https://fivemcoach.com/api/wheel/claim", {
      method: "POST",
      headers: { cookie: "authjs.session-token=fake-attacker-token" },
    });

    const response = await POST(request);

    expect(response.status).toBe(410);
    expect(await response.json()).toEqual({ error: "wheel_claim_retired" });
    expect(mocks.promotionCreate).not.toHaveBeenCalled();
  });
});
