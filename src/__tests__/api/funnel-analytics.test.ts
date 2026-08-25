/**
 * T1.10 — the funnel's join keys survive to storage.
 *
 * The plan finder must derive its route on the server from complete answers,
 * store that same route, and email the same destination shown in the browser.
 *
 * The event-side wiring (intake_step, begin_checkout props, source=checkup) is
 * asserted by src/__tests__/funnel-analytics-wiring.test.ts, which reads the
 * call sites; this file covers the write path, where a regression is silent.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

const mockDb = {
  lead: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  leadEmail: { findUnique: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
};
const mockSendEmail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/owner-alert", () => ({ notifyOwner: vi.fn() }));
// Keep this write-path suite isolated from the durable public submission
// limiter; its boundary behavior is covered by contact/route.test.ts.
vi.mock("@/lib/auth-rate-limit", () => ({
  checkAuthRateLimit: vi.fn(async () => ({ allowed: true })),
}));
vi.mock("@/lib/email", () => ({ sendEmail: mockSendEmail }));
vi.mock("@/lib/postgres-advisory-lock", () => {
  let tail = Promise.resolve();
  return {
    withPostgresAdvisoryTransactionLock: vi.fn(
      async (_key: string, work: () => Promise<unknown>) => {
        const previous = tail;
        let release: () => void = () => {};
        tail = new Promise<void>((resolve) => { release = resolve; });
        await previous;
        try {
          return await work();
        } finally {
          release();
        }
      },
    ),
  };
});

function req(body: unknown): NextRequest {
  return new Request("http://localhost:3000/api/leads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

async function post(body: unknown) {
  const { POST } = await import("@/app/api/leads/route");
  return POST(req(body));
}

/** The metaJson string the route wrote on create, parsed. */
const createdMeta = (): Record<string, unknown> =>
  JSON.parse(mockDb.lead.create.mock.calls[0][0].data.metaJson);

beforeEach(() => {
  vi.clearAllMocks();
  mockDb.lead.findFirst.mockResolvedValue(null);
  mockDb.lead.create.mockResolvedValue({
    id: "lead_1",
    unsubscribeToken: "lead_token_new_123456",
  });
  mockDb.leadEmail.create.mockResolvedValue({ id: "le_1" });
  mockDb.leadEmail.findUnique.mockResolvedValue(null);
  mockDb.leadEmail.deleteMany.mockResolvedValue({ count: 1 });
  mockDb.lead.update.mockResolvedValue({ id: "lead_1" });
  mockSendEmail.mockResolvedValue({ success: true });
});

describe("lead capture delivery and attribution integrity", () => {
  it.each([undefined, false])(
    "delivers a requested lead magnet without marketing enrollment (%s)",
    async (marketingConsent) => {
      const res = await post({
        email: "consent@example.com",
        source: "lead_magnet",
        ...(marketingConsent === undefined ? {} : { marketingConsent }),
      });

      expect(res.status).toBe(201);
      expect(createdMeta()).toMatchObject({ marketingConsent: false });
      expect(mockSendEmail).toHaveBeenCalledOnce();
    },
  );

  it("stores affirmative consent and inline article attribution", async () => {
    const res = await post({
      email: "article@example.com",
      source: "lead_magnet",
      leadMagnet: "Server launch checklist",
      articleSlug: "how-to-launch-a-fivem-server",
      marketingConsent: true,
    });

    expect(res.status).toBe(201);
    expect(mockDb.lead.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        articleSlug: "how-to-launch-a-fivem-server",
      }),
    });
    expect(createdMeta()).toMatchObject({ marketingConsent: true });
    expect(mockSendEmail).toHaveBeenCalledTimes(1);
    expect(mockDb.leadEmail.create).toHaveBeenCalledWith({
      data: { leadId: "lead_1", template: "lead_magnet" },
    });
  });

  it("redelivers a requested asset and updates attribution for an existing lead", async () => {
    mockDb.lead.findFirst.mockResolvedValue({
      id: "lead_old",
      name: null,
      phone: null,
      metaJson: JSON.stringify({ firstTouch: "youtube" }),
      unsubscribeToken: "lead_token_old_123456",
    });

    const res = await post({
      email: "repeat@example.com",
      source: "lead_magnet",
      leadMagnet: "Performance checklist",
      articleSlug: "fix-fivem-server-lag",
      marketingConsent: true,
    });

    expect(res.status).toBe(200);
    expect(mockSendEmail).toHaveBeenCalledTimes(1);
    expect(mockDb.leadEmail.create).toHaveBeenCalledWith({
      data: { leadId: "lead_old", template: "lead_magnet" },
    });
    expect(mockDb.lead.update).toHaveBeenCalledWith({
      where: { id: "lead_old" },
      data: expect.objectContaining({
        leadMagnet: "Performance checklist",
        articleSlug: "fix-fivem-server-lag",
        unsubscribedAt: null,
      }),
    });
    const merged = JSON.parse(mockDb.lead.update.mock.calls[0][0].data.metaJson);
    expect(merged).toMatchObject({
      firstTouch: "youtube",
      marketingConsent: true,
    });
  });

  it("does not report success when the email transport rejects delivery", async () => {
    mockDb.lead.findFirst.mockResolvedValue({
      id: "lead_old",
      name: null,
      phone: null,
      metaJson: "{}",
      unsubscribeToken: "lead_token_old_123456",
    });
    mockSendEmail.mockResolvedValue({
      success: false,
      error: "provider unavailable",
    });

    const res = await post({
      email: "retry@example.com",
      source: "lead_magnet",
      leadMagnet: "Checklist",
      marketingConsent: true,
    });

    expect(res.status).toBe(502);
    expect(mockDb.leadEmail.create).toHaveBeenCalledWith({
      data: { leadId: "lead_old", template: "lead_magnet" },
    });
    expect(mockDb.leadEmail.deleteMany).toHaveBeenCalledWith({
      where: { leadId: "lead_old", template: "lead_magnet" },
    });
    expect(await res.json()).toMatchObject({
      error: expect.stringContaining("couldn't send"),
    });

    mockSendEmail.mockResolvedValue({ success: true });
    const retry = await post({
      email: "retry@example.com",
      source: "lead_magnet",
      leadMagnet: "Checklist",
      marketingConsent: true,
    });
    expect(retry.status).toBe(200);
    expect(mockSendEmail).toHaveBeenCalledTimes(2);
  });

  it("does not redeliver an event that already has a delivery claim", async () => {
    mockDb.lead.findFirst.mockResolvedValue({
      id: "lead_old",
      name: null,
      phone: null,
      metaJson: "{}",
      unsubscribeToken: "lead_token_old_123456",
    });
    mockDb.leadEmail.findUnique.mockResolvedValue({ id: "le_existing" });

    const res = await post({
      email: "repeat@example.com",
      source: "lead_magnet",
      leadMagnet: "Checklist",
    });

    expect(res.status).toBe(200);
    expect(mockSendEmail).not.toHaveBeenCalled();
    expect(mockDb.leadEmail.create).not.toHaveBeenCalled();
  });

  it("serializes concurrent requests so one eligible event sends once", async () => {
    mockDb.lead.findFirst.mockResolvedValue({
      id: "lead_old",
      name: null,
      phone: null,
      metaJson: "{}",
      unsubscribeToken: "lead_token_old_123456",
    });
    let claimed = false;
    mockDb.leadEmail.findUnique.mockImplementation(async () =>
      claimed ? { id: "le_existing" } : null,
    );
    mockDb.leadEmail.create.mockImplementation(async () => {
      claimed = true;
      return { id: "le_existing" };
    });

    const body = {
      email: "concurrent@example.com",
      source: "lead_magnet",
      leadMagnet: "Checklist",
    };
    const [first, second] = await Promise.all([post(body), post(body)]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(mockSendEmail).toHaveBeenCalledOnce();
    expect(mockDb.leadEmail.create).toHaveBeenCalledOnce();
  });
});

describe("plan finder route and email integrity", () => {
  const checkupAnswers = {
    role: "owner",
    stage: "building",
    framework: "qbcore",
    blocker: "direction",
    support: "guidance",
    goal: "launch",
  };

  it("stores the server-derived route and emails the same VIP plan destination", async () => {
    const response = await post({
      email: "a@example.com",
      source: "quiz",
      leadMagnet: "server-checkup",
      locale: "en",
      checkupAnswers,
      marketingConsent: false,
    });

    expect(response.status).toBe(201);
    expect(createdMeta()).toMatchObject({
      checkupAnswers,
      checkupRoute: "vip",
      selectedAudiencePath: "server_owner",
      marketingConsent: false,
    });
    const sentHtml = mockSendEmail.mock.calls[0][2] as string;
    expect(sentHtml).toContain("VIP");
    expect(sentHtml).toContain("/plans/vip?path=server_owner&source=checkup");
    expect(sentHtml).not.toMatch(/\b\d{1,3}\/100\b|planning score/i);
    expect(mockDb.leadEmail.create).toHaveBeenCalledWith({
      data: {
        leadId: "lead_1",
        template: "checkup_result:owner:building:qbcore:direction:guidance:launch",
      },
    });
  });

  it("rejects incomplete answers instead of guessing a route", async () => {
    const response = await post({
      email: "b@example.com",
      source: "quiz",
      leadMagnet: "server-checkup",
      checkupAnswers: { ...checkupAnswers, support: undefined },
    });

    expect(response.status).toBe(400);
    expect(mockDb.lead.create).not.toHaveBeenCalled();
    expect(mockSendEmail).not.toHaveBeenCalled();
  });

  it("keeps existing meta alongside the quiz fields", async () => {
    await post({
      email: "c@example.com",
      source: "intake",
      meta: { intakeId: "intake_9", path: "developer" },
      quizTier: "elite",
      quizScore: 55,
    });

    expect(createdMeta()).toMatchObject({
      intakeId: "intake_9",
      path: "developer",
      quizTier: "elite",
      quizScore: 55,
    });
  });

  it("a returning lead gains the plan finder route without losing prior context", async () => {
    mockDb.lead.findFirst.mockResolvedValue({
      id: "lead_old",
      name: "Alex",
      phone: null,
      metaJson: JSON.stringify({ firstTouch: "youtube" }),
      unsubscribeToken: "lead_token_old_123456",
    });

    await post({
      email: "d@example.com",
      source: "quiz",
      leadMagnet: "server-checkup",
      locale: "en",
      checkupAnswers,
    });

    expect(mockDb.lead.create).not.toHaveBeenCalled();
    const merged = JSON.parse(mockDb.lead.update.mock.calls[0][0].data.metaJson);
    expect(merged).toMatchObject({
      firstTouch: "youtube",
      checkupRoute: "vip",
      selectedAudiencePath: "server_owner",
    });
  });

  it("a lead with neither meta nor quiz fields still writes valid JSON", async () => {
    await post({ email: "e@example.com", source: "blog_newsletter" });
    expect(createdMeta()).toEqual({ marketingConsent: false });
  });

  it("an invalid tier is rejected rather than stored", async () => {
    const res = await post({ email: "f@example.com", source: "quiz", quizTier: "platinum" });

    expect(res.status).toBe(400);
    expect(mockDb.lead.create).not.toHaveBeenCalled();
  });
});
