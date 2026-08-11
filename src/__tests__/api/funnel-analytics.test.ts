/**
 * T1.10 — the funnel's join keys survive to storage.
 *
 * quizTier and quizScore arrived top-level from the Checkup, were used to pick
 * an email template and fill an owner DM, and were then dropped on the floor:
 * Lead has no column for them, and only `meta` reached metaJson. So "which
 * readiness bands actually buy" was a question the database could not answer,
 * and no amount of PostHog querying could fix it after the fact.
 *
 * The event-side wiring (intake_step, begin_checkout props, source=checkup) is
 * asserted by src/__tests__/funnel-analytics-wiring.test.ts, which reads the
 * call sites; this file covers the write path, where a regression is silent.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

const mockDb = {
  lead: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  leadEmail: { create: vi.fn() },
};
vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/owner-alert", () => ({ notifyOwner: vi.fn() }));
// The route allows 3 lead submissions per IP per hour, and every test here
// shares one IP. Left real, the 4th case onward would 429 and the suite would
// be asserting the rate limiter rather than the write path.
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(() => ({ allowed: true, retryAfter: 0 })),
}));
vi.mock("@/lib/email-sender", () => ({
  sendEmail: vi.fn(async () => ({ ok: true })),
  getEmailSender: vi.fn(() => ({ send: vi.fn(async () => ({ ok: true })) })),
}));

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
  mockDb.lead.create.mockResolvedValue({ id: "lead_1" });
  mockDb.leadEmail.create.mockResolvedValue({ id: "le_1" });
  mockDb.lead.update.mockResolvedValue({ id: "lead_1" });
});

describe("T1.10: quiz tier and score reach the database", () => {
  it("a Checkup lead stores its tier and score", async () => {
    await post({ email: "a@example.com", source: "quiz", quizTier: "elite", quizScore: 72 });

    expect(mockDb.lead.create).toHaveBeenCalled();
    expect(createdMeta()).toMatchObject({ quizTier: "elite", quizScore: 72 });
  });

  it("stores the same clamped score the email and owner DM used", async () => {
    // An out-of-range score must not be stored raw while the email shows 100:
    // two different numbers for one lead is worse than either alone.
    await post({ email: "b@example.com", source: "quiz", quizTier: "pro", quizScore: 140.6 });

    expect(createdMeta().quizScore).toBe(100);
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

  it("a returning lead gains the quiz fields without losing prior context", async () => {
    mockDb.lead.findFirst.mockResolvedValue({
      id: "lead_old",
      name: "Alex",
      phone: null,
      metaJson: JSON.stringify({ firstTouch: "youtube" }),
    });

    await post({ email: "d@example.com", source: "quiz", quizTier: "pro", quizScore: 30 });

    expect(mockDb.lead.create).not.toHaveBeenCalled();
    const merged = JSON.parse(mockDb.lead.update.mock.calls[0][0].data.metaJson);
    expect(merged).toMatchObject({ firstTouch: "youtube", quizTier: "pro", quizScore: 30 });
  });

  it("a lead with neither meta nor quiz fields still writes valid JSON", async () => {
    await post({ email: "e@example.com", source: "blog_newsletter" });
    expect(createdMeta()).toEqual({});
  });

  it("an invalid tier is rejected rather than stored", async () => {
    const res = await post({ email: "f@example.com", source: "quiz", quizTier: "platinum" });

    expect(res.status).toBe(400);
    expect(mockDb.lead.create).not.toHaveBeenCalled();
  });
});

