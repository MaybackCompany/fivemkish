/**
 * Shared FiveMCoach email theme + HTML helpers.
 *
 * Table layout and inline styles remain the compatibility baseline. The small
 * embedded style block adds narrow-screen spacing and explicit dark-mode
 * colors for clients that support media queries; unsupported clients retain a
 * readable light presentation.
 */

// ─── Brand tokens ───────────────────────────────────────────

/** Email-safe equivalents of the semantic tokens in design.md. */
export const BRAND_COLOR = "#3ba6f1";
export const BRAND_COLOR_LIGHT = "#c1e1f7";
export const BRAND = BRAND_COLOR;
export const BRAND_LIGHT = BRAND_COLOR_LIGHT;
export const INK = "#0c0a09";
export const INK_SOFT = "#57534e";
export const MUTED = "#78716c";
export const DANGER_BG = "#fef2f2";
export const DANGER_INK = "#991b1b";

const DEFAULT_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";

export function emailHead(): string {
  return `<meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <style>
    @media only screen and (max-width: 600px) {
      .email-shell { padding: 20px 12px !important; }
      .email-content { padding: 24px 20px !important; }
      .email-cta, .email-cta a { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
    }
    @media (prefers-color-scheme: dark) {
      .email-page { background: #1c1917 !important; }
      .email-card { background: #292524 !important; border-color: #44403c !important; }
      .email-brand-text, .email-card h1, .email-card h2, .email-card strong { color: #ffffff !important; }
      .email-card p, .email-card li { color: #d6d3d1 !important; }
      .email-muted { color: #a8a29e !important; }
      .email-logo-light { display: none !important; }
      .email-logo-dark { display: block !important; }
    }
  </style>`;
}

export function brandHeaderHtml(siteUrl = DEFAULT_SITE_URL): string {
  const origin = siteUrl.replace(/\/$/, "");
  return `<a href="${origin}/" style="display:inline-block;text-decoration:none;">
    <img class="email-logo-light" src="${origin}/brand/fivemcoach/wordmark-light.svg" width="184" alt="FiveMCoach" style="display:block;width:184px;max-width:100%;height:auto;border:0;" />
    <img class="email-logo-dark" src="${origin}/brand/fivemcoach/wordmark-dark.svg" width="184" alt="" role="presentation" style="display:none;width:184px;max-width:100%;height:auto;border:0;" />
  </a>`;
}

// ─── Escape ─────────────────────────────────────────────────

/**
 * HTML-escape. Identical implementation across all source files (email.ts,
 * email-welcome, email-drip, email-triggers all had a copy).
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ─── Wrap variants ──────────────────────────────────────────
//
// Three shell variants remain because their footer behavior differs:
//   - core (email.ts): account context + "Manage email preferences"
//   - card (welcome/conversion/dunning/reengagement/service/triggers): plain
//     brand wordmark, white card, NO footer table, single-line <head>
//   - cardWithFooter (drip): same as card plus a brand-context footer table
//
// Each registry entry declares which shell it uses.

/** email.ts `wrapTemplate` — account context + preferences footer. */
export function wrapCore(content: string, siteUrl: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  ${emailHead()}
</head>
<body class="email-page" style="margin:0;padding:0;background-color:#ffffff;font-family:'Inter','Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
  <table class="email-page email-shell" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;padding:32px 16px;">
    <tr>
      <td align="center">
        <table class="email-card" role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background-color:#ffffff;border:1px solid #e8e6e5;border-radius:10px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:24px 32px;text-align:left;">
              ${brandHeaderHtml(siteUrl)}
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td class="email-content" style="padding:32px;">
              ${content}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:24px 32px;border-top:1px solid #e5e7eb;text-align:center;">
              <p style="margin:0 0 8px;font-size:12px;color:#9ca3af;">
                You received this email because you have a FiveMCoach account.
              </p>
              <a href="${siteUrl}/settings/notifications" style="font-size:12px;color:#6b7280;text-decoration:underline;">
                Manage email preferences
              </a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Card shell used by welcome, conversion, dunning, reengagement, service, and
 * triggers. Single-line <head>. No footer table.
 */
export function wrapCard(content: string): string {
  return `<!DOCTYPE html>
<html lang="en"><head>${emailHead()}</head>
<body class="email-page" style="margin:0;padding:0;background:#ffffff;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table class="email-shell" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;padding:32px 16px;">
    <tr><td>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
        <tr><td>${brandHeaderHtml()}</td></tr>
      </table>
      <table class="email-card" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:10px;border:1px solid #e8e6e5;overflow:hidden;">
        <tr><td class="email-content" style="padding:32px 24px;">${content}</td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

/**
 * Card shell used ONLY by the drip campaigns. Multi-line <head> plus a bottom
 * tagline footer table. Byte-distinct from `wrapCard`.
 */
export function wrapCardWithFooter(content: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  ${emailHead()}
</head>
<body class="email-page" style="margin:0;padding:0;background:#ffffff;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table class="email-shell" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;padding:32px 16px;">
    <tr><td>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
        <tr><td>${brandHeaderHtml()}</td></tr>
      </table>
      <table class="email-card" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:10px;border:1px solid #e8e6e5;overflow:hidden;">
        <tr><td class="email-content" style="padding:32px 24px;">${content}</td></tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;">
        <tr><td style="text-align:center;font-size:12px;color:${MUTED};line-height:1.6;">
          FiveMCoach: practical guidance for building and running your FiveM server.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── CTA buttons ────────────────────────────────────────────

/** email.ts `ctaButton`. */
export function ctaCore(text: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
  <tr>
    <td class="email-cta" style="background-color:${BRAND_COLOR};border-radius:9999px;">
      <a href="${url}" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:${INK};text-decoration:none;">
        ${text}
      </a>
    </td>
  </tr>
</table>`;
}

/**
 * CTA used by welcome, conversion, dunning, reengagement, and service.
 * Single-line anchor.
 */
export function cta(text: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
  <tr><td class="email-cta" style="background:${BRAND};border-radius:9999px;">
    <a href="${url}" style="display:inline-block;padding:12px 24px;color:${INK};font-size:14px;font-weight:600;text-decoration:none;">${text}</a>
  </td></tr>
</table>`;
}

/**
 * CTA used by drip and triggers — same as `cta` but the anchor label
 * sits on its own indented line (extra newlines + 6 spaces). Byte-distinct.
 */
export function ctaBlock(text: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
  <tr><td class="email-cta" style="background:${BRAND};border-radius:9999px;">
    <a href="${url}" style="display:inline-block;padding:12px 24px;color:${INK};font-size:14px;font-weight:600;text-decoration:none;">
      ${text}
    </a>
  </td></tr>
</table>`;
}

// ─── Footers / unsubscribe ──────────────────────────────────

/**
 * email.ts lifecycle inline unsubscribe anchor. Callers wrap this in their own
 * <p>. `unsubscribeFooterHtml(url)` in email.ts produced exactly this string.
 */
export function unsubAnchorCore(url: string): string {
  return `<a href="${url}" style="color:#9ca3af;text-decoration:underline;">Unsubscribe from these emails</a>`;
}

/**
 * Amber "Manage email preferences" footer paragraph. Used by welcome,
 * conversion, dunning, reengagement, service.
 */
export function unsubManageFooter(url: string): string {
  return `<p style="margin:24px 0 0;font-size:12px;color:${MUTED};">
    <a href="${url}" style="color:${MUTED};text-decoration:underline;">Manage email preferences</a>
  </p>`;
}

/**
 * Amber "Unsubscribe from these emails" footer paragraph. Used by drip and
 * triggers (their `unsubFooter` / `unsubHtml`).
 */
export function unsubUnsubscribeFooter(url: string): string {
  return `<p style="margin:24px 0 0;font-size:12px;color:${MUTED};">
    <a href="${url}" style="color:${MUTED};text-decoration:underline;">Unsubscribe from these emails</a>
  </p>`;
}

// ─── Blocks ─────────────────────────────────────────────────

/** email.ts winback `promoBlock`. */
export function promoBlock(code: string, label: string): string {
  return `<div style="background:${BRAND_COLOR_LIGHT};border-radius:10px;padding:16px 18px;margin:0 0 18px;text-align:center;">
    <p style="margin:0 0 6px;font-size:12px;color:#78350f;letter-spacing:0.08em;text-transform:uppercase;font-weight:600;">Your code</p>
    <p style="margin:0 0 6px;font-size:22px;color:#111827;font-weight:700;letter-spacing:0.04em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${code}</p>
    <p style="margin:0;font-size:13px;color:#78350f;line-height:1.5;">${label}</p>
  </div>`;
}

/** email-dunning `dangerBlock`. */
export function dangerBlock(html: string): string {
  return `<div style="background:${DANGER_BG};border-left:3px solid #ef4444;border-radius:0 8px 8px 0;padding:14px 18px;margin:0 0 18px;">
    <p style="margin:0;font-size:14px;color:${DANGER_INK};font-weight:600;line-height:1.55;">${html}</p>
  </div>`;
}

/** email-drip `quote`. */
export function quote(text: string, attribution: string): string {
  return `<div style="background:${BRAND_LIGHT};border-left:3px solid ${BRAND};border-radius:0 8px 8px 0;padding:14px 18px;margin:0 0 18px;">
    <p style="margin:0 0 6px;font-size:14px;color:${INK_SOFT};line-height:1.6;font-style:italic;">${text}</p>
    <p style="margin:0;font-size:12px;color:${INK};font-weight:600;">&mdash; ${attribution}</p>
  </div>`;
}

// ─── Path primer (email-welcome) ────────────────────────────

import { PATH_LABELS, type UserPath } from "@/lib/user-path";

export type PathValue = UserPath | null;

/** Path-specific, evidence-safe orientation copy for welcome emails. */
export function pathPrimer(path: PathValue): {
  label: string;
  firstUnlock: string;
  outcome: string;
} {
  switch (path) {
    case "server_owner":
      return {
        label: PATH_LABELS.server_owner,
        firstUnlock: "Review your framework, hosting, and first server milestone",
        outcome: "a documented server foundation and a concrete next milestone",
      };
    case "developer":
      return {
        label: PATH_LABELS.developer,
        firstUnlock: "Review your Lua environment, FiveM APIs, and first resource milestone",
        outcome: "a working resource milestone and a clearer delivery checklist",
      };
    default:
      return {
        label: "Member",
        firstUnlock: "Choose your path and open its first recommended milestone",
        outcome: "a selected path and a clear next step in your dashboard",
      };
  }
}
