/**
 * Integration tests: Abandoned cart capture + recovery email sequence
 *
 * Tests POST /api/abandoned-cart (capture) and GET /api/cron/abandoned-cart (recovery emails)
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// Mock dependencies
// ---------------------------------------------------------------------------

const mockDb = {
  abandonedCart: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
};

vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(() => ({ allowed: true })),
}));

const mockResendSend = vi.fn();
vi.mock("@/lib/email", () => ({
  sendEmail: mockResendSend,
}));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeRequest(
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
): NextRequest {
  return new Request("http://localhost:3000/api/abandoned-cart", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

function makeCronRequest(authHeader?: string): NextRequest {
  return new Request("http://localhost:3000/api/cron/abandoned-cart", {
    method: "GET",
    headers: authHeader ? { authorization: authHeader } : {},
  }) as unknown as NextRequest;
}

// ---------------------------------------------------------------------------
// Tests: POST /api/abandoned-cart
// ---------------------------------------------------------------------------

describe("POST /api/abandoned-cart — capture", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.abandonedCart.findFirst.mockResolvedValue(null);
    mockDb.abandonedCart.create.mockResolvedValue({ id: "cart-1" });
  });

  it("creates a new cart record for a valid request", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");

    const req = makeRequest({
      email: "test@example.com",
      tierSlug: "pro",
      billing: "monthly",
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockDb.abandonedCart.create).toHaveBeenCalledOnce();
    expect(mockDb.abandonedCart.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "test@example.com",
          tierSlug: "pro",
          billing: "monthly",
        }),
      }),
    );
  });

  it("normalises email to lowercase before storing", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");

    // Note: leading/trailing spaces fail the email regex, so we test uppercase only
    const req = makeRequest({
      email: "TEST@EXAMPLE.COM",
      tierSlug: "elite",
      billing: "yearly",
    });

    await POST(req);

    expect(mockDb.abandonedCart.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ email: "test@example.com" }),
      }),
    );
  });

  it("updates existing unrecovered cart instead of creating duplicate", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");

    mockDb.abandonedCart.findFirst.mockResolvedValue({
      id: "cart-existing",
      email: "test@example.com",
      tierSlug: "pro",
      billing: "monthly",
      path: null,
      discordUsername: null,
    });
    mockDb.abandonedCart.update.mockResolvedValue({});

    const req = makeRequest({
      email: "test@example.com",
      tierSlug: "pro",
      billing: "yearly",
      path: "server_owner",
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockDb.abandonedCart.create).not.toHaveBeenCalled();
    expect(mockDb.abandonedCart.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "cart-existing" },
        data: expect.objectContaining({ billing: "yearly" }),
      }),
    );
  });

  it("returns 400 for missing email", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");

    const res = await POST(makeRequest({ tierSlug: "pro", billing: "monthly" }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
    expect(json.error).toMatch(/email/i);
  });

  it("returns 400 for invalid email format", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");

    const res = await POST(makeRequest({ email: "not-an-email", tierSlug: "pro", billing: "monthly" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid tierSlug", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");

    const res = await POST(makeRequest({ email: "a@b.com", tierSlug: "not-a-real-tier", billing: "monthly" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid billing period", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");

    const res = await POST(makeRequest({ email: "a@b.com", tierSlug: "pro", billing: "weekly" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid path", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");

    const res = await POST(makeRequest({ email: "a@b.com", tierSlug: "pro", billing: "monthly", path: "invalid_path" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 for Discord username exceeding 64 chars", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");

    const res = await POST(makeRequest({
      email: "a@b.com",
      tierSlug: "pro",
      billing: "monthly",
      discordUsername: "a".repeat(65),
    }));
    expect(res.status).toBe(400);
  });

  it("accepts optional path and discordUsername", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");

    const req = makeRequest({
      email: "a@b.com",
      tierSlug: "elite",
      billing: "yearly",
      path: "developer",
      discordUsername: "kishi#1234",
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(mockDb.abandonedCart.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          path: "developer",
          discordUsername: "kishi#1234",
        }),
      }),
    );
  });

  it("returns 429 when rate limited", async () => {
    const { checkRateLimit } = await import("@/lib/rate-limit");
    vi.mocked(checkRateLimit).mockReturnValueOnce({ allowed: false, retryAfter: 60 });

    const { POST } = await import("@/app/api/abandoned-cart/route");
    const res = await POST(makeRequest({ email: "a@b.com", tierSlug: "pro", billing: "monthly" }));
    expect(res.status).toBe(429);
  });
});

// ---------------------------------------------------------------------------
// Tests: GET /api/cron/abandoned-cart — recovery email sequence
// ---------------------------------------------------------------------------

describe("GET /api/cron/abandoned-cart — email recovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResendSend.mockResolvedValue({ success: true });
    mockDb.abandonedCart.update.mockResolvedValue({});
  });

  it("returns 401 without auth header", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");
    const res = await GET(makeCronRequest());
    expect(res.status).toBe(401);
  });

  it("returns 401 with wrong secret", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");
    const res = await GET(makeCronRequest("Bearer wrong_secret"));
    expect(res.status).toBe(401);
  });

  it("sends first email (1h) for a 2-hour-old cart with 0 emails sent", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");

    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    mockDb.abandonedCart.findMany.mockResolvedValue([
      {
        id: "cart-1",
        email: "user@example.com",
        tierSlug: "pro",
        billing: "monthly",
        emailsSent: 0,
        createdAt: twoHoursAgo,
      },
    ]);

    const res = await GET(makeCronRequest("Bearer test_cron_secret"));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.emailsSent).toBe(1);
    expect(mockResendSend).toHaveBeenCalledOnce();
    expect(mockResendSend).toHaveBeenCalledWith(
      "user@example.com",
      "You were one step away",
      expect.any(String),
    );
    expect(mockDb.abandonedCart.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "cart-1" },
        data: { emailsSent: 1 },
      }),
    );
  });

  it("sends second email (24h) for a 25-hour-old cart with 1 email sent", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");

    const twentyFiveHoursAgo = new Date(Date.now() - 25 * 60 * 60 * 1000);
    mockDb.abandonedCart.findMany.mockResolvedValue([
      {
        id: "cart-2",
        email: "user@example.com",
        tierSlug: "elite",
        billing: "yearly",
        emailsSent: 1,
        createdAt: twentyFiveHoursAgo,
      },
    ]);

    const res = await GET(makeCronRequest("Bearer test_cron_secret"));
    const json = await res.json();

    expect(json.emailsSent).toBe(1);
    // 2026-08-09: email 2 was rewritten — its 10% code (BUILD10) never existed
    // in Stripe and its "Marcus" quote had no Testimonial row behind it. The
    // gate in abandoned-cart-copy.test.ts keeps those claims out.
    expect(mockResendSend).toHaveBeenCalledWith(
      "user@example.com",
      "Still deciding? Ask us anything",
      expect.any(String),
    );
    expect(mockDb.abandonedCart.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { emailsSent: 2 } }),
    );
  });

  it("sends third email (72h) for a 73-hour-old cart with 2 emails sent", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");

    const seventyThreeHoursAgo = new Date(Date.now() - 73 * 60 * 60 * 1000);
    mockDb.abandonedCart.findMany.mockResolvedValue([
      {
        id: "cart-3",
        email: "user@example.com",
        tierSlug: "pro",
        billing: "quarterly",
        emailsSent: 2,
        createdAt: seventyThreeHoursAgo,
      },
    ]);

    const res = await GET(makeCronRequest("Bearer test_cron_secret"));
    const json = await res.json();

    expect(json.emailsSent).toBe(1);
    expect(mockResendSend).toHaveBeenCalledWith(
      "user@example.com",
      "Last call on your checkout",
      expect.any(String),
    );
  });

  it("skips carts that are too fresh for the next email", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");

    // Cart that's only 30 minutes old with 0 emails — too early for 1h threshold
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    mockDb.abandonedCart.findMany.mockResolvedValue([
      {
        id: "cart-fresh",
        email: "fresh@example.com",
        tierSlug: "pro",
        billing: "monthly",
        emailsSent: 0,
        createdAt: thirtyMinutesAgo,
      },
    ]);

    const res = await GET(makeCronRequest("Bearer test_cron_secret"));
    const json = await res.json();

    expect(json.emailsSent).toBe(0);
    expect(mockResendSend).not.toHaveBeenCalled();
  });

  it("does not send a 4th email to a cart that already received 3", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");

    // This should not be returned by findMany (WHERE emailsSent < 3)
    // but we test the guard in getTemplateForCart by passing emailsSent: 3
    const longAgo = new Date(Date.now() - 100 * 60 * 60 * 1000);
    mockDb.abandonedCart.findMany.mockResolvedValue([
      {
        id: "cart-done",
        email: "done@example.com",
        tierSlug: "pro",
        billing: "monthly",
        emailsSent: 3,
        createdAt: longAgo,
      },
    ]);

    const res = await GET(makeCronRequest("Bearer test_cron_secret"));
    const json = await res.json();

    expect(json.emailsSent).toBe(0);
    expect(mockResendSend).not.toHaveBeenCalled();
  });

  it("includes correct checkout URL in email body", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");

    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    mockDb.abandonedCart.findMany.mockResolvedValue([
      {
        id: "cart-url",
        email: "url@example.com",
        tierSlug: "elite",
        billing: "yearly",
        emailsSent: 0,
        createdAt: twoHoursAgo,
      },
    ]);

    await GET(makeCronRequest("Bearer test_cron_secret"));

    const html = mockResendSend.mock.calls[0][2];
    expect(html).toContain("http://localhost:3000/checkout?tier=elite&billing=yearly");
  });

  it("continues processing other carts if one email fails", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");

    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    mockDb.abandonedCart.findMany.mockResolvedValue([
      { id: "cart-fail", email: "fail@example.com", tierSlug: "pro", billing: "monthly", emailsSent: 0, createdAt: twoHoursAgo },
      { id: "cart-ok", email: "ok@example.com", tierSlug: "elite", billing: "monthly", emailsSent: 0, createdAt: twoHoursAgo },
    ]);

    // First email fails, second succeeds
    mockResendSend
      .mockResolvedValueOnce({ success: false, error: "SMTP timeout" })
      .mockResolvedValueOnce({ success: true });

    const res = await GET(makeCronRequest("Bearer test_cron_secret"));
    const json = await res.json();

    expect(json.success).toBe(true);
    expect(json.emailsSent).toBe(1); // Only the successful one
  });
});

