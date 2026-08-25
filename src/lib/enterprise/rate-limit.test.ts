import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ check: vi.fn() }));

vi.mock("@/lib/auth-rate-limit", () => ({
  checkAuthRateLimit: mocks.check,
}));

describe("Enterprise durable rate limit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.check.mockResolvedValue({ allowed: true });
  });

  it("uses the shared Enterprise bucket with a non-PII key", async () => {
    const { checkEnterpriseRateLimit } = await import(
      "@/lib/enterprise/rate-limit"
    );
    const request = new Request("https://fivemcoach.com/api/enterprise/apply", {
      headers: { "x-forwarded-for": "203.0.113.20" },
    });

    await checkEnterpriseRateLimit(request);

    expect(mocks.check).toHaveBeenCalledWith(
      "enterprise_intake_submit",
      expect.stringMatching(/^[a-f0-9]{32}$/),
    );
    expect(mocks.check.mock.calls[0]?.[1]).not.toContain("203.0.113.20");
  });

  it("fails closed when the durable limiter errors", async () => {
    mocks.check.mockRejectedValueOnce(new Error("redis unavailable"));
    const { checkEnterpriseRateLimit } = await import(
      "@/lib/enterprise/rate-limit"
    );

    await expect(
      checkEnterpriseRateLimit(
        new Request("https://fivemcoach.com/api/enterprise/apply"),
      ),
    ).resolves.toEqual({
      allowed: false,
      unavailable: true,
      retryAfter: 60,
    });
  });
});
