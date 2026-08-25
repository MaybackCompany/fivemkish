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
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
    updateMany: vi.fn(),
  },
  user: { findFirst: vi.fn() },
  lead: { findFirst: vi.fn() },
  product: { count: vi.fn() },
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
    mockDb.user.findFirst.mockResolvedValue(null);
    mockDb.lead.findFirst.mockResolvedValue(null);
  });

  it("persists explicit marketing consent and defaults it to false", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");
    await POST(makeRequest({ email: "yes@example.com", tierSlug: "pro", billing: "monthly", marketingConsent: true }));
    expect(mockDb.abandonedCart.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ marketingConsent: true }),
    }));

    vi.clearAllMocks();
    mockDb.abandonedCart.findFirst.mockResolvedValue(null);
    await POST(makeRequest({ email: "no@example.com", tierSlug: "pro", billing: "monthly" }));
    expect(mockDb.abandonedCart.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ marketingConsent: false }),
    }));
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

  it.each(["quarterly", "lifetime"])(
    "refuses to create a new public %s recovery offer",
    async (billing) => {
      const { POST } = await import("@/app/api/abandoned-cart/route");

      const res = await POST(
        makeRequest({ email: "a@b.com", tierSlug: "pro", billing }),
      );

      expect(res.status).toBe(400);
      expect(mockDb.abandonedCart.create).not.toHaveBeenCalled();
      expect(mockDb.abandonedCart.update).not.toHaveBeenCalled();
    },
  );

  it("routes Enterprise to qualification instead of checkout recovery", async () => {
    const { POST } = await import("@/app/api/abandoned-cart/route");

    const res = await POST(
      makeRequest({ email: "a@b.com", tierSlug: "enterprise", billing: "monthly" }),
    );

    expect(res.status).toBe(400);
    expect(mockDb.abandonedCart.create).not.toHaveBeenCalled();
    expect(mockDb.abandonedCart.update).not.toHaveBeenCalled();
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

describe("GET /api/abandoned-cart/unsubscribe", () => {
  it("suppresses every open recovery for the token's address", async () => {
    mockDb.abandonedCart.findUnique.mockResolvedValue({ email: "stop@example.com" });
    mockDb.abandonedCart.updateMany.mockResolvedValue({ count: 2 });
    const { GET } = await import("@/app/api/abandoned-cart/unsubscribe/route");
    const res = await GET(new Request("http://localhost/api/abandoned-cart/unsubscribe?token=valid"));
    expect(res.status).toBe(200);
    expect(mockDb.abandonedCart.updateMany).toHaveBeenCalledWith({
      where: { email: "stop@example.com", recoveredAt: null },
      data: { marketingConsent: false, recoveryClaimedAt: null },
    });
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
    mockDb.abandonedCart.updateMany.mockResolvedValue({ count: 1 });
    mockDb.abandonedCart.findFirst.mockResolvedValue(null);
    mockDb.user.findFirst.mockResolvedValue(null);
    mockDb.lead.findFirst.mockResolvedValue(null);
    mockDb.product.count.mockResolvedValue(1);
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

  it("sends the one recovery only after 10h with explicit consent", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");

    const twoHoursAgo = new Date(Date.now() - 11 * 60 * 60 * 1000);
    mockDb.abandonedCart.findMany.mockResolvedValue([
      {
        id: "cart-1",
        email: "user@example.com",
        tierSlug: "pro",
        billing: "monthly",
        marketingConsent: true,
        unsubscribeToken: "cart-1-token",
        recoveredAt: null,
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
    expect(mockResendSend.mock.calls[0][2]).toContain(
      "/api/abandoned-cart/unsubscribe?token=cart-1-token",
    );
    expect(mockDb.abandonedCart.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "cart-1" },
        data: expect.objectContaining({ emailsSent: 1 }),
      }),
    );
  });

  it("does not send without explicit marketing consent", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");
    mockDb.abandonedCart.findMany.mockResolvedValue([{
      id: "cart-no-consent", email: "no@example.com", tierSlug: "pro", billing: "monthly",
      marketingConsent: false, emailsSent: 0, recoveredAt: null,
      createdAt: new Date(Date.now() - 11 * 60 * 60 * 1000),
    }]);
    await GET(makeCronRequest("Bearer test_cron_secret"));
    expect(mockResendSend).not.toHaveBeenCalled();
  });

  it("suppresses opted-out, recovered, and superseded carts", async () => {
    const { GET } = await import("@/app/api/cron/abandoned-cart/route");
    const cart = {
      id: "cart-old", email: "skip@example.com", tierSlug: "pro", billing: "monthly",
      marketingConsent: true, emailsSent: 0, recoveredAt: null,
      createdAt: new Date(Date.now() - 11 * 60 * 60 * 1000),
    };
    mockDb.abandonedCart.findMany.mockResolvedValue([cart]);
    mockDb.user.findFirst.mockResolvedValue({ id: "u", emailOptOut: true });
    await GET(makeCronRequest("Bearer test_cron_secret"));
    expect(mockResendSend).not.toHaveBeenCalled();

    vi.clearAllMocks();
    mockDb.abandonedCart.findMany.mockResolvedValue([cart]);
    mockDb.user.findFirst.mockResolvedValue(null);
    mockDb.lead.findFirst.mockResolvedValue(null);
    mockDb.abandonedCart.findFirst.mockResolvedValue({ id: "cart-new" });
    await GET(makeCronRequest("Bearer test_cron_secret"));
    expect(mockResendSend).not.toHaveBeenCalled();
  });

  it("does not send a second recovery", async () => {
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

    expect(json.emailsSent).toBe(0);
    expect(mockResendSend).not.toHaveBeenCalled();
  });

  it("does not send a third recovery", async () => {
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

    expect(json.emailsSent).toBe(0);
    expect(mockResendSend).not.toHaveBeenCalled();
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

    const twoHoursAgo = new Date(Date.now() - 11 * 60 * 60 * 1000);
    mockDb.abandonedCart.findMany.mockResolvedValue([
      {
        id: "cart-url",
        email: "url@example.com",
        tierSlug: "elite",
        billing: "yearly",
        marketingConsent: true,
        recoveredAt: null,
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

    const twoHoursAgo = new Date(Date.now() - 11 * 60 * 60 * 1000);
    mockDb.abandonedCart.findMany.mockResolvedValue([
      { id: "cart-fail", email: "fail@example.com", tierSlug: "pro", billing: "monthly", marketingConsent: true, recoveredAt: null, emailsSent: 0, createdAt: twoHoursAgo },
      { id: "cart-ok", email: "ok@example.com", tierSlug: "elite", billing: "monthly", marketingConsent: true, recoveredAt: null, emailsSent: 0, createdAt: twoHoursAgo },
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
