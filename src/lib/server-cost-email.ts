import { SITE_URL } from "@/lib/brand";
import {
  BRAND_COLOR,
  BRAND_COLOR_LIGHT,
  INK,
  MUTED,
  brandHeaderHtml,
  emailHead,
} from "@/lib/email/theme";
/**
 * Personalized "FiveM server cost breakdown" report email (lead-magnet Email 1).
 * Sent immediately on capture; the day 1/3/5/7 nurture drip
 * (src/lib/lead-nurture.ts) handles the rest of the sequence.
 *
 * Visual language matches the existing lead drip (src/lib/lead-emails.ts):
 * light background, FiveMCoach accent, inline styles for email-client safety.
 * No income claims, no em-dashes in copy. Numeric ranges stay withheld until
 * their dated source review is attached to the public evidence contract.
 */

import { costItemById } from "@/lib/server-cost-data";

const SAMPLE_AUDIT_URL = `${SITE_URL}/sample-audit`;

const BRAND_BG = BRAND_COLOR_LIGHT;
const DEFAULT_LEAD_UNSUBSCRIBE_URL =
  "mailto:contact@fivemcoach.com?subject=Unsubscribe%20from%20FiveMCoach%20emails";

export const SERVER_COST_EMAIL_MESSAGE_CLASS = "transactional" as const;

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
              You asked for your FiveM server cost breakdown. Plan the build before you spend again.<br />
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
 * Build the personalized cost-breakdown email from the lead's selected item
 * ids. Invalid / out-of-range ids are ignored. Returns { subject, html }.
 */
export function serverCostReportEmail(
  selectedIds: readonly number[],
  unsubscribeUrl = DEFAULT_LEAD_UNSUBSCRIBE_URL,
): {
  subject: string;
  html: string;
} {
  const items = [...new Set(selectedIds)]
    .map(costItemById)
    .filter((i): i is NonNullable<typeof i> => Boolean(i));

  const subject = "Your FiveM server cost planning checklist";

  const evidenceBoundary = `<div style="background:${BRAND_BG};border-left:3px solid ${BRAND_COLOR};border-radius:0 8px 8px 0;padding:16px 20px;margin:0 0 20px;">
      <p style="margin:0 0 10px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${BRAND_COLOR};">Evidence boundary</p>
      <p style="margin:0;font-size:15px;color:#1c1917;line-height:1.6;">No dated source review is attached to the current third-party ranges, so this report withholds numeric estimates. Request current vendor quotes before budgeting.</p>
    </div>`;

  const itemsBlock =
    items.length > 0
      ? `<p style="margin:0 0 8px;font-size:15px;font-weight:600;color:#1c1917;">What you picked:</p>
         <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">
           ${items
             .map(
               (i) =>
                 `<tr>
                   <td style="padding:8px 0;border-bottom:1px solid #f0efed;font-size:14px;color:#1c1917;line-height:1.5;">
                      <strong>${escapeHtml(i.name)}</strong>: ${i.period === "once" ? "one-time purchase category" : "recurring-cost category"}
                    </td>
                  </tr>`,
             )
             .join("")}
         </table>`
      : "";

  return {
    subject,
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">Here's your server cost planning checklist.</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        Based on what you picked, this is a planning estimate of the categories to investigate.
        Confirm current vendor quotes, licenses, taxes, and project scope before buying.
      </p>
      ${evidenceBoundary}
      ${itemsBlock}
      <p style="margin:16px 0 0;font-size:15px;color:#44403c;line-height:1.6;">
        See how project assumptions can be documented before implementation:
      </p>
      ${ctaButton("View the sample audit", SAMPLE_AUDIT_URL)}
      <p style="margin:0;font-size:14px;color:#78716c;line-height:1.6;">
        For a scoped project question, email
        <a href="mailto:contact@fivemcoach.com" style="color:${BRAND_COLOR};font-weight:600;text-decoration:none;">contact@fivemcoach.com</a>.
      </p>
      <p style="margin:18px 0 0;font-size:15px;color:#44403c;line-height:1.6;">
        Talk soon,<br />Kishi, FiveMCoach
      </p>
    `, unsubscribeUrl),
  };
}
