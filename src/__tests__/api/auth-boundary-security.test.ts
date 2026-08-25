import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  clearDatabaseSession: vi.fn(),
  recordAuthEvent: vi.fn(),
}));

vi.mock("@/lib/auth-session", () => ({
  clearDatabaseSession: mocks.clearDatabaseSession,
}));
vi.mock("@/lib/auth-events", () => ({
  recordAuthEvent: mocks.recordAuthEvent,
}));

const originalAuthSecret = process.env.AUTH_SECRET;

afterAll(() => {
  if (originalAuthSecret === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = originalAuthSecret;
});

describe("custom sign-out method boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not let a cross-site navigable GET clear the session", async () => {
    const { GET } = await import("@/app/api/auth/custom-signout/route");
    const request = new NextRequest("http://localhost/api/auth/custom-signout");

    const response = await GET(request);

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
    expect(mocks.clearDatabaseSession).not.toHaveBeenCalled();
    expect(mocks.recordAuthEvent).toHaveBeenCalledWith({
      type: "signout.rejected",
      request,
      metadata: { reason: "method_not_allowed" },
    });
  });

  it("still clears the session through POST", async () => {
    const { POST } = await import("@/app/api/auth/custom-signout/route");
    const request = new NextRequest("http://localhost/api/auth/custom-signout", {
      method: "POST",
    });

    const response = await POST(request);

    expect(response.status).toBe(200);
    expect(mocks.clearDatabaseSession).toHaveBeenCalledOnce();
  });
});

describe("Discord link return-path boundary", () => {
  beforeEach(() => {
    vi.resetModules();
    process.env.AUTH_SECRET = "test-discord-link-secret";
  });

  it("round-trips a same-origin relative return path", async () => {
    const { signLinkState, verifyLinkState } = await import("@/lib/discord-link");

    const state = verifyLinkState(signLinkState("user-1", "/account?linked=1"));

    expect(state).toMatchObject({ u: "user-1", n: "/account?linked=1" });
  });

  it.each([
    ["protocol-relative", "//evil.example/path"],
    ["backslash-relative", "/\\evil.example/path"],
    ["control-character", "/account\nLocation: https://evil.example"],
    ["absolute", "https://evil.example"],
  ])("replaces a %s redirect with the safe account page", async (_name, path) => {
    const { signLinkState, verifyLinkState } = await import("@/lib/discord-link");

    const state = verifyLinkState(signLinkState("user-1", path));

    expect(state?.n).toBe("/account");
  });
});
