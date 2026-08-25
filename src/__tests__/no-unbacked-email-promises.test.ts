import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { getLeadEmailTemplate, NURTURE_SCHEDULE } from "@/lib/lead-emails";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";

/**
 * T1.1c — the lead drip may only promise deliverables in the public offer contract.
 *
 * History, because this one hid for two plan revisions. v1.2 T1.1 named the
 * defect and its exact location ("offer_day5 rewrite, src/lib/lead-emails.ts:
 * 176-178: remove invented 30-day 1:1 guarantee + vapor features"). The v1.3
 * re-base then marked it DEAD on the finding that "no campaign offer_day5
 * exists" — true of src/lib/email/campaigns.ts, which it searched, and false of
 * lead-emails.ts, which the task had named. The email kept sending for two more
 * months, on a daily cron, to every new lead, offering:
 *
 *   - a 30-day guarantee of unlimited 1-on-1 work at no extra cost
 *   - "Premium script vault (new scripts monthly)" — no release model, no
 *     cadence, nothing in prisma/schema.prisma produces or records one
 *   - "Priority support from the Quasar team" — the only `priority` column in
 *     the schema belongs to `workitem`, part of the deleted workspace CRM, and
 *     nothing orders any queue by tier. src/app/api/admin/tickets/[id]/route.ts
 *     separately forbids publishing firstResponseAt as a client-facing promise,
 *     so both routes to backing this claim are closed.
 *
 * The scanner below asserts against the RENDERED email, not the source file, so
 * a reworded literal cannot slip past it. Every pattern is self-tested against a
 * known-positive sample first: a gate that has never been proven to fail is not
 * a gate, and this repo has already shipped two that matched their own comments.
 */

interface Banned {
  readonly name: string;
  readonly pattern: RegExp;
  /** Must match — proves the pattern still detects what it was written for. */
  readonly positive: string;
  /** Must NOT match — proves it is not so broad it flags ordinary copy. */
  readonly negative: string;
}

const BANNED: readonly Banned[] = [
  {
    name: "open-ended 1-on-1 guarantee",
    pattern: /1[-\s]?on[-\s]?1|1:1/i,
    positive: "we keep working with you 1-on-1 until it is, at no extra cost",
    negative: "Kickoff call, your roadmap written within 48h",
  },
  {
    name: "outcome guarantee with a deadline",
    pattern: /(guarantee|at no extra cost)[^.]{0,80}\d{1,3}\s*days?|\d{1,3}\s*days?[^.]{0,80}(guarantee|at no extra cost)/i,
    positive: "if your server isn't running within 30 days, we keep going at no extra cost",
    negative: "Quarterly roadmap refresh, your plan kept current",
  },
  {
    name: "priority support",
    pattern: /priority\s+(support|queue)|skip\s+the\s+queue/i,
    positive: "Priority support from the Quasar team",
    negative: "Ask the team anything, answered under 24h Mon-Fri",
  },
  {
    name: "script vault with an invented cadence",
    pattern: /script\s+vault|new\s+scripts?\s+monthly/i,
    positive: "Premium script vault (new scripts monthly)",
    negative: "Quasar Scripts member pricing",
  },
];

/** Strip tags so the assertions read prose, not markup. */
function text(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
}

describe("T1.1c: the lead drip follows the public offer contract", () => {
  it("every banned pattern still detects its own defect", () => {
    for (const b of BANNED) {
      expect(b.pattern.test(b.positive), `"${b.name}" no longer matches what it bans`).toBe(true);
      expect(b.pattern.test(b.negative), `"${b.name}" is too broad: it flags legitimate copy`).toBe(
        false,
      );
    }
  });

  it("no nurture email carries an unbacked promise", () => {
    const offenders: string[] = [];
    for (const { template } of NURTURE_SCHEDULE) {
      const { subject, html } = getLeadEmailTemplate(template, "EUR");
      const body = `${subject} ${text(html)}`;
      for (const b of BANNED) {
        const m = b.pattern.exec(body);
        if (m) offenders.push(`  ${template}: ${b.name} -> "${m[0]}"`);
      }
    }
    expect(
      offenders.join("\n"),
      "A benefit is printable only once something in the codebase produces it.",
    ).toBe("");
  });

  it("no campaign email breaks a copy lock", () => {
    // The golden holds every one of the 51 campaigns as RENDERED output, so
    // this reads what subscribers actually receive rather than source text.
    // 2026-08-07 sweep: 2 income claims lived here for months, including "the
    // year your server becomes profitable" on a 90-day win-back. Grepping one
    // file at a time is what let them survive; this scans all of them at once.
    const goldenPath = join(__dirname, "..", "lib", "__fixtures__", "email-golden.json");
    const golden = JSON.parse(readFileSync(goldenPath, "utf8")) as {
      cases: { id: string; subject: string | null; html: string | null }[];
    };

    const LOCKS = [
      {
        id: "income",
        why: "DECISIONS.md: ZERO income claims anywhere",
        pattern:
          /profitab|pays?\s+for\s+itself|make\s+(you\s+)?money|earn(s|ing|ed)?\s+(back|you|your)|\bROI\b|recoup|revenue\s+you/i,
      },
      {
        id: "unbacked promise",
        why: "no code path produces it (T1.16/T1.17/T1.1c class)",
        // "Ship It Guarantee" is a real, locked, single guarantee — the word
        // "guarantee" alone is therefore not the signal; the open-ended ones are.
        pattern:
          /1[-\s]?on[-\s]?1|1:1\s|at\s+no\s+extra\s+cost|we\s+keep\s+working|priority\s+(support|queue)|skip\s+the\s+queue|script\s+vault/i,
        allow: /Ship It Guarantee[^<.]{0,120}at no extra cost/i,
      },
      {
        id: "fabricated scarcity",
        why: "DECISIONS.md 2026-07-20: no fake urgency/scarcity",
        pattern: /spots?\s+(left|held|releases)|your\s+(held\s+)?spot|seats?\s+remaining|closes?\s+today/i,
      },
      {
        id: "legacy public offer name",
        why: "customer-facing email names are Membership/VIP/Enterprise",
        pattern: /\b(Builder|Elite|Pro)\b/,
      },
      {
        id: "unsupported plan benefit",
        why: "offer-pages is the canonical fulfillment contract",
        pattern: /free VPS|VIP live sessions|implementation support|quarterly roadmap refresh|our devs on your/i,
      },
      {
        id: "unsupported testimonial or player outcome",
        why: "no approved proof ledger artifact supports this output",
        pattern: /Marcus, FiveMCoach|30 DAU|next 10 players/i,
      },
      {
        id: "unsupported consultation or turnaround",
        why: "no active entitlement or service contract produces this promise",
        pattern: /20-minute call|15-minute (reset )?call|written 2-week plan|fix in 24 hours|fixable in under a week/i,
      },
      {
        id: "retired audit tripwire",
        why: "the public audit uses the reviewed catalog, not a timed $9 offer",
        pattern: /audit[^.]{0,80}\$9|48 hours[^.]{0,80}\$9|24-hour turnaround|Quasar team|\bQU team\b/i,
      },
      {
        id: "unsupported referral renewal credit",
        why: "the implemented affiliate ledger records commission, not a free renewal",
        pattern: /one (full )?month free|free month credit/i,
      },
      { id: "em-dash", why: "CLAUDE.md: no em-dashes in user-facing copy", pattern: /—/ },
    ];

    const offenders: string[] = [];
    for (const c of golden.cases) {
      const body = `${c.subject ?? ""} ${(c.html ?? "").replace(/<[^>]*>/g, " ")}`.replace(/\s+/g, " ");
      for (const lock of LOCKS) {
        const m = lock.pattern.exec(body);
        if (!m) continue;
        if (lock.allow?.test(body)) continue;
        offenders.push(`  ${c.id}: ${lock.id} -> "${m[0].trim()}" (${lock.why})`);
      }
    }
    expect(offenders.join("\n"), "Campaign copy must clear every lock.").toBe("");
    expect(golden.cases.length, "golden is empty: the scanner has gone blind").toBeGreaterThan(0);
  });

  it("the VIP list is derived from the canonical public plan, not the legacy value stack", () => {
    const { html } = getLeadEmailTemplate("offer_day5", "EUR");
    const body = text(html);
    const expected = PUBLIC_PLAN_PAGES.vip.features;

    expect(expected.length, "the public plan yielded no features: the derivation broke").toBeGreaterThan(
      0,
    );
    for (const label of expected) {
      expect(body, `offer_day5 dropped a public VIP feature: "${label}"`).toContain(label);
    }
  });

  it("Enterprise payment receipts do not invent a response or kickoff SLA", () => {
    for (const file of [
      "src/app/api/webhooks/stripe/route.ts",
      "src/app/api/whop/webhook/route.ts",
    ]) {
      const source = readFileSync(join(process.cwd(), file), "utf8");
      expect(source, file).not.toMatch(/within one business day|30 minutes\.[^<]*start/i);
      expect(source, file).toContain("contact you to confirm scope and scheduling");
    }
  });
});
