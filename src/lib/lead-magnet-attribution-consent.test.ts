import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  checkAuthRateLimit: vi.fn(),
  checkRateLimit: vi.fn(),
  verifyTurnstile: vi.fn(),
  leadFindFirst: vi.fn(),
  leadCreate: vi.fn(),
  leadUpdate: vi.fn(),
  leadEmailCreate: vi.fn(),
  sendEmail: vi.fn(),
  notifyOwner: vi.fn(),
}));

vi.mock("@/lib/auth-rate-limit", () => ({
  checkAuthRateLimit: mocks.checkAuthRateLimit,
  authRateLimitKey: () => "test-client",
}));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: mocks.checkRateLimit }));
vi.mock("@/lib/turnstile", () => ({ verifyTurnstile: mocks.verifyTurnstile }));
vi.mock("@/lib/enterprise/request-context", () => ({
  enterpriseRateLimitKey: () => "test-client",
}));
vi.mock("@/lib/db", () => ({
  db: {
    lead: {
      findFirst: mocks.leadFindFirst,
      create: mocks.leadCreate,
      update: mocks.leadUpdate,
    },
    leadEmail: { create: mocks.leadEmailCreate },
  },
}));
vi.mock("@/lib/email", () => ({ sendEmail: mocks.sendEmail }));
vi.mock("@/lib/owner-alert", () => ({ notifyOwner: mocks.notifyOwner }));
vi.mock("@/lib/mistakes-email", () => ({
  mistakesReportEmail: () => ({ subject: "Mistakes", html: "Report" }),
}));
vi.mock("@/lib/server-cost-email", () => ({
  serverCostReportEmail: () => ({ subject: "Cost", html: "Report" }),
}));

function request(body: unknown, consent?: "accepted" | "rejected"): Request {
  return new Request("https://fivemcoach.com/api/lead-magnet", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(consent ? { cookie: `analytics_consent=${consent}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

function lastMeta(): Record<string, unknown> {
  const call = mocks.leadCreate.mock.calls.at(-1)?.[0] as {
    data?: { metaJson?: string };
  };
  return JSON.parse(call.data?.metaJson ?? "{}") as Record<string, unknown>;
}

describe("lead-magnet attribution consent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkAuthRateLimit.mockResolvedValue({ allowed: true });
    mocks.checkRateLimit.mockReturnValue({ allowed: true });
    mocks.verifyTurnstile.mockResolvedValue(true);
    mocks.leadFindFirst.mockResolvedValue(null);
    mocks.leadCreate.mockResolvedValue({
      id: "lead-1",
      unsubscribeToken: "unsubscribe-1",
    });
    mocks.leadEmailCreate.mockResolvedValue({ id: "email-1" });
    mocks.sendEmail.mockResolvedValue({ success: true });
    mocks.notifyOwner.mockResolvedValue({ delivered: true });
  });

  it.each([undefined, "rejected"] as const)(
    "omits mistakes attribution without consent (%s)",
    async (consent) => {
      const { POST } = await import("@/app/api/mistakes/submit/route");
      const response = await POST(
        request(
          {
            email: "mistakes@example.com",
            mistakes: [1, 2],
            locale: "en",
            source: "youtube",
          },
          consent,
        ) as never,
      );

      expect(response.status).toBe(201);
      expect(lastMeta()).toEqual({
        mistakes: [1, 2],
        mistakeCount: 2,
        locale: "en",
        marketingConsent: false,
      });
    },
  );

  it("keeps mistakes attribution after consent", async () => {
    const { POST } = await import("@/app/api/mistakes/submit/route");
    await POST(
      request(
        {
          email: "mistakes-consented@example.com",
          mistakes: [1],
          locale: "en",
          source: "youtube",
        },
        "accepted",
      ) as never,
    );

    expect(lastMeta()).toEqual({
      mistakes: [1],
      mistakeCount: 1,
      locale: "en",
      marketingConsent: false,
      utmSource: "youtube",
    });
  });

  it.each([undefined, false] as const)(
    "delivers a mistakes report without enrolling in marketing (%s)",
    async (marketingConsent) => {
      const { POST } = await import("@/app/api/mistakes/submit/route");
      const response = await POST(
        request({
          email: `mistakes-${String(marketingConsent)}@example.com`,
          mistakes: [1],
          locale: "en",
          source: "direct",
          ...(marketingConsent === undefined ? {} : { marketingConsent }),
        }) as never,
      );

      expect(response.status).toBe(201);
      expect(mocks.sendEmail).toHaveBeenCalledOnce();
      expect(mocks.leadEmailCreate).not.toHaveBeenCalled();
      expect(lastMeta()).toMatchObject({ marketingConsent: false });
    },
  );

  it("enrolls a mistakes report only after explicit marketing consent", async () => {
    const { POST } = await import("@/app/api/mistakes/submit/route");
    await POST(
      request({
        email: "mistakes-marketing@example.com",
        mistakes: [1],
        locale: "en",
        source: "direct",
        marketingConsent: true,
      }) as never,
    );

    expect(lastMeta()).toMatchObject({ marketingConsent: true });
    expect(mocks.leadEmailCreate).toHaveBeenCalledOnce();
  });

  it("preserves an existing opt-in on a transactional mistakes retake", async () => {
    mocks.leadFindFirst.mockResolvedValue({
      id: "lead-existing",
      metaJson: JSON.stringify({ marketingConsent: true }),
      unsubscribeToken: "unsubscribe-existing",
    });
    const { POST } = await import("@/app/api/mistakes/submit/route");
    const response = await POST(
      request({
        email: "mistakes-existing@example.com",
        mistakes: [2],
        locale: "en",
        source: "direct",
        marketingConsent: false,
      }) as never,
    );

    expect(response.status).toBe(200);
    const update = mocks.leadUpdate.mock.calls.at(-1)?.[0] as {
      data: { metaJson: string };
    };
    expect(JSON.parse(update.data.metaJson)).toMatchObject({
      marketingConsent: true,
      mistakes: [2],
    });
    expect(mocks.leadEmailCreate).not.toHaveBeenCalled();
  });

  it("records a new opt-in on an existing mistakes lead", async () => {
    mocks.leadFindFirst.mockResolvedValue({
      id: "lead-existing",
      metaJson: JSON.stringify({ marketingConsent: false }),
      unsubscribeToken: "unsubscribe-existing",
    });
    const { POST } = await import("@/app/api/mistakes/submit/route");
    await POST(
      request({
        email: "mistakes-opt-in@example.com",
        mistakes: [3],
        locale: "en",
        source: "direct",
        marketingConsent: true,
      }) as never,
    );

    expect(mocks.leadUpdate).toHaveBeenCalledWith({
      where: { id: "lead-existing" },
      data: expect.objectContaining({ unsubscribedAt: null }),
    });
    const update = mocks.leadUpdate.mock.calls.at(-1)?.[0] as {
      data: { metaJson: string };
    };
    expect(JSON.parse(update.data.metaJson)).toMatchObject({ marketingConsent: true });
  });

  it("reports a saved mistakes lead as undelivered when the requested email fails", async () => {
    mocks.sendEmail.mockResolvedValue({ success: false, error: "transport unavailable" });
    const { POST } = await import("@/app/api/mistakes/submit/route");
    const response = await POST(
      request({
        email: "mistakes-undelivered@example.com",
        mistakes: [1],
        locale: "en",
        source: "direct",
      }) as never,
    );

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toMatchObject({
      error: expect.stringMatching(/saved.*couldn't send|saved.*not sent/i),
    });
  });

  it.each([undefined, "rejected"] as const)(
    "omits server-cost attribution without consent (%s)",
    async (consent) => {
      const { POST } = await import("@/app/api/server-cost/submit/route");
      const response = await POST(
        request(
          {
            email: "cost@example.com",
            items: [1],
            locale: "en",
            source: "partner",
          },
          consent,
        ) as never,
      );

      expect(response.status).toBe(201);
      expect(lastMeta()).toEqual({
        items: [1],
        itemCount: 1,
        locale: "en",
        marketingConsent: false,
      });
    },
  );

  it("keeps server-cost attribution after consent", async () => {
    const { POST } = await import("@/app/api/server-cost/submit/route");
    await POST(
      request(
        {
          email: "cost-consented@example.com",
          items: [1],
          locale: "en",
          source: "partner",
        },
        "accepted",
      ) as never,
    );

    expect(lastMeta()).toEqual({
      items: [1],
      itemCount: 1,
      locale: "en",
      marketingConsent: false,
      utmSource: "partner",
    });
  });

  it.each([undefined, false] as const)(
    "delivers a server-cost report without enrolling in marketing (%s)",
    async (marketingConsent) => {
      const { POST } = await import("@/app/api/server-cost/submit/route");
      const response = await POST(
        request({
          email: `cost-${String(marketingConsent)}@example.com`,
          items: [1],
          locale: "en",
          source: "direct",
          ...(marketingConsent === undefined ? {} : { marketingConsent }),
        }) as never,
      );

      expect(response.status).toBe(201);
      expect(mocks.sendEmail).toHaveBeenCalledOnce();
      expect(mocks.leadEmailCreate).not.toHaveBeenCalled();
      expect(lastMeta()).toMatchObject({ marketingConsent: false });
    },
  );

  it("enrolls a server-cost report only after explicit marketing consent", async () => {
    const { POST } = await import("@/app/api/server-cost/submit/route");
    await POST(
      request({
        email: "cost-marketing@example.com",
        items: [1],
        locale: "en",
        source: "direct",
        marketingConsent: true,
      }) as never,
    );

    expect(lastMeta()).toMatchObject({ marketingConsent: true });
    expect(mocks.leadEmailCreate).toHaveBeenCalledOnce();
  });

  it("reports a saved server-cost lead as undelivered when the requested email fails", async () => {
    mocks.sendEmail.mockResolvedValue({ success: false, error: "transport unavailable" });
    const { POST } = await import("@/app/api/server-cost/submit/route");
    const response = await POST(
      request({
        email: "cost-undelivered@example.com",
        items: [1],
        locale: "en",
        source: "direct",
      }) as never,
    );

    expect(response.status).toBe(502);
    await expect(response.json()).resolves.toMatchObject({
      error: expect.stringMatching(/saved.*couldn't send|saved.*not sent/i),
    });
  });
});
