import { DISCORD_INVITE_URL } from "@/lib/brand";
/**
 * Personalized "FiveM server cost breakdown" report email (lead-magnet Email 1).
 * Sent immediately on capture; the day 1/3/5/7 nurture drip
 * (src/lib/lead-nurture.ts) handles the rest of the sequence.
 *
 * Visual language matches the existing lead drip (src/lib/lead-emails.ts):
 * light background, amber accent, inline styles for email-client safety.
 * No income claims, no em-dashes in copy. Third-party figures are estimates.
 */

import {
  BUILD_PATHS, costItemById, totalsFor,
} from "@/app/[locale]/(marketing)/fivem-server-cost/server-cost-data";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";
const AUDIT_CALL_URL = "https://cal.com/kishi/fivemaudit";
const DISCORD_URL = DISCORD_INVITE_URL;

const BRAND_COLOR = "#d97706"; // amber-600 (matches lead drip)
const BRAND_BG = "#fef3c7"; // amber-50

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function eurRange(low: number, high: number): string {
  if (low === high) return `EUR ${low.toLocaleString("en-US")}`;
  return `EUR ${low.toLocaleString("en-US")} to ${high.toLocaleString("en-US")}`;
}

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
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
          <tr><td style="font-size:18px;font-weight:700;color:#1c1917;">FiveM Coach by Quasar</td></tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #e7e5e4;overflow:hidden;">
          <tr><td style="padding:32px 24px;">${content}</td></tr>
        </table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;">
          <tr>
            <td style="text-align:center;font-size:12px;color:#a8a29e;line-height:1.6;">
              You asked for your FiveM server cost breakdown. Plan the build before you spend again.<br />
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
  <tr><td style="background:${BRAND_COLOR};border-radius:8px;">
    <a href="${href}" style="display:inline-block;padding:12px 24px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">${text}</a>
  </td></tr>
</table>`;
}

/**
 * Build the personalized cost-breakdown email from the lead's selected item
 * ids. Invalid / out-of-range ids are ignored. Returns { subject, html }.
 */
export function serverCostReportEmail(selectedIds: readonly number[]): {
  subject: string;
  html: string;
} {
  const items = [...new Set(selectedIds)]
    .map(costItemById)
    .filter((i): i is NonNullable<typeof i> => Boolean(i));
  const totals = totalsFor(items.map((i) => i.id));

  const subject = "Your FiveM server cost breakdown";

  const totalsBlock = `<div style="background:${BRAND_BG};border-left:3px solid ${BRAND_COLOR};border-radius:0 8px 8px 0;padding:16px 20px;margin:0 0 20px;">
      <p style="margin:0 0 10px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${BRAND_COLOR};">Your estimate</p>
      <p style="margin:0 0 4px;font-size:16px;color:#1c1917;"><strong>To launch:</strong> ${eurRange(totals.onceLow, totals.onceHigh)} one-time</p>
      <p style="margin:0;font-size:16px;color:#1c1917;"><strong>To keep running:</strong> ${eurRange(totals.monthlyLow, totals.monthlyHigh)} per month</p>
    </div>`;

  const itemsBlock =
    items.length > 0
      ? `<p style="margin:0 0 8px;font-size:15px;font-weight:600;color:#1c1917;">What you picked, and where to get it:</p>
         <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">
           ${items
             .map(
               (i) =>
                 `<tr>
                    <td style="padding:8px 0;border-bottom:1px solid #f0efed;font-size:14px;color:#1c1917;line-height:1.5;">
                      <strong>${escapeHtml(i.name)}</strong> &mdash; ${eurRange(i.lowEur, i.highEur)} ${i.period === "once" ? "one-time" : "per month"}<br />
                      <span style="font-size:13px;color:#78716c;">${escapeHtml(i.getIt)}</span>
                    </td>
                  </tr>`,
             )
             .join("")}
         </table>`
      : "";

  const pathsBlock = `<p style="margin:0 0 8px;font-size:15px;font-weight:600;color:#1c1917;">Three ways to build it:</p>
     <ul style="margin:0 0 20px;padding-left:20px;font-size:14px;color:#44403c;line-height:1.7;">
       ${BUILD_PATHS.map(
         (p) => `<li style="margin-bottom:8px;"><strong>${escapeHtml(p.name)} (${escapeHtml(p.tier)}, ${escapeHtml(p.price)}).</strong> ${escapeHtml(p.blurb)}</li>`,
       ).join("")}
     </ul>`;

  return {
    subject,
    html: wrapEmail(`
      <h1 style="margin:0 0 16px;font-size:22px;color:#1c1917;">Here's your server cost breakdown.</h1>
      <p style="margin:0 0 16px;font-size:15px;color:#44403c;line-height:1.6;">
        Based on what you picked, here is the honest number to launch and to keep it running.
        Third-party figures are estimates. Quasar prices are exact.
      </p>
      ${totalsBlock}
      ${itemsBlock}
      ${pathsBlock}
      <p style="margin:16px 0 0;font-size:15px;color:#44403c;line-height:1.6;">
        Want us to size this to your exact plan and pick the smartest build path for your budget?
        Grab a free 15-minute call, no pitch:
      </p>
      ${ctaButton("Book my free call", AUDIT_CALL_URL)}
      <p style="margin:0;font-size:14px;color:#78716c;line-height:1.6;">
        Or jump into the free Discord with other owners:
        <a href="${DISCORD_URL}" style="color:${BRAND_COLOR};font-weight:600;text-decoration:none;">our Discord server</a>
      </p>
      <p style="margin:18px 0 0;font-size:15px;color:#44403c;line-height:1.6;">
        Talk soon,<br />Kishi, FiveM Coach by Quasar
      </p>
    `),
  };
}

