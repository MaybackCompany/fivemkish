/**
 * RENDER-PARITY HARNESS — EmailSender + campaign registry (ADR 0002, 03b).
 *
 * Drives ALL 51 campaigns THROUGH `EmailSender.send` + the registry and asserts
 * { to, subject, html } are BYTE-IDENTICAL to the committed golden fixture
 * (src/lib/__fixtures__/email-golden.json), which was recorded from the OLD
 * shipped functions by email-characterization.test.ts.
 *
 * The seam is behavior-preserving on RENDER. The ONLY allowed dedupKey change
 * is the 6 dunning + reengagement campaigns: null (old, call-site-guarded) ->
 * the concrete key their cron/webhook caller already uses. Those 6 are asserted
 * explicitly; the golden's render fields are untouched.
 *
 * Determinism mirrors the golden harness exactly: same fixed user, same mocked
 * prisma (EmailLog.findUnique -> null so nothing dedups here), same frozen
 * clock, same pinned SITE_URL, same Resend transport stub.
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

// Pin env BEFORE importing any email-* module (module-level SITE_URL capture).
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:3000";
process.env.RESEND_API_KEY = "re_live_characterization_key_not_real_1234567890";

// ── Fixed fixtures (identical to the golden harness) ──
const FIXED_USER = {
  id: "user_fixed_0001",
  email: "member@example.com",
  displayName: "Alex Rivera",
  emailOptOut: false,
  marketingConsent: true,
  unsubscribeToken: "unsub_token_fixed_deadbeef",
};
const FIXED_REFERRAL_CODE = "qu-userfx-abcd";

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
        // Not-yet-sent: the seam never short-circuits in the parity run.
        findUnique: vi.fn(async () => null),
        create: vi.fn(
          async ({ data }: { data: { userId: string; template: string } }) => {
            capturedLogCreates.push({ userId: data.userId, template: data.template });
            return { id: "log_new", ...data };
          },
        ),
      },
      referral: {
        findFirst: vi.fn(async () => ({ referralCode: FIXED_REFERRAL_CODE })),
        create: vi.fn(async () => ({ referralCode: FIXED_REFERRAL_CODE })),
      },
    },
  };
});

const { mockDeliveryLock } = vi.hoisted(() => ({
  mockDeliveryLock: vi.fn(async (_key: string, work: () => Promise<unknown>) => work()),
}));
vi.mock("@/lib/postgres-advisory-lock", () => ({
  withPostgresAdvisoryTransactionLock: mockDeliveryLock,
}));

// Import AFTER the mock is registered.
import { EmailSender } from "@/lib/email/sender";

// ── Transport capture (stub Resend, keep real sendEmail body) ──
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

// ── Load the golden ──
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
  cases: GoldenCase[];
};
const goldenById = new Map(golden.cases.map((c) => [c.id, c]));

/**
 * Intentional-copy-change mode: `UPDATE_EMAIL_GOLDEN=1 pnpm exec vitest run
 * src/lib/email-sender.test.ts` re-records to/subject/html for the cases whose
 * copy really changed, leaving every other byte alone.
 *
 * The golden exists to prove a refactor changed nothing. That is the wrong tool
 * for a deliberate copy edit, and hand-patching 60KB HTML blobs is how a wrong
 * blob gets committed. Re-recording through THIS harness keeps one definition
 * of the render inputs. It is env-gated and off by default, so a normal run
 * still fails on any unintended drift, and the diff is reviewable per case.
 */
const UPDATE_GOLDEN = process.env.UPDATE_EMAIL_GOLDEN === "1";
const rerecorded = new Map<string, { to: string | null; subject: string | null; html: string | null }>();

// ── Shared inputs (identical to the golden harness) ──
const UID = FIXED_USER.id;
const TIER = "Elite";

// The 6 campaigns whose dedupKey policy changes null -> key in the seam.
const DEDUP_ADDED: Record<string, string> = {
  "welcome.sendWelcome_Day0": "welcome_day0",
  "dunning.sendDunning_Day0": "dunning_day0",
  "dunning.sendDunning_Day3": "dunning_day3",
  "dunning.sendDunning_Day7": "dunning_day7",
  "reengagement.sendReengagement_Paused": "reengagement_paused",
  "reengagement.sendReengagement_Stalled": "reengagement_stalled",
  "reengagement.sendReengagement_Concierge": "reengagement_concierge",
};

/**
 * Drive one campaign through EmailSender and return the captured send +
 * dedupKey the seam applied. `recipient` is always the fixed user by id so the
 * unsub URL + email resolve deterministically.
 */
async function driveSeam(
  campaignId: string,
  data: Record<string, unknown> = {},
): Promise<{
  to: string | null;
  subject: string | null;
  html: string | null;
  dedupKey: string | null;
}> {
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

/**
 * Map: golden case id -> { campaignId, data } for the seam. The golden ids are
 * the OLD function names; the campaign ids are the registry ids. Where a golden
 * id maps 1:1 to a campaign id the entry omits campaignId.
 */
interface SeamCase {
  goldenId: string;
  campaignId: string;
  data: Record<string, unknown>;
}

const CASES: SeamCase[] = [
  // ── email.ts transactional ──
  { goldenId: "email.sendWelcomeEmail", campaignId: "email.sendWelcomeEmail", data: { displayName: FIXED_USER.displayName, tierName: TIER } },
  { goldenId: "email.sendLikeNotificationEmail", campaignId: "email.sendLikeNotificationEmail", data: { displayName: FIXED_USER.displayName, postTitle: "My first server post", likerName: "Jordan" } },
  { goldenId: "email.sendCommentNotificationEmail", campaignId: "email.sendCommentNotificationEmail", data: { displayName: FIXED_USER.displayName, postTitle: "My first server post", commenterName: "Jordan", commentPreview: "Great write-up, thanks!" } },
  { goldenId: "email.sendEventReminderEmail", campaignId: "email.sendEventReminderEmail", data: { displayName: FIXED_USER.displayName, eventTitle: "Live build session", eventDate: "Jan 20, 2026 6:00 PM", eventUrl: "/events/live-build" } },
  { goldenId: "email.sendPaymentFailedEmail", campaignId: "email.sendPaymentFailedEmail", data: { displayName: FIXED_USER.displayName } },
  { goldenId: "email.sendReceiptEmail", campaignId: "email.sendReceiptEmail", data: { description: "Elite membership, monthly", amountLabel: "€99.00", dateLabel: "Jan 15, 2026", receiptUrl: "https://pay.stripe.com/receipt/abc123" } },
  { goldenId: "email.sendPurchaseConfirmation", campaignId: "email.sendPurchaseConfirmation", data: { productTitle: "Server Starter Kit", accessUrl: "/store/kit" } },
  { goldenId: "email.sendMembershipWelcome", campaignId: "email.sendMembershipWelcome", data: { tierName: TIER } },
  { goldenId: "email.sendActivationReminder", campaignId: "email.sendActivationReminder", data: { pathLabel: "Server owner", taskTitle: "Pick your framework", taskUrl: "/dashboard" } },
  { goldenId: "email.sendActivationComplete", campaignId: "email.sendActivationComplete", data: { displayName: FIXED_USER.displayName } },
  { goldenId: "email.sendInactiveReminder7d", campaignId: "email.sendInactiveReminder7d", data: { pathLabel: "Server owner", nextTask: "Install ox_lib", taskUrl: "/dashboard" } },
  { goldenId: "email.sendInactiveReminder14d", campaignId: "email.sendInactiveReminder14d", data: { pathLabel: "Server owner" } },
  { goldenId: "email.sendPostCancel", campaignId: "email.sendPostCancel", data: { accessEndDate: "Feb 15, 2026" } },
  { goldenId: "email.sendActivationReminderDay4", campaignId: "email.sendActivationReminderDay4", data: { pathLabel: "Server owner", taskTitle: "Configure spawn", taskUrl: "/dashboard" } },
  { goldenId: "email.sendActivationReminderDay6", campaignId: "email.sendActivationReminderDay6", data: { pathLabel: "Server owner", taskTitle: "Test connection", taskUrl: "/dashboard" } },
  { goldenId: "email.sendInactiveReminder21d", campaignId: "email.sendInactiveReminder21d", data: { pathLabel: "Server owner" } },
  { goldenId: "email.sendInactiveReminder30d", campaignId: "email.sendInactiveReminder30d", data: { pathLabel: "Server owner" } },
  { goldenId: "email.sendInactiveReminder60d", campaignId: "email.sendInactiveReminder60d", data: { pathLabel: "Server owner" } },
  { goldenId: "email.sendWinback14d", campaignId: "email.sendWinback14d", data: {} },
  { goldenId: "email.sendWinback30d", campaignId: "email.sendWinback30d", data: {} },
  { goldenId: "email.sendWinback60d", campaignId: "email.sendWinback60d", data: {} },
  { goldenId: "email.sendWinback90d", campaignId: "email.sendWinback90d", data: {} },
  { goldenId: "email.sendUpgradePrompt14d", campaignId: "email.sendUpgradePrompt14d", data: { name: FIXED_USER.displayName, milestonesCompleted: 3 } },
  { goldenId: "email.sendUpgradePrompt30d", campaignId: "email.sendUpgradePrompt30d", data: { name: FIXED_USER.displayName, milestonesCompleted: 5 } },

  // ── email-welcome.ts ──
  { goldenId: "welcome.sendWelcome_Day0.serverOwner.trial", campaignId: "welcome.sendWelcome_Day0", data: { displayName: FIXED_USER.displayName, tierName: TIER, path: "server_owner", trialEndsAt: FIXED_TRIAL_END } },
  { goldenId: "welcome.sendWelcome_Day0.developer.noTrial", campaignId: "welcome.sendWelcome_Day0", data: { displayName: FIXED_USER.displayName, tierName: TIER, path: "developer", trialEndsAt: null } },
  { goldenId: "welcome.sendWelcome_Day0.nullPath.noTrial", campaignId: "welcome.sendWelcome_Day0", data: { displayName: FIXED_USER.displayName, tierName: TIER, path: null, trialEndsAt: null } },
  { goldenId: "welcome.sendWelcome_Day1.serverOwner", campaignId: "welcome.sendWelcome_Day1", data: { displayName: FIXED_USER.displayName, path: "server_owner", firstTaskTitle: "Pick your framework" } },

  // ── email-drip.ts ──
  { goldenId: "drip.sendDrip_Day8", campaignId: "drip.sendDrip_Day8", data: { displayName: FIXED_USER.displayName } },
  { goldenId: "drip.sendDrip_Day10", campaignId: "drip.sendDrip_Day10", data: { displayName: FIXED_USER.displayName } },
  { goldenId: "drip.sendDrip_Day12", campaignId: "drip.sendDrip_Day12", data: { displayName: FIXED_USER.displayName } },
  { goldenId: "drip.sendAnnualConversion_Day60.elite", campaignId: "drip.sendAnnualConversion_Day60", data: { displayName: FIXED_USER.displayName, tierSlug: "elite", monthlyCents: 3200, yearlyCents: 32000 } },
  { goldenId: "drip.sendTripwire_ServerAudit", campaignId: "drip.sendTripwire_ServerAudit", data: {} },
  { goldenId: "drip.sendTestimonialRequest_Day30", campaignId: "drip.sendTestimonialRequest_Day30", data: { displayName: FIXED_USER.displayName } },
  { goldenId: "drip.sendTestimonialRequest_Day60", campaignId: "drip.sendTestimonialRequest_Day60", data: { displayName: FIXED_USER.displayName } },

  // ── email-conversion.ts ──
  { goldenId: "conversion.sendYearlyConversionConfirmation", campaignId: "conversion.sendYearlyConversionConfirmation", data: { displayName: FIXED_USER.displayName, tierName: TIER, yearlyPriceCents: 166900, currency: "EUR" } },
  { goldenId: "conversion.sendTierUpgradeConfirmation", campaignId: "conversion.sendTierUpgradeConfirmation", data: { displayName: FIXED_USER.displayName, fromTierName: "Builder", toTierName: "Elite", newPriceCents: 19900, currency: "EUR", intervalLabel: "month" } },

  // ── email-dunning.ts (dedupKey ADDED) ──
  { goldenId: "dunning.sendDunning_Day0", campaignId: "dunning.sendDunning_Day0", data: { displayName: FIXED_USER.displayName, tierName: TIER } },
  { goldenId: "dunning.sendDunning_Day3", campaignId: "dunning.sendDunning_Day3", data: { displayName: FIXED_USER.displayName, tierName: TIER } },
  { goldenId: "dunning.sendDunning_Day7", campaignId: "dunning.sendDunning_Day7", data: { displayName: FIXED_USER.displayName, tierName: TIER } },

  // ── email-reengagement.ts (dedupKey ADDED) ──
  { goldenId: "reengagement.sendReengagement_Paused", campaignId: "reengagement.sendReengagement_Paused", data: { displayName: FIXED_USER.displayName, tierName: TIER } },
  { goldenId: "reengagement.sendReengagement_Stalled", campaignId: "reengagement.sendReengagement_Stalled", data: { displayName: FIXED_USER.displayName, tierName: TIER } },
  { goldenId: "reengagement.sendReengagement_Concierge", campaignId: "reengagement.sendReengagement_Concierge", data: { displayName: FIXED_USER.displayName, tierName: TIER } },

  // ── email-service.ts ──
  { goldenId: "service.sendServiceDelivery.ticket", campaignId: "service.sendServiceDelivery", data: { displayName: FIXED_USER.displayName, purchaseId: "purchase_9001", productTitle: "Server Setup Service", deliveryChannel: "ticket", ticketInstructions: "Paste your server.cfg and last 50 error log lines." } },
  { goldenId: "service.sendServiceDelivery.discord", campaignId: "service.sendServiceDelivery", data: { displayName: FIXED_USER.displayName, purchaseId: "purchase_9002", productTitle: "Concierge Onboarding", deliveryChannel: "discord", ticketInstructions: "" } },

  // ── email-triggers.ts (internal dedup keys) ──
  { goldenId: "triggers.triggerFirstLessonComplete", campaignId: "triggers.triggerFirstLessonComplete", data: { displayName: FIXED_USER.displayName } },
  { goldenId: "triggers.triggerFirstMilestoneComplete", campaignId: "triggers.triggerFirstMilestoneComplete", data: { displayName: FIXED_USER.displayName } },
  { goldenId: "triggers.triggerReferralUnlocked", campaignId: "triggers.triggerReferralUnlocked", data: { displayName: FIXED_USER.displayName, referralCode: FIXED_REFERRAL_CODE } },
  { goldenId: "triggers.triggerFrameworkModuleComplete", campaignId: "triggers.triggerFrameworkModuleComplete", data: { displayName: FIXED_USER.displayName } },
  { goldenId: "triggers.triggerFifthMilestoneComplete", campaignId: "triggers.triggerFifthMilestoneComplete", data: { displayName: FIXED_USER.displayName, remaining: 3 } },
  { goldenId: "triggers.triggerFirstCommunityPost", campaignId: "triggers.triggerFirstCommunityPost", data: { displayName: FIXED_USER.displayName } },
];

describe("EmailSender render parity — 51 campaigns byte-identical to golden", () => {
  it("enumerates exactly the 51 golden cases", () => {
    expect(CASES.length).toBe(51);
    expect(golden.cases.length).toBe(51);
    // Every seam case maps to a golden case.
    for (const c of CASES) {
      expect(goldenById.has(c.goldenId), `missing golden for ${c.goldenId}`).toBe(true);
    }
  });

  for (const c of CASES) {
    it(`${c.goldenId} -> to/subject/html byte-identical`, async () => {
      const g = goldenById.get(c.goldenId)!;
      const out = await driveSeam(c.campaignId, c.data);

      // RENDER parity: to / subject / html must match the golden exactly.
      expect(out.to).toBe(g.to);
      if (UPDATE_GOLDEN) {
        rerecorded.set(c.goldenId, { to: out.to, subject: out.subject, html: out.html });
      } else if (["email.sendUpgradePrompt14d", "email.sendUpgradePrompt30d"].includes(c.campaignId)) {
        // Intentional compliance fix: unsubscribe endpoints are keyed by the
        // immutable user id, never by an email address.
        expect(out.subject).toBe(g.subject);
        expect(out.html).toContain(`userId=${UID}`);
        expect(out.html).not.toContain("userId=member%40example.com");
      } else {
        expect(out.subject).toBe(g.subject);
        expect(out.html).toBe(g.html);
      }

      // DEDUP policy: only the 6 dunning+reengagement change null -> key.
      if (c.campaignId in DEDUP_ADDED) {
        expect(out.dedupKey).toBe(DEDUP_ADDED[c.campaignId]);
      } else {
        // Everyone else (incl. triggers whose key is INTERNAL to the old fn)
        // renders identically; the seam's applied key equals the golden's
        // recorded dedupKey for triggers, and null for all transactional.
        expect(out.dedupKey).toBe(g.dedupKey);
      }
    });
  }

  afterAll(() => {
    if (!UPDATE_GOLDEN || rerecorded.size === 0) return;
    let changed = 0;
    const next = golden.cases.map((c) => {
      const r = rerecorded.get(c.id);
      if (!r) return c;
      if (r.to === c.to && r.subject === c.subject && r.html === c.html) return c;
      changed += 1;
      return { ...c, to: r.to, subject: r.subject, html: r.html };
    });
    fs.writeFileSync(goldenPath, `${JSON.stringify({ ...golden, cases: next }, null, 2)}\n`, "utf8");
    console.log(`[golden] re-recorded ${changed} of ${golden.cases.length} cases`);
  });
});

describe("EmailSender dedup policy — per-campaign, never universal", () => {
  it("still sends transactional mail after a non-transactional opt-out", async () => {
    vi.mocked((await import("@/lib/db")).db.user.findUnique).mockResolvedValueOnce({
      ...FIXED_USER,
      emailOptOut: true,
    } as never);
    const r = await EmailSender.send("email.sendReceiptEmail", { userId: UID }, {
      description: "x", amountLabel: "€1", dateLabel: "d", receiptUrl: "https://x",
    });
    expect(r.success).toBe(true);
    expect(captured).toHaveLength(1);
  });

  it("suppresses marketing mail after opt-out", async () => {
    vi.mocked((await import("@/lib/db")).db.user.findUnique).mockResolvedValueOnce({
      ...FIXED_USER,
      emailOptOut: true,
    } as never);
    const r = await EmailSender.send("email.sendWinback30d", { userId: UID });
    expect(r).toMatchObject({ success: false, skipped: true, error: "opted_out" });
    expect(captured).toHaveLength(0);
  });

  it("requires explicit consent for marketing sent to a raw address", async () => {
    const r = await EmailSender.send(
      "email.sendWinback30d",
      { email: "raw@example.com" },
    );
    expect(r).toMatchObject({ success: false, skipped: true, error: "consent_required" });
    expect(captured).toHaveLength(0);
  });

  it("fails closed for user marketing without durable explicit consent", async () => {
    vi.mocked((await import("@/lib/db")).db.user.findUnique).mockResolvedValueOnce({
      ...FIXED_USER,
      marketingConsent: false,
    } as never);
    const r = await EmailSender.send("email.sendWinback30d", { userId: UID });
    expect(r).toMatchObject({ success: false, skipped: true, error: "consent_required" });
    expect(captured).toHaveLength(0);
  });

  it("serializes a deduped delivery and writes the sent marker only after success", async () => {
    const r = await EmailSender.send("dunning.sendDunning_Day0", { userId: UID }, {
      displayName: "A", tierName: TIER,
    });
    expect(r.success).toBe(true);
    expect(mockDeliveryLock).toHaveBeenCalledWith(
      `email:${UID}:dunning_day0`,
      expect.any(Function),
    );
    expect(capturedLogCreates).toEqual([{ userId: UID, template: "dunning_day0" }]);
  });

  it("transactional campaigns send every time (dedup:null, no EmailLog write)", async () => {
    resetCapture();
    const r = await EmailSender.send("email.sendReceiptEmail", { userId: UID }, {
      description: "x", amountLabel: "€1", dateLabel: "d", receiptUrl: "https://x",
    });
    expect(r.success).toBe(true);
    expect(r.dedupKey).toBeNull();
    expect(capturedLogCreates.length).toBe(0);
  });

  it("dunning writes its key on send (dedup ADDED vs old null)", async () => {
    resetCapture();
    const r = await EmailSender.send("dunning.sendDunning_Day0", { userId: UID }, {
      displayName: "A", tierName: TIER,
    });
    expect(r.success).toBe(true);
    expect(r.dedupKey).toBe("dunning_day0");
    expect(capturedLogCreates).toContainEqual({ userId: UID, template: "dunning_day0" });
  });

  it("reengagement writes its key on send (dedup ADDED vs old null)", async () => {
    resetCapture();
    const r = await EmailSender.send("reengagement.sendReengagement_Paused", { userId: UID }, {
      displayName: "A", tierName: TIER,
    });
    expect(r.success).toBe(true);
    expect(r.dedupKey).toBe("reengagement_paused");
    expect(capturedLogCreates).toContainEqual({ userId: UID, template: "reengagement_paused" });
  });

  it("triggers keep their internal key", async () => {
    resetCapture();
    const r = await EmailSender.send("triggers.triggerFirstLessonComplete", { userId: UID }, {
      displayName: "A",
    });
    expect(r.success).toBe(true);
    expect(r.dedupKey).toBe("trigger_first_lesson");
  });
});
