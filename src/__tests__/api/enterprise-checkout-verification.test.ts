import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  findUnique: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/db", () => ({
  db: { enterpriseApplication: { findUnique: mocks.findUnique } },
}));

function verificationRequest(intakeId: string) {
  return new NextRequest("http://localhost/api/billing/enterprise-intake", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ intakeId }),
  });
}

describe("PUT /api/billing/enterprise-intake", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      user: { id: "user-1", email: "buyer@example.test" },
    });
  });

  it("refuses to approve a pending Enterprise application for checkout", async () => {
    mocks.findUnique.mockResolvedValue({
      applicationKind: "enterprise",
      email: "buyer@example.test",
      qualificationStatus: "qualified",
      status: "pending",
    });
    const route = await import("@/app/api/billing/enterprise-intake/route") as {
      PUT?: (request: NextRequest) => Promise<Response>;
    };

    expect(route.PUT).toBeTypeOf("function");
    if (!route.PUT) return;
    const response = await route.PUT(verificationRequest("application-1"));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      detail: "enterprise_application_not_approved",
    });
  });

  it("approves only an accepted, qualified, email-matched application", async () => {
    mocks.findUnique.mockResolvedValue({
      applicationKind: "enterprise",
      email: "buyer@example.test",
      qualificationStatus: "qualified",
      status: "accepted",
    });
    const { PUT } = await import("@/app/api/billing/enterprise-intake/route");

    const response = await PUT(verificationRequest("application-1"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      approved: true,
      intakeId: "application-1",
    });
  });

  it("does not let a guest verify another applicant's approval", async () => {
    mocks.getSession.mockResolvedValue(null);
    mocks.findUnique.mockResolvedValue({
      applicationKind: "enterprise",
      email: "owner@example.test",
      qualificationStatus: "review",
      status: "accepted",
    });
    const { PUT } = await import("@/app/api/billing/enterprise-intake/route");
    const response = await PUT(new NextRequest(
      "http://localhost/api/billing/enterprise-intake",
      {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          intakeId: "application-1",
          email: "attacker@example.test",
        }),
      },
    ));

    expect(response.status).toBe(403);
  });
});
