import { db } from "./db";
import {
  normalizeEmail,
  safeDisplayFromEmail,
  usernameFromEmail,
} from "./auth-crypto";
import { issueAuthToken } from "./auth-tokens";
import { sendGuestWelcomeEmail } from "./auth-emails";

// ---------------------------------------------------------------------------
// Guest checkout — resolve a user from an email so a buyer can pay WITHOUT
// logging in first. The user is created at intent time (passwordless), so the
// entire existing billing flow (Stripe customer, subscription/intent, webhook
// fulfillment, Discord role sync) works exactly as it does for a logged-in
// member. The buyer is emailed a link to set a password and sign in.
//
// SECURITY: if the email already belongs to a PASSWORD account, we refuse and
// make them sign in — nobody can check out "as" an existing member.
// ---------------------------------------------------------------------------

export type GuestUserResult =
  | { ok: true; userId: string; created: boolean }
  | { ok: false; reason: "account_exists" | "invalid_email" };

export async function ensureGuestUser(rawEmail: string): Promise<GuestUserResult> {
  const email = normalizeEmail(rawEmail);
  if (!email || !email.includes("@")) {
    return { ok: false, reason: "invalid_email" };
  }

  const existing = await db.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, disabledAt: true },
  });

  if (existing) {
    // A real (password) account or a disabled one must authenticate — never
    // provision a purchase onto an account the buyer hasn't proven they own.
    if (existing.passwordHash || existing.disabledAt) {
      return { ok: false, reason: "account_exists" };
    }
    // A prior passwordless guest with this email — reuse it.
    return { ok: true, userId: existing.id, created: false };
  }

  const displayName = safeDisplayFromEmail(email);
  const data = {
    email,
    name: displayName,
    displayName,
    username: usernameFromEmail(email),
    // Decision: grant access immediately on payment. Purchasing proves enough
    // control of the inbox to skip the verify step; they still set a password
    // via the email link below to sign in.
    emailVerified: new Date(),
    emailVerifiedAt: new Date(),
  };

  try {
    const user = await db.user.create({ data, select: { id: true } });
    return { ok: true, userId: user.id, created: true };
  } catch {
    // Lost the email-uniqueness race to a concurrent create — re-resolve it.
    const now = await db.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true, disabledAt: true },
    });
    if (now && !now.passwordHash && !now.disabledAt) {
      return { ok: true, userId: now.id, created: false };
    }
    return { ok: false, reason: "account_exists" };
  }
}

export type BackfillEmailResult =
  | { ok: true; email: string }
  | { ok: false; reason: "account_exists" | "invalid_email" };

/**
 * Backfill a missing email onto an EXISTING authenticated user's row. Unlike
 * ensureGuestUser (which provisions a brand-new passwordless user), this targets
 * a logged-in user whose `User.email` is null — typically an OAuth signup whose
 * provider returned no email, or a seeded account. Lets checkout self-heal the
 * data instead of dead-ending at a 422.
 *
 * SECURITY: if the email already belongs to a DIFFERENT account, refuse with
 * `account_exists` — a buyer must never claim another member's email mid-checkout.
 */
export async function backfillUserEmail(
  userId: string,
  rawEmail: string,
): Promise<BackfillEmailResult> {
  const email = normalizeEmail(rawEmail);
  if (!email || !email.includes("@")) {
    return { ok: false, reason: "invalid_email" };
  }

  const owner = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });
  // Already owned by someone else → never hijack it.
  if (owner && owner.id !== userId) {
    return { ok: false, reason: "account_exists" };
  }
  // Already set on this same row (double-submit / race) → idempotent success.
  if (owner && owner.id === userId) {
    return { ok: true, email };
  }

  try {
    await db.user.update({ where: { id: userId }, data: { email } });
    return { ok: true, email };
  } catch {
    // Lost the email-uniqueness race to a concurrent write — re-resolve.
    const now = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (now && now.id === userId) return { ok: true, email };
    return { ok: false, reason: "account_exists" };
  }
}

/** Email the guest a set-password link so they can sign in. Never throws. */
export async function sendGuestSetPassword(
  rawEmail: string,
  locale: string,
  origin?: string,
): Promise<void> {
  try {
    const email = normalizeEmail(rawEmail);
    const token = await issueAuthToken(email, "password_reset");
    await sendGuestWelcomeEmail(email, token, locale, origin);
  } catch (err) {
    // Best-effort: the purchase and access already stand; a missing email must
    // not fail checkout. The dashboard's "forgot password" is the fallback.
    console.error("[guest-checkout] set-password email failed:", err);
  }
}

