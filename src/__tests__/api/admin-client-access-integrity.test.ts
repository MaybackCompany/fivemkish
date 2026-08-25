import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const { mockDb, mockRequireAdmin, mockRecordAuthEvent } = vi.hoisted(() => ({
  mockDb: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
  mockRequireAdmin: vi.fn(),
  mockRecordAuthEvent: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/permissions", () => ({ requireAdmin: mockRequireAdmin }));
vi.mock("@/lib/auth-events", () => ({ recordAuthEvent: mockRecordAuthEvent }));
vi.mock("@/lib/auth-emails", () => ({ sendPasswordResetEmail: vi.fn() }));
vi.mock("@/lib/auth-tokens", () => ({ issueAuthToken: vi.fn() }));
vi.mock("@/lib/stripe", () => ({ getStripeInstance: vi.fn() }));

describe("admin client access integrity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdmin.mockResolvedValue({ user: { id: "admin-1" } });
    mockDb.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "member@example.com",
      role: "member",
    });
  });

  it("rejects legacy direct access overrides before mutating the user", async () => {
    const { PATCH } = await import("@/app/api/admin/clients/[id]/route");
    const request = new Request("http://localhost/api/admin/clients/user-1", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        action: "set_access",
        permissionLevel: 5,
        isLifetime: true,
      }),
    }) as unknown as NextRequest;

    const response = await PATCH(request, {
      params: Promise.resolve({ id: "user-1" }),
    });

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error:
        "Direct access overrides are disabled. Use Admin > Access to grant or revoke a membership.",
    });
    expect(mockDb.user.update).not.toHaveBeenCalled();
    expect(mockRecordAuthEvent).not.toHaveBeenCalled();
  });
});
