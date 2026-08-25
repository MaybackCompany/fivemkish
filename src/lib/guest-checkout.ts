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
// member. The paid webhook emails the set-password link after fulfillment.
//
// SECURITY: if the email already belongs to a PASSWORD account, we refuse and
// make them sign in — nobody can check out "as" an existing member.
// ---------------------------------------------------------------------------

export type GuestUserResult =
  | { ok: true; userId: string; created: boolean }
  | { ok: false; reason: "account_exists" | "invalid_email" };

const GUEST_CANDIDATE_SELECT = {
  id: true,
  passwordHash: true,
  disabledAt: true,
  discordId: true,
  role: true,
  permissionLevel: true,
  isLifetime: true,
  _count: {
    select: {
      accounts: true,
      sessions: true,
      purchases: true,
      subscriptions: true,
    },
  },
} as const;

interface GuestCandidate {
  id: string;
  passwordHash: string | null;
  disabledAt: Date | null;
  discordId: string | null;
  role: string;
  permissionLevel: number;
  isLifetime: boolean;
  _count: {
    accounts: number;
    sessions: number;
    purchases: number;
    subscriptions: number;
  };
}

/**
 * A reusable guest is an abandoned checkout shell, not merely a passwordless
 * user. OAuth/Discord accounts are passwordless too, so `passwordHash === null`
 * alone would let a public checkout bind a payment to somebody else's account.
 */
export function isReusableGuestCandidate(candidate: GuestCandidate): boolean {
  return (
    !candidate.passwordHash &&
    !candidate.disabledAt &&
    !candidate.discordId &&
    candidate.role === "member" &&
    candidate.permissionLevel === 0 &&
    !candidate.isLifetime &&
    candidate._count.accounts === 0 &&
    candidate._count.sessions === 0 &&
    candidate._count.purchases === 0 &&
    candidate._count.subscriptions === 0
  );
}

export async function ensureGuestUser(rawEmail: string): Promise<GuestUserResult> {
  const email = normalizeEmail(rawEmail);
  if (!email || !email.includes("@")) {
    return { ok: false, reason: "invalid_email" };
  }

  const existing = await db.user.findUnique({
    where: { email },
    select: GUEST_CANDIDATE_SELECT,
  });

  if (existing) {
    // Only an untouched shell created by a prior abandoned guest checkout may
    // be reused. Every account with identity, access, billing history, a
    // session, or elevated privileges must authenticate first.
    if (!isReusableGuestCandidate(existing)) {
      return { ok: false, reason: "account_exists" };
    }
    return { ok: true, userId: existing.id, created: false };
  }

  const displayName = safeDisplayFromEmail(email);
  const data = {
    email,
    name: displayName,
    displayName,
    username: usernameFromEmail(email),
  };

  try {
    const user = await db.user.create({ data, select: { id: true } });
    return { ok: true, userId: user.id, created: true };
  } catch {
    // Lost the email-uniqueness race to a concurrent create — re-resolve it.
    const now = await db.user.findUnique({
      where: { email },
      select: GUEST_CANDIDATE_SELECT,
    });
    if (now && isReusableGuestCandidate(now)) {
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
): Promise<boolean> {
  try {
    const email = normalizeEmail(rawEmail);
    const token = await issueAuthToken(email, "password_reset");
    return (await sendGuestWelcomeEmail(email, token, locale, origin)).success;
  } catch (err) {
    // Best-effort: the purchase and access already stand; a missing email must
    // not fail checkout. The dashboard's "forgot password" is the fallback.
    console.error("[guest-checkout] set-password email failed:", err);
    return false;
  }
}

/** Send a paid guest's account-setup link once fulfillment has succeeded. */
export async function sendGuestSetPasswordAfterPurchase(
  userId: string,
  locale: string,
  origin?: string,
): Promise<void> {
  const template = "guest_set_password_after_purchase";
  const existing = await db.emailLog.findUnique({
    where: { userId_template: { userId, template } },
  });
  if (existing) return;

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, passwordHash: true, disabledAt: true },
  });
  if (!user?.email || user.passwordHash || user.disabledAt) return;

  if (await sendGuestSetPassword(user.email, locale, origin)) {
    await db.emailLog.create({ data: { userId, template } }).catch(() => undefined);
  }
}
