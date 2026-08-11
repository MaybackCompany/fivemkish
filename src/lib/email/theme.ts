/**
 * Shared email theme + HTML helpers (ADR 0002, candidate 03b).
 *
 * These primitives were duplicated across email.ts and the 7 email-* campaign
 * files. They are unified here EXACTLY, byte-for-byte. Where two files rendered
 * genuinely different markup for the "same" primitive (e.g. three distinct
 * `wrap` shells), each variant is preserved as a named export and the registry
 * entry points at the correct one. Nothing here is "cleaned up": the output
 * must reproduce the committed golden fixture byte-identical.
 *
 * DO NOT reflow whitespace, re-order attributes, or "fix" the raw (unescaped)
 * interpolation in `serviceBody` — those bytes are load-bearing.
 */

// ─── Brand tokens ───────────────────────────────────────────

/** Core (email.ts) palette — electric blue chrome. */
export const BRAND_COLOR = "#0091FF"; // electric blue, canonical brand
export const BRAND_COLOR_LIGHT = "#E0F2FF";

/** Campaign (email-*.ts) palette — amber accent, stone ink. */
export const BRAND = "#d97706";
export const BRAND_LIGHT = "#fef3c7";
export const INK = "#1c1917";
export const INK_SOFT = "#44403c";
export const MUTED = "#a8a29e";
export const DANGER_BG = "#fef2f2";
export const DANGER_INK = "#991b1b";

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
// THREE genuinely different shells exist. They are NOT reconcilable to one:
//   - core (email.ts): blue header bar + footer with "Manage email preferences"
//   - card (welcome/conversion/dunning/reengagement/service/triggers): plain
//     brand wordmark, white card, NO footer table, single-line <head>
//   - cardWithFooter (drip): same as card but multi-line <head> and a bottom
//     "build, launch, and monetize" footer table
//
// Each registry entry declares which shell it uses.

/** email.ts `wrapTemplate` — blue chrome + preferences footer. */
export function wrapCore(content: string, siteUrl: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#f9fafb;font-family:'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f9fafb;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 1px 3px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="background-color:${BRAND_COLOR};padding:24px 32px;text-align:center;">
              <h1 style="margin:0;font-size:22px;font-weight:700;color:#ffffff;letter-spacing:-0.02em;">FiveM Coach by Quasar</h1>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:32px;">
              ${content}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:24px 32px;border-top:1px solid #e5e7eb;text-align:center;">
              <p style="margin:0 0 8px;font-size:12px;color:#9ca3af;">
                You received this email because you have an account at FiveM Coach by Quasar.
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
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;padding:32px 16px;">
    <tr><td>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
        <tr><td style="font-size:18px;font-weight:700;color:${INK};">FiveM Coach by Quasar</td></tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #e7e5e4;overflow:hidden;">
        <tr><td style="padding:32px 24px;">${content}</td></tr>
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
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background:#f5f5f4;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;padding:32px 16px;">
    <tr><td>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
        <tr><td style="font-size:18px;font-weight:700;color:${INK};">FiveM Coach by Quasar</td></tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;border:1px solid #e7e5e4;overflow:hidden;">
        <tr><td style="padding:32px 24px;">${content}</td></tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:24px;">
        <tr><td style="text-align:center;font-size:12px;color:${MUTED};line-height:1.6;">
          FiveM Coach by Quasar: build, launch, and monetize your FiveM server.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ─── CTA buttons ────────────────────────────────────────────

/** email.ts `ctaButton` — blue button, indented differently from the amber one. */
export function ctaCore(text: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
  <tr>
    <td style="background-color:${BRAND_COLOR};border-radius:8px;">
      <a href="${url}" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
        ${text}
      </a>
    </td>
  </tr>
</table>`;
}

/**
 * Amber `cta` used by welcome, conversion, dunning, reengagement, service.
 * Single-line anchor.
 */
export function cta(text: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
  <tr><td style="background:${BRAND};border-radius:8px;">
    <a href="${url}" style="display:inline-block;padding:12px 24px;color:#fff;font-size:14px;font-weight:600;text-decoration:none;">${text}</a>
  </td></tr>
</table>`;
}

/**
 * Amber `cta` used by drip and triggers — same as `cta` but the anchor label
 * sits on its own indented line (extra newlines + 6 spaces). Byte-distinct.
 */
export function ctaBlock(text: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0;">
  <tr><td style="background:${BRAND};border-radius:8px;">
    <a href="${url}" style="display:inline-block;padding:12px 24px;color:#fff;font-size:14px;font-weight:600;text-decoration:none;">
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

/**
 * email-welcome `pathPrimer`. Preserved verbatim (labels come from PATH_LABELS).
 */
export function pathPrimer(path: PathValue): {
  label: string;
  firstUnlock: string;
  outcome: string;
} {
  switch (path) {
    case "server_owner":
      return {
        label: PATH_LABELS.server_owner,
        firstUnlock: "Your framework + VPS picked in under 15 minutes",
        outcome: "a live, stable server with real players inside 14 days",
      };
    case "developer":
      return {
        label: PATH_LABELS.developer,
        firstUnlock: "Your Lua + FiveM API foundation installed in under 30 minutes",
        outcome: "your first working custom resource shipped, and the Tebex monetization module unlocked, inside 21 days",
      };
    default:
      return {
        label: "Member",
        firstUnlock: "Your path picked and your roadmap live inside 10 minutes",
        outcome: "your first milestone shipped this week",
      };
  }
}

