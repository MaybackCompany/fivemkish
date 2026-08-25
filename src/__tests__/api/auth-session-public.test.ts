import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authGet = vi.fn();

vi.mock("@/lib/auth", () => ({
  handlers: {
    GET: authGet,
    POST: vi.fn(),
  },
}));

describe("public Auth.js session endpoint", () => {
  beforeEach(() => authGet.mockReset());

  it("returns null without touching Auth.js when no session cookie exists", async () => {
    const { GET } = await import("@/app/api/auth/[...nextauth]/route");
    const response = await GET(new NextRequest("http://localhost/api/auth/session"));

    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
    expect(authGet).not.toHaveBeenCalled();
  });

  it("delegates session requests that carry an Auth.js cookie", async () => {
    authGet.mockResolvedValueOnce(new Response('{"user":{"id":"member"}}', { status: 200 }));
    const { GET } = await import("@/app/api/auth/[...nextauth]/route");
    const request = new NextRequest("http://localhost/api/auth/session", {
      headers: { cookie: "authjs.session-token=signed-token" },
    });
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(authGet).toHaveBeenCalledTimes(1);
  });

  it("delegates every non-session Auth.js route", async () => {
    authGet.mockResolvedValueOnce(new Response("{}", { status: 200 }));
    const { GET } = await import("@/app/api/auth/[...nextauth]/route");
    await GET(new NextRequest("http://localhost/api/auth/providers"));

    expect(authGet).toHaveBeenCalledTimes(1);
  });
});
