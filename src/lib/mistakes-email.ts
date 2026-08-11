import { DISCORD_INVITE_URL } from "@/lib/brand";
/**
 * Personalized "7 Deadly FiveM Server Mistakes" report email (lead-magnet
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
              You asked for your FiveM server diagnostic. Build with a roadmap before you spend again.<br />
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
 * Build the personalized report email from the lead's flagged mistake ids.
 * Invalid / out-of-range ids are ignored. Returns { subject, html }.
 */
export function mistakesReportEmail(flaggedIds: readonly number[]): {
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
      ? `Your ${count} FiveM server mistake${count === 1 ? "" : "s"} + the #1 fix`
      : "Your FiveM server diagnostic + the #1 thing to watch";

  const top = ranked[0];
  const rest = ranked.slice(1);

  const topBlock = top
    ? `<div style="background:${BRAND_BG};border-left:3px solid ${BRAND_COLOR};border-radius:0 8px 8px 0;padding:16px 20px;margin:0 0 20px;">
        <p style="margin:0 0 6px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:${BRAND_COLOR};">Fix this first</p>
        <p style="margin:0 0 8px;font-size:16px;font-weight:700;color:#1c1917;line-height:1.4;">${escapeHtml(top.title)}</p>
        <p style="margin:0;font-size:15px;color:#44403c;line-height:1.6;">${escapeHtml(top.fix)}</p>
      </div>`
    : `<p style="margin:0 0 20px;font-size:15px;color:#44403c;line-height:1.6;">
        You didn't flag any of the 7, which already puts you ahead of most owners. Keep pressure on your hook and your first-session experience, that's where servers quietly lose players.
      </p>`;

  const restBlock =
    rest.length > 0
      ? `<p style="margin:0 0 8px;font-size:15px;font-weight:600;color:#1c1917;">Then, in order of impact:</p>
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
        You flagged <strong>${count} of the 7 deadly server mistakes</strong>. ${escapeHtml(tier.message)}
      </p>
      ${topBlock}
      ${restBlock}
      <p style="margin:0 0 4px;font-size:15px;color:#44403c;line-height:1.6;">
        Next in your inbox: the Server Owner's Toolkit (free templates and scripts our clients use), then a couple of real case studies.
      </p>
      <p style="margin:16px 0 0;font-size:15px;color:#44403c;line-height:1.6;">
        Want a senior builder to look at your actual server and tell you exactly what to fix? Grab a free 15-minute audit, no pitch:
      </p>
      ${ctaButton("Book my free server audit", AUDIT_CALL_URL)}
      <p style="margin:0;font-size:14px;color:#78716c;line-height:1.6;">
        Or jump into the free Discord with other owners:
        <a href="${DISCORD_URL}" style="color:${BRAND_COLOR};font-weight:600;text-decoration:none;">our Discord server</a>
      </p>
      <p style="margin:18px 0 0;font-size:15px;color:#44403c;line-height:1.6;">
        Talk soon,<br />Kishi, FiveM Coach
      </p>
    `),
  };
}

