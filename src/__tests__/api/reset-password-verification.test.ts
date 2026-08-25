import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  userUpdate: vi.fn(),
  sessionDeleteMany: vi.fn(),
  consumeAuthToken: vi.fn(),
  hashPassword: vi.fn(),
  recordAuthEvent: vi.fn(),
  checkAuthRateLimit: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: mocks.userFindUnique,
      update: mocks.userUpdate,
    },
    session: { deleteMany: mocks.sessionDeleteMany },
  },
}));
vi.mock("@/lib/auth-tokens", () => ({
  consumeAuthToken: mocks.consumeAuthToken,
}));
vi.mock("@/lib/auth-crypto", () => ({
  hashPassword: mocks.hashPassword,
  isStrongEnoughPassword: vi.fn(() => true),
}));
vi.mock("@/lib/auth-events", () => ({
  recordAuthEvent: mocks.recordAuthEvent,
}));
vi.mock("@/lib/auth-rate-limit", () => ({
  authRateLimitKey: vi.fn(() => "ip:test"),
  checkAuthRateLimit: mocks.checkAuthRateLimit,
}));

describe("POST /api/auth/reset-password", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkAuthRateLimit.mockResolvedValue({ allowed: true });
    mocks.consumeAuthToken.mockResolvedValue("guest@example.com");
    mocks.userFindUnique.mockResolvedValue({ id: "guest-1", disabledAt: null });
    mocks.hashPassword.mockResolvedValue("hashed-password");
  });

  it("verifies the guest identity only after the inbox token is consumed", async () => {
    const { POST } = await import("@/app/api/auth/reset-password/route");
    const request = new NextRequest("http://localhost/api/auth/reset-password", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: "paid-guest-token", password: "valid-password" }),
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(mocks.consumeAuthToken).toHaveBeenCalledWith(
      "paid-guest-token",
      "password_reset",
    );
    expect(mocks.userUpdate).toHaveBeenCalledWith({
      where: { id: "guest-1" },
      data: {
        passwordHash: "hashed-password",
        emailVerified: expect.any(Date),
        emailVerifiedAt: expect.any(Date),
      },
    });
  });
});
