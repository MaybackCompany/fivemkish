/**
 * Lead nurture email templates.
 *
 * Each template returns { subject, html } for use with Resend.
 * HTML uses inline styles for maximum email client compatibility.
 */

import { isTier1Currency, type Tier1Currency } from "@/i18n/config";
import { STACK_BUILDER, STACK_ELITE, type StackItem } from "@/lib/offer-stack";
import { PRICING, formatMinorUnits } from "@/lib/pricing-matrix";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";

/**
 * Resolve a (possibly unknown) currency to a tier-1 currency, defaulting to USD
 * so prices ALWAYS render from the pricing matrix. PRICE INTEGRITY: the number
 * shown here is read from PRICING (the single source of truth that Stripe is
 * synced to), never hardcoded, so the displayed price equals the charged price.
 */
function resolveCurrency(currency?: string): Tier1Currency {
  return currency && isTier1Currency(currency) ? currency : "USD";
}
const BRAND_COLOR = "#d97706"; // amber-600
const BRAND_BG = "#fef3c7"; // amber-50

function wrapEmail(content: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;padding:32px 16px;">
    <tr>
      <td>
        <!-- Header -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
          <tr>
            <td style="font-size:18px;font-weight:700;color:#1c1917;">
              FiveM Coach by Quasar
            </td>
          </tr>
        </table>

        <!-- Content Card -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #e7e5e4;overflow:hidden;">
          <tr>
            <td style="padding:32px 24px;">
              ${content}
            </td>
          </tr>
        </table>

        <!-- Footer -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;">
          <tr>
            <td style="text-align:center;font-size:12px;color:#a8a29e;line-height:1.6;">
              FiveM Coach by Quasar: build with a roadmap before you buy again.<br />
              <a href="${SITE_URL}/unsubscribe" style="color:#a8a29e;text-decoration:underline;">Unsubscribe</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function ctaButton(text: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
  <tr>
    <td style="background:${BRAND_COLOR};border-radius:8px;">
      <a href="${href}" style="display:inline-block;padding:12px 24px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">
        ${text}
      </a>
    </td>
  </tr>
</table>`;
}

/**
 * What Elite actually includes, read from the offer stack rather than retyped.
 *
 * T1.1c: the previous hand-written list carried two deliverables nothing
 * produces — a "premium script vault (new scripts monthly)" with no release
 * model or cadence anywhere in the schema, and "priority support from the
 * Quasar team" whose only `priority` column belongs to `workitem`, part of the
 * deleted workspace CRM (the same dead-field trap T1.16 hit with `loggedHours`).
 * Deriving the list means a benefit can only be promised here once it exists in
 * the stack that prices it.
 *
 * "Everything in Builder" is expanded rather than printed: a lead reading a
 * cold email has no idea what Builder contains.
 */
function coreLabels(stack: StackItem[]): string[] {
  return stack
    .filter((i) => i.kind === "core" && !i.label.startsWith("Everything in"))
    .map((i) => i.label);
}

const ELITE_INCLUDES = [...coreLabels(STACK_BUILDER), ...coreLabels(STACK_ELITE)];

// ─── Template Definitions ────────────────────────────────────

export type LeadEmailTemplate = "lead_magnet" | "value_day1" | "social_proof_day3" | "offer_day5" | "last_chance_day7";

const templates: Record<
  LeadEmailTemplate,
  (currency: Tier1Currency) => { subject: string; html: string }
> = {
  lead_magnet: () => ({
    subject: "Your FiveM build manual is ready",
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">Your build manual is here.</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        You just grabbed the <strong>FiveM build manual</strong>. Use it to think through
        your framework, scripts, Discord, hosting, and Tebex decisions before spending
        more money on a setup that may not fit together.
      </p>
      ${ctaButton("View the Blueprint", `${SITE_URL}/resources/server-launch-checklist`)}
      <p style="margin:0 0 8px;font-size:15px;color:#44403c;line-height:1.6;">
        Inside FiveM Coach by Quasar, members get training, roadmap guidance, project reviews,
        and Quasar Store ecosystem support based on the plan they choose.
      </p>
      <p style="margin:0;font-size:15px;color:#44403c;line-height:1.6;">
        <a href="${SITE_URL}/about" style="color:${BRAND_COLOR};font-weight:600;text-decoration:none;">
          See what's inside &rarr;
        </a>
      </p>
    `),
  }),

  value_day1: () => ({
    subject: "The #1 mistake new FiveM server owners make",
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">The framework trap.</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        Most new server owners spend weeks comparing ESX, QBCore, and custom frameworks
        before writing a single line of config. By the time they pick one, motivation is gone.
      </p>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        <strong>The fix:</strong> Pick QBCore (or whatever your blueprint recommends),
        commit for 14 days, and iterate. The framework matters less than getting
        players on your server and listening to what they want.
      </p>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        The builders in FiveM Coach by Quasar learned this fast &mdash; because they had
        mentors who'd already made the mistake for them.
      </p>
      ${ctaButton("Join FiveM Coach by Quasar", `${SITE_URL}/about`)}
    `),
  }),

  social_proof_day3: () => ({
    subject: "How Marcus launched his server in 12 days",
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">From zero to 40 daily players.</h1>
      <div style="background:${BRAND_BG};border-left:3px solid ${BRAND_COLOR};border-radius:0 8px 8px 0;padding:16px 20px;margin:0 0 20px;">
        <p style="margin:0 0 8px;font-size:15px;color:#44403c;line-height:1.6;font-style:italic;">
          "I spent 3 months trying to figure it out alone. After joining Quasar,
          I launched in 12 days. The scripts alone saved me hundreds of dollars,
          but the community feedback on my server concept was what actually made
          it work."
        </p>
        <p style="margin:0;font-size:13px;color:#78716c;font-weight:600;">
          &mdash; Marcus, FiveM Coach by Quasar member
        </p>
      </div>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        Marcus isn't unique. Dozens of members have gone from "thinking about it"
        to running servers with active communities. The difference? Structured guidance
        and a group that holds you accountable.
      </p>
      ${ctaButton("See Member Results", `${SITE_URL}/about`)}
    `),
  }),

  offer_day5: (currency) => ({
    subject: "Join FiveM Coach by Quasar: start building today",
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">Ready to build?</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        You grabbed the blueprint. You've seen what members are building.
        Now it's decision time.
      </p>
      <p style="margin:0 0 8px;font-size:15px;font-weight:600;color:#1c1917;">
        FiveM Coach by Quasar Elite: ${formatMinorUnits(PRICING.elite.monthly[currency], currency)} ${currency}/mo
      </p>
      <ul style="margin:0 0 20px;padding-left:20px;font-size:15px;color:#44403c;line-height:1.8;">
        ${ELITE_INCLUDES.map((label) => `<li>${label}</li>`).join("\n        ")}
      </ul>
      ${ctaButton("Join Elite Now", `${SITE_URL}/pricing`)}
    `),
  }),

  last_chance_day7: () => ({
    subject: "Last email about this",
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">One last thing.</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        This is my last email about FiveM Coach by Quasar. I respect your inbox.
      </p>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        If running a FiveM server is still on your mind, the door is open.
        You have the blueprint. If you want the community, the scripts, and
        the mentorship to actually execute on it &mdash; we're here.
      </p>
      ${ctaButton("Join FiveM Coach by Quasar", `${SITE_URL}/pricing`)}
      <p style="margin:0;font-size:13px;color:#a8a29e;line-height:1.6;">
        Either way, I wish you the best with your server. If you ever want to
        pick this back up, just reply to this email.
      </p>
    `),
  }),
};

// ─── Server Checkup result email (parametrized) ──────────────

const DISCOUNT_CODE = "CHECKUP15";
const CHECKUP_CALL_URL = "https://cal.com/kishi/fivemaudit";

export type CheckupTier = "pro" | "elite" | "enterprise";

const PLAN_DISPLAY: Record<CheckupTier, { name: string; pitch: string }> = {
  pro: { name: "Builder", pitch: "your roadmap plus the right order to learn, build, and fix." },
  elite: { name: "Elite", pitch: "a personalized roadmap, stack reviews, and a real operator in your corner." },
  enterprise: { name: "Enterprise", pitch: "senior operators rebuilding your architecture and execution with you." },
};

/** Branded, consultant-tone result email with a 15%-off code. */
export function checkupResultEmail({
  tier,
  score,
}: {
  tier: CheckupTier;
  score: number;
}): { subject: string; html: string } {
  const plan = PLAN_DISPLAY[tier];
  const highTouch = tier === "elite" || tier === "enterprise";
  const checkoutHref = `${SITE_URL}/checkout?tier=${tier}&billing=monthly&path=server_owner&step=1&promo=${DISCOUNT_CODE}`;

  return {
    subject: `Your Checkup result: start with ${plan.name} (15% off inside)`,
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">Here's your game plan.</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        Thanks for running the Server Checkup. Quick version: your stack scored
        <strong>${score}/100</strong>, and the move that actually unblocks you is <strong>${plan.name}</strong>.
      </p>
      <p style="margin:0 0 12px;font-size:15px;color:#44403c;line-height:1.6;">
        If I were sitting next to you, here's what I'd do first:
      </p>
      <ul style="margin:0 0 20px;padding-left:20px;font-size:15px;color:#44403c;line-height:1.8;">
        <li>Lock your framework and roadmap so scripts stop fighting.</li>
        <li>Fix the conflicts bleeding your server (and your budget) before adding anything new.</li>
        <li>Build in the right order, with someone reviewing your stack as you go.</li>
      </ul>

      <div style="background:${BRAND_BG};border-radius:10px;padding:16px 20px;margin:0 0 16px;">
        <p style="margin:0 0 4px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${BRAND_COLOR};">Recommended: ${plan.name}</p>
        <p style="margin:0;font-size:15px;color:#44403c;line-height:1.6;">That's ${plan.pitch}</p>
      </div>

      <p style="margin:0 0 12px;font-size:15px;color:#44403c;line-height:1.6;">
        And because you took the time to run the Checkup, here's <strong>15% off your first month</strong>, on me:
      </p>
      <div style="margin:0 0 4px;text-align:center;border:2px dashed ${BRAND_COLOR};border-radius:10px;padding:14px;">
        <span style="font-size:20px;font-weight:800;letter-spacing:0.08em;color:#1c1917;">${DISCOUNT_CODE}</span>
        <div style="font-size:12px;color:#78716c;margin-top:2px;">15% off your first month at checkout</div>
      </div>

      ${ctaButton(`Start with ${plan.name} (15% off)`, checkoutHref)}

      ${highTouch
        ? `<p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        Want to talk it through first? Grab a free 15-minute call and I'll point you the right way:
        <a href="${CHECKUP_CALL_URL}" style="color:${BRAND_COLOR};font-weight:600;text-decoration:none;">book a quick call &rarr;</a>
      </p>`
        : ``}

      <p style="margin:8px 0 0;font-size:15px;color:#44403c;line-height:1.6;">
        Talk soon,<br />The FiveM Coach team
      </p>
    `),
  };
}

// ─── Intake roadmap email (the "we email you a copy" promise) ─

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface IntakeRoadmapEmailStep {
  phase: number;
  phaseTitle: string;
  title: string;
  description: string;
  estimatedDays?: number;
}

/**
 * The personalized roadmap, delivered to the lead's inbox. This is what the
 * quiz gate promises ("we email you a copy so you never lose it"), so it must
 * contain the actual roadmap, not a generic blueprint link. Content is
 * template-generated server-side; we escape anyway as a cheap safety net.
 */
export function intakeRoadmapEmail({
  title,
  summary,
  steps,
  warnings,
}: {
  title: string;
  summary: string;
  steps: IntakeRoadmapEmailStep[];
  warnings?: string[];
}): { subject: string; html: string } {
  // Group steps by phase, preserving first-seen order.
  const phases: Array<{ n: number; title: string; steps: IntakeRoadmapEmailStep[] }> = [];
  for (const s of steps) {
    let p = phases.find((x) => x.n === s.phase);
    if (!p) {
      p = { n: s.phase, title: s.phaseTitle, steps: [] };
      phases.push(p);
    }
    p.steps.push(s);
  }

  const phasesHtml = phases
    .map(
      (p) => `
      <div style="margin:0 0 20px;">
        <p style="margin:0 0 8px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${BRAND_COLOR};">
          Phase ${p.n}: ${escapeHtml(p.title)}
        </p>
        ${p.steps
          .map(
            (s) => `
          <div style="margin:0 0 10px;padding:12px 14px;background:#fafaf9;border:1px solid #e7e5e4;border-radius:8px;">
            <p style="margin:0 0 2px;font-size:15px;font-weight:600;color:#1c1917;">${escapeHtml(s.title)}</p>
            <p style="margin:0;font-size:14px;color:#57534e;line-height:1.5;">${escapeHtml(s.description)}</p>
            ${s.estimatedDays ? `<p style="margin:6px 0 0;font-size:12px;color:#a8a29e;">About ${s.estimatedDays} day${s.estimatedDays === 1 ? "" : "s"}</p>` : ""}
          </div>`,
          )
          .join("")}
      </div>`,
    )
    .join("");

  const warningsHtml =
    warnings && warnings.length
      ? `<div style="background:${BRAND_BG};border-radius:10px;padding:16px 20px;margin:0 0 16px;">
           <p style="margin:0 0 8px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${BRAND_COLOR};">Heads up</p>
           <ul style="margin:0;padding-left:18px;font-size:14px;color:#57534e;line-height:1.6;">
             ${warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join("")}
           </ul>
         </div>`
      : "";

  return {
    subject: `Your FiveM roadmap: ${title}`,
    html: wrapEmail(`
      <h1 style="margin:0 0 12px;font-size:22px;color:#1c1917;">${escapeHtml(title)}</h1>
      <p style="margin:0 0 20px;font-size:15px;color:#44403c;line-height:1.6;">${escapeHtml(summary)}</p>
      ${phasesHtml}
      ${warningsHtml}
      ${ctaButton("See the plan we recommend", `${SITE_URL}/#pricing`)}
      <p style="margin:8px 0 0;font-size:14px;color:#57534e;line-height:1.6;">
        Keep this email. It is your step by step path. When you want a team to build it with you, we are here.
      </p>
    `),
  };
}

// ─── Public API ──────────────────────────────────────────────

/**
 * Render a lead nurture email. `currency` localizes any prices to the buyer's
 * resolved currency; unknown or omitted falls back to USD (the matrix base),
 * with the currency label printed alongside so the number is never ambiguous.
 */
export function getLeadEmailTemplate(
  template: LeadEmailTemplate,
  currency?: string,
): { subject: string; html: string } {
  const factory = templates[template];
  if (!factory) {
    throw new Error(`Unknown lead email template: ${template}`);
  }
  return factory(resolveCurrency(currency));
}

/**
 * Returns the nurture schedule: which template to send on which day offset
 * from lead creation.
 */
export const NURTURE_SCHEDULE: ReadonlyArray<{
  dayOffset: number;
  template: LeadEmailTemplate;
}> = [
  { dayOffset: 0, template: "lead_magnet" },
  { dayOffset: 1, template: "value_day1" },
  { dayOffset: 3, template: "social_proof_day3" },
  { dayOffset: 5, template: "offer_day5" },
  { dayOffset: 7, template: "last_chance_day7" },
] as const;

