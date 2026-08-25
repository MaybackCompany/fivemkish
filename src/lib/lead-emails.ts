/**
 * Lead nurture email templates.
 *
 * Each template returns { subject, html } for use with Resend.
 * HTML uses inline styles for maximum email client compatibility.
 */

import { isTier1Currency, type Tier1Currency } from "@/i18n/config";
import { SITE_URL } from "@/lib/brand";
import { PUBLIC_PLAN_PAGES, publicPlanFeatureSummary } from "@/lib/offer-pages";
import { PRICING, formatMinorUnits } from "@/lib/pricing-matrix";
import {
  BRAND_COLOR,
  BRAND_COLOR_LIGHT,
  INK,
  MUTED,
  brandHeaderHtml,
  emailHead,
} from "@/lib/email/theme";

/**
 * Resolve a (possibly unknown) currency to a tier-1 currency, defaulting to USD
 * so prices ALWAYS render from the pricing matrix. PRICE INTEGRITY: the number
 * shown here is read from PRICING (the single source of truth that Stripe is
 * synced to), never hardcoded, so the displayed price equals the charged price.
 */
function resolveCurrency(currency?: string): Tier1Currency {
  return currency && isTier1Currency(currency) ? currency : "USD";
}
const BRAND_BG = BRAND_COLOR_LIGHT;
const DEFAULT_LEAD_UNSUBSCRIBE_URL =
  "mailto:contact@fivemcoach.com?subject=Unsubscribe%20from%20FiveMCoach%20emails";

/** These opt-in nurture messages are marketing email. */
export const LEAD_EMAIL_MESSAGE_CLASS = "marketing" as const;

function wrapEmail(
  content: string,
  unsubscribeUrl = DEFAULT_LEAD_UNSUBSCRIBE_URL,
): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  ${emailHead()}
</head>
<body class="email-page" style="margin:0;padding:0;background:#ffffff;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table class="email-shell" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;padding:32px 16px;">
    <tr>
      <td>
        <!-- Header -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
          <tr>
            <td>${brandHeaderHtml(SITE_URL)}</td>
          </tr>
        </table>

        <!-- Content Card -->
        <table class="email-card" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:10px;border:1px solid #e8e6e5;overflow:hidden;">
          <tr>
            <td class="email-content" style="padding:32px 24px;">
              ${content}
            </td>
          </tr>
        </table>

        <!-- Footer -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;">
          <tr>
            <td style="text-align:center;font-size:12px;color:#a8a29e;line-height:1.6;">
              FiveMCoach: practical guidance for your FiveM build.<br />
              <a href="${unsubscribeUrl}" style="color:${MUTED};text-decoration:underline;">Unsubscribe from marketing emails</a>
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
    <td class="email-cta" style="background:${BRAND_COLOR};border-radius:9999px;">
      <a href="${href}" style="display:inline-block;padding:12px 24px;color:${INK};font-size:14px;font-weight:600;text-decoration:none;">
        ${text}
      </a>
    </td>
  </tr>
</table>`;
}

// ─── Template Definitions ────────────────────────────────────

export type LeadEmailTemplate = "lead_magnet" | "value_day1" | "social_proof_day3" | "offer_day5" | "last_chance_day7";

const templates: Record<
  LeadEmailTemplate,
  (currency: Tier1Currency, unsubscribeUrl: string) => { subject: string; html: string }
> = {
  lead_magnet: (_currency, unsubscribeUrl) => ({
    subject: "Your FiveM build manual is ready",
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">Your build manual is here.</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        You just grabbed the <strong>FiveM build manual</strong>. Use it to think through
        your framework, scripts, Discord, hosting, and Tebex decisions before spending
        more money on a setup that may not fit together.
      </p>
      ${ctaButton("View the Blueprint", `${SITE_URL}/blog/7-day-fivem-server-launch-playbook`)}
      <p style="margin:0 0 8px;font-size:15px;color:#44403c;line-height:1.6;">
        Membership includes ${publicPlanFeatureSummary("membership", 5)}.
        Private guidance and hands-on implementation are separate offers.
      </p>
      <p style="margin:0;font-size:15px;color:#44403c;line-height:1.6;">
        <a href="${SITE_URL}${PUBLIC_PLAN_PAGES.membership.path}" style="color:${BRAND_COLOR};font-weight:600;text-decoration:none;">
          Review Membership &rarr;
        </a>
      </p>
    `, unsubscribeUrl),
  }),

  value_day1: (_currency, unsubscribeUrl) => ({
    subject: "Review the framework decision before adding scripts",
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">Make the framework decision explicit.</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        ESX, QBCore, Qbox, and custom stacks make different tradeoffs. List the
        resources you need, your team's skills, and your maintenance constraints before committing.
      </p>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        Test the critical resources in a controlled environment, document the
        decision, and revisit it only when new evidence changes the constraints.
      </p>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        FiveMCoach Membership provides self-directed learning paths, practical
        resources, community context, and standard support while you do the work.
      </p>
      ${ctaButton("Review Membership", `${SITE_URL}${PUBLIC_PLAN_PAGES.membership.path}`)}
    `, unsubscribeUrl),
  }),

  social_proof_day3: (_currency, unsubscribeUrl) => ({
    subject: "A practical way to keep your FiveM build moving",
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">Keep the next step concrete.</h1>
      <div style="background:${BRAND_BG};border-left:3px solid ${BRAND_COLOR};border-radius:0 8px 8px 0;padding:16px 20px;margin:0 0 20px;">
        <p style="margin:0;font-size:15px;color:#44403c;line-height:1.6;">
          Pick one milestone, write down what “done” means, and ask for feedback before adding another script.
        </p>
      </div>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        FiveMCoach provides a structured learning path and a place to ask for help when the next decision is unclear.
      </p>
      ${ctaButton("See how FiveMCoach works", `${SITE_URL}/product`)}
    `, unsubscribeUrl),
  }),

  offer_day5: (currency, unsubscribeUrl) => ({
    subject: "Join FiveMCoach: start building today",
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">Ready to build?</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        You used the blueprint. If you want private guidance while you execute,
        review the current VIP scope and boundaries before deciding.
      </p>
      <p style="margin:0 0 8px;font-size:15px;font-weight:600;color:#1c1917;">
        FiveMCoach VIP: ${formatMinorUnits(PRICING.elite.monthly[currency], currency)} ${currency}/mo
      </p>
      <ul style="margin:0 0 20px;padding-left:20px;font-size:15px;color:#44403c;line-height:1.8;">
        ${PUBLIC_PLAN_PAGES.vip.features.map((label) => `<li>${label}</li>`).join("\n        ")}
      </ul>
      <p style="margin:0 0 16px;font-size:14px;color:#57534e;line-height:1.6;">
        Hands-on implementation is scoped separately through Enterprise.
      </p>
      ${ctaButton("Review VIP", `${SITE_URL}${PUBLIC_PLAN_PAGES.vip.path}`)}
    `, unsubscribeUrl),
  }),

  last_chance_day7: (_currency, unsubscribeUrl) => ({
    subject: "Last email about this",
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">One last thing.</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        This is my last email about FiveMCoach. I respect your inbox.
      </p>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        If running a FiveM server is still on your mind, the door is open.
        You have the blueprint. If you want structured learning paths, practical
        resources, community context, and standard support while you execute, we're here.
      </p>
      ${ctaButton("Review Membership", `${SITE_URL}${PUBLIC_PLAN_PAGES.membership.path}`)}
      <p style="margin:0;font-size:13px;color:#a8a29e;line-height:1.6;">
        Either way, I wish you the best with your server. If you ever want to
        pick this back up, just reply to this email.
      </p>
    `, unsubscribeUrl),
  }),
};

// ─── Server Checkup result email (parametrized) ──────────────

export type CheckupTier = "pro" | "elite" | "enterprise";

/** Branded, localized copy of the exact answer-based route shown on the page. */
export function checkupResultEmail({
  subject,
  heading,
  routeName,
  description,
  reasons,
  why,
  cta,
  destination,
  boundary,
  unsubscribeUrl,
}: {
  subject: string;
  heading: string;
  routeName: string;
  description: string;
  reasons: readonly string[];
  why: string;
  cta: string;
  destination: string;
  boundary: string;
  unsubscribeUrl?: string;
}): { subject: string; html: string } {
  const reasonItems = reasons.map((reason) => `<li>${escapeHtml(reason)}</li>`).join("");
  return {
    subject,
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">${escapeHtml(heading)}</h1>
      <h2 style="margin:0 0 10px;font-size:19px;color:#1c1917;">${escapeHtml(routeName)}</h2>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">${escapeHtml(description)}</p>
      <p style="margin:0 0 8px;font-size:15px;font-weight:700;color:#1c1917;">${escapeHtml(why)}</p>
      <ul style="margin:0 0 20px;padding-left:20px;font-size:15px;color:#44403c;line-height:1.8;">${reasonItems}</ul>
      ${ctaButton(escapeHtml(cta), `${SITE_URL}${destination}`)}
      <p style="margin:0 0 16px;font-size:13px;color:#78716c;line-height:1.6;">${escapeHtml(boundary)}</p>
      <p style="margin:0;font-size:14px;color:#57534e;line-height:1.6;">
        <a href="mailto:contact@fivemcoach.com" style="color:${BRAND_COLOR};font-weight:600;text-decoration:none;">contact@fivemcoach.com</a>
      </p>
    `, unsubscribeUrl),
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
  unsubscribeUrl,
}: {
  title: string;
  summary: string;
  steps: IntakeRoadmapEmailStep[];
  warnings?: string[];
  unsubscribeUrl?: string;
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
          <div style="margin:0 0 10px;padding:12px 14px;background:#ffffff;border:1px solid #e7e5e4;border-radius:8px;">
            <p style="margin:0 0 2px;font-size:15px;font-weight:600;color:#1c1917;">${escapeHtml(s.title)}</p>
            <p style="margin:0;font-size:14px;color:#57534e;line-height:1.5;">${escapeHtml(s.description)}</p>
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
      ${ctaButton("Compare FiveMCoach plans", `${SITE_URL}/plans`)}
      <p style="margin:8px 0 0;font-size:14px;color:#57534e;line-height:1.6;">
        Keep this email as a planning reference. The sequence is a non-predictive
        heuristic to verify against the real project, dependencies, and available capacity.
      </p>
    `, unsubscribeUrl),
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
  unsubscribeUrl = DEFAULT_LEAD_UNSUBSCRIBE_URL,
): { subject: string; html: string } {
  const factory = templates[template];
  if (!factory) {
    throw new Error(`Unknown lead email template: ${template}`);
  }
  return factory(resolveCurrency(currency), unsubscribeUrl);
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
