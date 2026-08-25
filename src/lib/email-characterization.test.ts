/**
 * GOLDEN CHARACTERIZATION HARNESS — email subsystem (ADR 0002, candidate 03).
 *
 * HISTORY: this file originally recorded TODAY'S email behavior by importing and
 * invoking the (now-retired) email-conversion/-drip/-dunning/-reengagement/
 * -service/-welcome/-triggers functions, freezing { to, subject, html, dedupKey }
 * into src/lib/__fixtures__/email-golden.json BEFORE the EmailSender + registry
 * refactor. Candidate 03c migrated every call site to EmailSender.send and
 * deleted those 7 source files, so the recorder can no longer import them.
 *
 * The committed golden fixture is now the PERMANENT record of that pre-refactor
 * behavior. This harness has been retargeted to guard it from the OTHER side:
 * it drives the frozen golden cases THROUGH the EmailSender seam and asserts
 *   (a) render parity  — { to, subject, html } reproduced byte-identical, and
 *   (b) the DEDUP LEDGER — which campaign writes which EmailLog key, including
 *       the ONE intentional change the refactor made: dunning (3) + reengagement
 *       (3) went from null (call-site-guarded) to their concrete cron/webhook
 *       key, so the seam's dedup lines up with the caller's guard.
 *
 * Determinism mirrors the original recorder exactly: same fixed user, same
 * mocked prisma (EmailLog.findUnique → null so nothing short-circuits), same
 * frozen clock, same pinned SITE_URL, same stubbed Resend transport.
 *
 * The complementary render-parity harness (src/lib/email-sender.test.ts) drives
 * ALL 51 golden cases through the seam; this file focuses on the dedup ledger
 * plus the golden's structural integrity so a drift in EITHER surfaces.
 */

import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  beforeAll,
  afterAll,
} from "vitest";
import fs from "fs";
import path from "path";

// Pin env BEFORE importing the seam (module-level SITE_URL capture in campaigns).
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
process.env.RESEND_API_KEY = "re_live_characterization_key_not_real_1234567890";

// ── Fixed fixtures (identical to the original recorder) ──
const FIXED_USER = {
  id: "user_fixed_0001",
  email: "member@example.com",
  displayName: "Alex Rivera",
  emailOptOut: false,
  marketingConsent: true,
  unsubscribeToken: "unsub_token_fixed_deadbeef",
};

let capturedLogCreates: Array<{ userId: string; template: string }> = [];

vi.mock("@/lib/db", () => {
  return {
    db: {
      user: {
        findUnique: vi.fn(async () => ({
          id: FIXED_USER.id,
          email: FIXED_USER.email,
          displayName: FIXED_USER.displayName,
          emailOptOut: FIXED_USER.emailOptOut,
          marketingConsent: FIXED_USER.marketingConsent,
          unsubscribeToken: FIXED_USER.unsubscribeToken,
        })),
        update: vi.fn(async () => ({})),
      },
      emailLog: {
        // Not-yet-sent so the seam never short-circuits here.
        findUnique: vi.fn(async () => null),
        create: vi.fn(
          async ({ data }: { data: { userId: string; template: string } }) => {
            capturedLogCreates.push({ userId: data.userId, template: data.template });
            return { id: "log_new", ...data };
          },
        ),
      },
    },
  };
});
vi.mock("@/lib/postgres-advisory-lock", () => ({
  withPostgresAdvisoryTransactionLock: vi.fn(
    async (_key: string, work: () => Promise<unknown>) => work(),
  ),
}));

// Import AFTER the mock is registered.
import { EmailSender } from "@/lib/email/sender";

// ── Transport capture (stub Resend, keep the real sendEmail body) ──
interface CapturedSend {
  to: string;
  subject: string;
  html: string;
}
const captured: CapturedSend[] = [];

vi.mock("resend", () => {
  return {
    Resend: class {
      emails = {
        send: vi.fn(async (payload: { to: string; subject: string; html: string }) => {
          captured.push({ to: payload.to, subject: payload.subject, html: payload.html });
          return { data: { id: "email_captured" }, error: null };
        }),
      };
    },
  };
});

function resetCapture(): void {
  captured.length = 0;
  capturedLogCreates = [];
}

// ── Frozen clock ──
const FROZEN_NOW = new Date("2026-01-15T12:00:00.000Z");
const FIXED_TRIAL_END = new Date("2026-01-29T12:00:00.000Z");

beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(FROZEN_NOW);
});
afterAll(() => {
  vi.useRealTimers();
});
beforeEach(() => {
  resetCapture();
});
afterEach(() => {
  vi.clearAllMocks();
});

// ── Load the committed golden ──
interface GoldenCase {
  id: string;
  to: string | null;
  subject: string | null;
  html: string | null;
  dedupKey: string | null;
  sent: boolean;
}
const goldenPath = path.resolve(__dirname, "./__fixtures__/email-golden.json");
const golden = JSON.parse(fs.readFileSync(goldenPath, "utf8")) as {
  meta: { counts: { totalCases: number } };
  cases: GoldenCase[];
};
const goldenById = new Map(golden.cases.map((c) => [c.id, c]));

const UID = FIXED_USER.id;
const TIER = "Elite";

/** Drive one campaign through the seam and return its captured send + applied key. */
async function drive(
  campaignId: string,
  data: Record<string, unknown> = {},
): Promise<{ to: string | null; subject: string | null; html: string | null; dedupKey: string | null }> {
  resetCapture();
  const result = await EmailSender.send(campaignId, { userId: UID }, data);
  const send = captured[0] ?? null;
  return {
    to: send ? send.to : null,
    subject: send ? send.subject : null,
    html: send ? send.html : null,
    dedupKey: result.dedupKey ?? null,
  };
}

// ===========================================================================
// GOLDEN INTEGRITY
// ===========================================================================

describe("email characterization — golden fixture integrity", () => {
  it("the committed golden still holds exactly 51 frozen cases", () => {
    expect(golden.cases.length).toBe(51);
    expect(golden.meta.counts.totalCases).toBe(51);
  });

  it("every golden case has a stable { to, subject, html } shape", () => {
    for (const c of golden.cases) {
      expect(typeof c.id).toBe("string");
      expect(c.to).toBe(FIXED_USER.email);
      expect(typeof c.subject).toBe("string");
      expect(typeof c.html).toBe("string");
    }
  });

  it("uses a white canvas for every full email document", () => {
    for (const c of golden.cases.filter((entry) => entry.html?.includes("<body"))) {
      expect(c.html, c.id).toMatch(/<body[^>]*background(?:-color)?:#ffffff/);
      expect(c.html, c.id).not.toMatch(/<body[^>]*background(?:-color)?:#fafaf9/);
    }
  });

  it("a representative transactional case reproduces byte-identical through the seam", async () => {
    const g = goldenById.get("email.sendWelcomeEmail")!;
    const out = await drive("email.sendWelcomeEmail", {
      displayName: FIXED_USER.displayName,
      tierName: TIER,
    });
    expect(out.to).toBe(g.to);
    expect(out.subject).toBe(g.subject);
    expect(out.html).toBe(g.html);
    expect(out.html).toContain("Welcome aboard");
  });

  it("a representative welcome-card case (with trial) reproduces byte-identical", async () => {
    const g = goldenById.get("welcome.sendWelcome_Day0.serverOwner.trial")!;
    const out = await drive("welcome.sendWelcome_Day0", {
      displayName: FIXED_USER.displayName,
      tierName: TIER,
      path: "server_owner",
      trialEndsAt: FIXED_TRIAL_END,
    });
    expect(out.to).toBe(g.to);
    expect(out.subject).toBe(g.subject);
    expect(out.html).toBe(g.html);
  });
});

// ===========================================================================
// DEDUP LEDGER — post-migration reality (ADR 0002, 03c)
//
// The seam's dedup is PER-CAMPAIGN POLICY. Transactional/lifecycle campaigns
// keep dedup:null (send every time; their call sites still guard). email-triggers
// keep their internal keys. dunning (3) + reengagement (3) gained the concrete
// key their cron/webhook caller already used — the ONE intentional change vs the
// original characterization, closing the latent double-send the ADR flagged.
// ===========================================================================

describe("email characterization — dedup ledger", () => {
  it("transactional campaigns write NO dedup key (send every time)", async () => {
    const out = await drive("email.sendReceiptEmail", {
      description: "x",
      amountLabel: "€1",
      dateLabel: "d",
      receiptUrl: "https://x",
    });
    expect(out.dedupKey).toBeNull();
    expect(capturedLogCreates.length).toBe(0);
  });

  it("welcome dedupes once while drip / conversion / service remain repeatable", async () => {
    const cases: Array<[string, Record<string, unknown>]> = [
      ["welcome.sendWelcome_Day0", { displayName: "A", tierName: TIER, path: "server_owner", trialEndsAt: null }],
      ["drip.sendDrip_Day8", { displayName: "A" }],
      ["conversion.sendYearlyConversionConfirmation", { displayName: "A", tierName: TIER, yearlyPriceCents: 166900, currency: "EUR" }],
      ["service.sendServiceDelivery", { displayName: "A", purchaseId: "p1", productTitle: "Svc", deliveryChannel: "ticket", ticketInstructions: "do x" }],
    ];
    for (const [id, data] of cases) {
      const out = await drive(id, data);
      expect(out.dedupKey).toBe(
        id === "welcome.sendWelcome_Day0" ? "welcome_day0" : null,
      );
      expect(capturedLogCreates).toEqual(
        id === "welcome.sendWelcome_Day0"
          ? [{ userId: FIXED_USER.id, template: "welcome_day0" }]
          : [],
      );
    }
  });

  it("escapes service-delivery fields before rendering HTML", async () => {
    const out = await drive("service.sendServiceDelivery", {
      displayName: "<img src=x onerror=alert(1)>",
      purchaseId: "p1",
      productTitle: "<script>alert(1)</script>",
      deliveryChannel: "ticket",
      ticketInstructions: "<a href=javascript:alert(1)>open</a>",
    });

    expect(out.html).not.toContain("<script>");
    expect(out.html).not.toContain("<img src=x");
    expect(out.html).not.toContain("<a href=javascript:");
    expect(out.html).toContain("&lt;script&gt;");
    expect(out.html).toContain("&lt;a href=javascript:alert(1)&gt;");
  });

  it("email-triggers.* keep their INTERNAL dedup key and write it on send", async () => {
    const out = await drive("triggers.triggerFirstLessonComplete", { displayName: "A" });
    expect(out.dedupKey).toBe("trigger_first_lesson");
    expect(capturedLogCreates).toContainEqual({ userId: UID, template: "trigger_first_lesson" });
  });

  it("dunning campaigns NOW dedup with their cron/webhook key (was null pre-migration)", async () => {
    const map: Record<string, string> = {
      "dunning.sendDunning_Day0": "dunning_day0",
      "dunning.sendDunning_Day3": "dunning_day3",
      "dunning.sendDunning_Day7": "dunning_day7",
    };
    for (const [id, key] of Object.entries(map)) {
      resetCapture();
      const out = await drive(id, { displayName: "A", tierName: TIER });
      expect(out.dedupKey, `${id}`).toBe(key);
      expect(capturedLogCreates).toContainEqual({ userId: UID, template: key });
    }
  });

  it("reengagement campaigns NOW dedup with their cron key (was null pre-migration)", async () => {
    const map: Record<string, string> = {
      "reengagement.sendReengagement_Paused": "reengagement_paused",
      "reengagement.sendReengagement_Stalled": "reengagement_stalled",
      "reengagement.sendReengagement_Concierge": "reengagement_concierge",
    };
    for (const [id, key] of Object.entries(map)) {
      resetCapture();
      const out = await drive(id, { displayName: "A", tierName: TIER });
      expect(out.dedupKey, `${id}`).toBe(key);
      expect(capturedLogCreates).toContainEqual({ userId: UID, template: key });
    }
  });
});
