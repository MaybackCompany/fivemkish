import { DISCORD_INVITE_URL } from "@/lib/brand";
import {
  BRAND_COLOR,
  BRAND_COLOR_LIGHT,
  INK,
  MUTED,
  brandHeaderHtml,
  emailHead,
} from "@/lib/email/theme";
/**
 * Personalized seven-pattern FiveM server review email (lead-magnet
 * Email 1). Sent immediately on capture; the day 1/3/5/7 nurture drip
 * (src/lib/lead-nurture.ts) handles the rest of the sequence.
 *
 * Visual language matches the existing lead drip (src/lib/lead-emails.ts):
 * light background, amber accent, inline styles for email-client safety.
 */

import {
  mistakeById,
  sortByPriority,
  scoreTierFor,
} from "@/app/[locale]/(marketing)/mistakes/mistakes-data";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";
const SAMPLE_AUDIT_URL = `${SITE_URL}/sample-audit`;
const DISCORD_URL = DISCORD_INVITE_URL;

const BRAND_BG = BRAND_COLOR_LIGHT;
const DEFAULT_LEAD_UNSUBSCRIBE_URL =
  "mailto:contact@fivemcoach.com?subject=Unsubscribe%20from%20FiveMCoach%20emails";

export const MISTAKES_EMAIL_MESSAGE_CLASS = "marketing" as const;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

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
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
          <tr><td>${brandHeaderHtml(SITE_URL)}</td></tr>
        </table>
        <table class="email-card" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:10px;border:1px solid #e8e6e5;overflow:hidden;">
          <tr><td class="email-content" style="padding:32px 24px;">${content}</td></tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;">
          <tr>
            <td style="text-align:center;font-size:12px;color:#a8a29e;line-height:1.6;">
              You asked for your FiveM server diagnostic. Review the assumptions before you spend again.<br />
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
  <tr><td class="email-cta" style="background:${BRAND_COLOR};border-radius:9999px;">
    <a href="${href}" style="display:inline-block;padding:12px 24px;color:${INK};font-size:14px;font-weight:600;text-decoration:none;">${text}</a>
  </td></tr>
</table>`;
}

/**
 * Build the personalized report email from the lead's flagged mistake ids.
 * Invalid / out-of-range ids are ignored. Returns { subject, html }.
 */
export function mistakesReportEmail(
  flaggedIds: readonly number[],
  unsubscribeUrl = DEFAULT_LEAD_UNSUBSCRIBE_URL,
): {
  subject: string;
  html: string;
} {
  const ranked = sortByPriority(flaggedIds)
    .map(mistakeById)
    .filter((m): m is NonNullable<typeof m> => Boolean(m));
  const count = ranked.length;
  const tier = scoreTierFor(count);

  const subject =
    count > 0
      ? `Your ${count}-pattern FiveM server review summary`
      : "Your FiveM server review summary";

  const top = ranked[0];
  const rest = ranked.slice(1);

  const topBlock = top
    ? `<div style="background:${BRAND_BG};border-left:3px solid ${BRAND_COLOR};border-radius:0 8px 8px 0;padding:16px 20px;margin:0 0 20px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${BRAND_COLOR};">Suggested first review</p>
        <p style="margin:0 0 8px;font-size:16px;font-weight:700;color:#1c1917;line-height:1.4;">${escapeHtml(top.title)}</p>
        <p style="margin:0;font-size:15px;color:#44403c;line-height:1.6;">${escapeHtml(top.fix)}</p>
      </div>`
    : `<p style="margin:0 0 20px;font-size:15px;color:#44403c;line-height:1.6;">
        You did not select any of the seven patterns. Verify the remaining assumptions before changing the stack.
      </p>`;

  const restBlock =
    rest.length > 0
      ? `<p style="margin:0 0 8px;font-size:15px;font-weight:600;color:#1c1917;">Then review:</p>
         <ol style="margin:0 0 20px;padding-left:20px;font-size:15px;color:#44403c;line-height:1.7;">
           ${rest
             .map(
               (m) =>
                 `<li style="margin-bottom:10px;"><strong>${escapeHtml(m.title)}.</strong> ${escapeHtml(m.fix)}</li>`,
             )
             .join("")}
         </ol>`
      : "";

  return {
    subject,
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">Here's your diagnostic.</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        You selected <strong>${count} of seven operational patterns</strong>. ${escapeHtml(tier.message)}
      </p>
      ${topBlock}
      ${restBlock}
      <p style="margin:0 0 4px;font-size:15px;color:#44403c;line-height:1.6;">
        This order is a planning heuristic, not a measured impact ranking. Verify each suggestion against your actual server and dependencies.
      </p>
      <p style="margin:16px 0 0;font-size:15px;color:#44403c;line-height:1.6;">
        See how a review can turn project context into a prioritized written scope:
      </p>
      ${ctaButton("View the sample audit", SAMPLE_AUDIT_URL)}
      <p style="margin:0;font-size:14px;color:#78716c;line-height:1.6;">
        Or jump into the free Discord with other owners:
        <a href="${DISCORD_URL}" style="color:${BRAND_COLOR};font-weight:600;text-decoration:none;">our Discord server</a>
      </p>
      <p style="margin:18px 0 0;font-size:15px;color:#44403c;line-height:1.6;">
        Talk soon,<br />Kishi, FiveM Coach
      </p>
    `, unsubscribeUrl),
  };
}
