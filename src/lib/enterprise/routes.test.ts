import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ handle: vi.fn(), handleApplication: vi.fn() }));

vi.mock("@/lib/enterprise/http", () => ({
  handleEnterprisePost: mocks.handle,
  handleApplicationPost: mocks.handleApplication,
}));

describe("Enterprise API route delegation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.handle.mockResolvedValue(new Response(null, { status: 204 }));
    mocks.handleApplication.mockResolvedValue(new Response(null, { status: 204 }));
  });

  it("delegates the canonical route", async () => {
    const { POST } = await import("@/app/api/enterprise/apply/route");
    const request = new Request("https://fivemcoach.com/api/enterprise/apply", {
      method: "POST",
    });

    await POST(request as never);

    expect(mocks.handle).toHaveBeenCalledWith(request, "canonical");
  });

  it("delegates the legacy billing intake to the same handler", async () => {
    const { POST } = await import("@/app/api/billing/enterprise-intake/route");
    const request = new Request(
      "https://fivemcoach.com/api/billing/enterprise-intake",
      { method: "POST" },
    );

    await POST(request as never);

    expect(mocks.handle).toHaveBeenCalledWith(request, "legacy");
  });

  it("delegates service and coaching applications with server-owned kinds", async () => {
    const serviceRoute = await import("@/app/api/services/apply/route");
    const coachingRoute = await import("@/app/api/coaching/apply/route");
    const serviceRequest = new Request("https://fivemcoach.com/api/services/apply", { method: "POST" });
    const coachingRequest = new Request("https://fivemcoach.com/api/coaching/apply", { method: "POST" });

    await serviceRoute.POST(serviceRequest);
    await coachingRoute.POST(coachingRequest);

    expect(mocks.handleApplication).toHaveBeenCalledWith(serviceRequest, "canonical", "service");
    expect(mocks.handleApplication).toHaveBeenCalledWith(coachingRequest, "canonical", "coaching");
  });
});
