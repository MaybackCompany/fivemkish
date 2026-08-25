import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-rate-limit", () => ({
  authRateLimitKey: () => "test",
  checkAuthRateLimit: async () => ({ allowed: true }),
}));
vi.mock("next-intl/middleware", () => ({
  default: () => () => new Response(null, { status: 200 }),
}));

import proxy from "@/proxy";

describe("public API proxy contract", () => {
  it("keeps the anonymous blog view counter outside the session wall", () => {
    const proxy = readFileSync("src/proxy.ts", "utf8");
    expect(proxy).toContain('"/api/blog/view"');
  });

  it("keeps qualification forms public without exposing service tickets", () => {
    const proxy = readFileSync("src/proxy.ts", "utf8");
    expect(proxy).toContain('"/api/services/apply"');
    expect(proxy).toContain('"/api/coaching/apply"');
    expect(proxy).not.toContain('"/api/services/"');
  });

  it("allows only the exact approved testimonial feed anonymously", async () => {
    const approved = await proxy(
      new NextRequest("https://fivemcoach.com/api/testimonials"),
    );
    const nearPrefix = await proxy(
      new NextRequest("https://fivemcoach.com/api/testimonials-private"),
    );
    const tickets = await proxy(
      new NextRequest("https://fivemcoach.com/api/services/tickets"),
    );

    expect(approved.status).toBe(200);
    expect(nearPrefix.status).toBe(401);
    expect(tickets.status).toBe(401);
  });

  it("allows the exact user unsubscribe confirmation without opening near-prefix APIs", async () => {
    const confirmation = await proxy(
      new NextRequest("https://fivemcoach.com/api/user/unsubscribe?userId=u1&token=t1"),
    );
    const nearPrefix = await proxy(
      new NextRequest("https://fivemcoach.com/api/user/unsubscribe-preview"),
    );

    expect(confirmation.status).toBe(200);
    expect(nearPrefix.status).toBe(401);
  });
});
