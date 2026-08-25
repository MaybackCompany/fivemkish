import { sendEmail } from "@/lib/email";
import { localePathPrefix } from "@/i18n/config";
import {
  BRAND_COLOR,
  INK,
  INK_SOFT,
  brandHeaderHtml,
  emailHead,
} from "@/lib/email/theme";

/**
 * Canonical public origin. Last-resort fallback so production can never emit a
 * loopback verification link even when every env var is missing.
 */
const CANONICAL_SITE_URL = "https://fivemcoach.com";

/**
 * Resolve the public site origin at call time (not module load) so runtime env
 * from .env.production is honored.
 *
 * SITE_URL is a server-only var read fresh from process.env at runtime. The
 * NEXT_PUBLIC_* vars are inlined by Next at BUILD time - if the production
 * build ran without them, their references are baked to `undefined` and the
 * runtime value is ignored. That is exactly what produced localhost links, so
 * the server-only SITE_URL is the reliable primary source.
 */
function resolveSiteUrl(): string {
  return (
    process.env.SITE_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.NODE_ENV === "production"
      ? CANONICAL_SITE_URL
      : "http://localhost:3004")
  );
}

/** True for loopback/internal origins that are unreachable from an inbox. */
function isLocalOrigin(value: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?(\/|$)/i.test(
    value,
  );
}

/**
 * Resolve the public base URL for emailed links.
 *
 * Production: ALWAYS use the canonical public host. Behind the Cloudflare
 * Tunnel the incoming request origin is an internal loopback (e.g.
 * http://localhost:3001) that no email recipient can open - trusting it
 * produced verification links that "did nothing" when clicked. A misconfigured
 * local SITE_URL is also guarded against.
 *
 * Dev: SITE_URL is the localhost fallback, so honor the actual request origin
 * to match whatever local port the dev server runs on (its token lives in the
 * same dev DB, so the link still resolves).
 */
function baseUrl(origin?: string): string {
  const site = resolveSiteUrl().replace(/\/$/, "");

  if (process.env.NODE_ENV === "production") {
    return isLocalOrigin(site) ? CANONICAL_SITE_URL : site;
  }

  if (!isLocalOrigin(site)) return site;
  if (origin && /^https?:\/\//.test(origin)) return origin.replace(/\/$/, "");
  return site;
}

function authEmailHtml(title: string, body: string, cta: string, href: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>${emailHead()}</head>
<body class="email-page" style="margin:0;background:#ffffff;font-family:Inter,Arial,sans-serif;color:${INK};">
  <table class="email-shell" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr><td align="center">
      <table class="email-card" role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border:1px solid #e8e6e5;border-radius:10px;overflow:hidden;">
        <tr><td style="padding:28px 28px 0;">${brandHeaderHtml(baseUrl())}</td></tr>
        <tr><td class="email-content" style="padding:24px 28px 8px;">
          <h1 style="margin:0 0 12px;font-size:24px;font-weight:600;line-height:1.2;color:${INK};">${title}</h1>
          <p style="margin:0;color:${INK_SOFT};font-size:15px;line-height:1.6;">${body}</p>
          <p style="margin:28px 0;">
            <a href="${href}" style="display:inline-block;background:${BRAND_COLOR};color:#0c0a09;padding:13px 18px;border-radius:9999px;text-decoration:none;font-weight:600;">${cta}</a>
          </p>
          <p class="email-muted" style="margin:0 0 20px;color:#78716c;font-size:12px;line-height:1.5;word-break:break-all;">If the button does not work, open this link:<br /><a href="${href}" style="color:#3398e1;">${href}</a></p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function authCodeEmailHtml(title: string, body: string, code: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>${emailHead()}</head>
<body class="email-page" style="margin:0;background:#ffffff;font-family:Inter,Arial,sans-serif;color:${INK};">
  <table class="email-shell" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
    <tr><td align="center">
      <table class="email-card" role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border:1px solid #e8e6e5;border-radius:10px;overflow:hidden;">
        <tr><td style="padding:28px 28px 0;">${brandHeaderHtml(baseUrl())}</td></tr>
        <tr><td class="email-content" style="padding:24px 28px 8px;">
          <h1 style="margin:0 0 12px;font-size:24px;font-weight:600;line-height:1.2;color:${INK};">${title}</h1>
          <p style="margin:0 0 20px;color:${INK_SOFT};font-size:15px;line-height:1.6;">${body}</p>
          <p style="margin:0 0 8px;font-size:34px;font-weight:600;letter-spacing:10px;color:${INK};">${code}</p>
          <p style="margin:0 0 20px;color:#9a9286;font-size:12px;line-height:1.5;">This code expires in 10 minutes. If you did not request it, ignore this email.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export async function sendVerificationCodeEmail(
  email: string,
  code: string,
) {
  return sendEmail(
    email,
    `${code} is your FiveMCoach verification code`,
    authCodeEmailHtml(
      "Verify your account",
      "Enter this 6-digit code on the sign-up screen to activate your FiveMCoach account.",
      code,
    ),
  );
}

export async function sendPasswordResetEmail(
  email: string,
  token: string,
  locale = "en",
  origin?: string,
) {
  const url = `${baseUrl(origin)}${localePathPrefix(locale)}/reset-password?token=${encodeURIComponent(token)}`;
  return sendEmail(
    email,
    "Reset your FiveMCoach password",
    authEmailHtml(
      "Reset your password",
      "Use this link to set a new password. It expires in 30 minutes.",
      "Reset password",
      url,
    ),
  );
}

// Sent after a GUEST checkout: confirms the purchase and links them to set a
// password so they can sign in. Reuses the password_reset token + page (the
// freshly-created account has no password yet, so /reset-password sets it).
export async function sendGuestWelcomeEmail(
  email: string,
  token: string,
  locale = "en",
  origin?: string,
) {
  const url = `${baseUrl(origin)}${localePathPrefix(locale)}/reset-password?token=${encodeURIComponent(token)}`;
  return sendEmail(
    email,
    "Your purchase is confirmed, finish setting up your account",
    authEmailHtml(
      "Welcome, set your password",
      "Thanks for your purchase. Set a password to access your dashboard and courses, and to connect your Discord for member roles.",
      "Set your password",
      url,
    ),
  );
}
