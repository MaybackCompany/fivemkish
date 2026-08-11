import { db } from "@/lib/db";
import {
  createNumericCode,
  createRawToken,
  hashToken,
  normalizeEmail,
} from "@/lib/auth-crypto";

export type AuthTokenType = "email_verification" | "password_reset";

const TOKEN_TTL_SECONDS: Record<AuthTokenType, number> = {
  email_verification: 60 * 60 * 24,
  password_reset: 60 * 30,
};

// Short window for a typed 6-digit code — long enough to read an email, short
// enough that a brute-force (capped by the rate-limiter) has almost no runway.
const EMAIL_CODE_TTL_SECONDS = 60 * 10;

export async function issueAuthToken(
  email: string,
  type: AuthTokenType,
): Promise<string> {
  const identifier = normalizeEmail(email);
  const rawToken = createRawToken();
  const token = hashToken(rawToken);
  const expires = new Date(Date.now() + TOKEN_TTL_SECONDS[type] * 1000);

  await db.verificationToken.deleteMany({
    where: { identifier, type },
  });
  await db.verificationToken.create({
    data: { identifier, token, type, expires },
  });

  return rawToken;
}

export async function consumeAuthToken(
  rawToken: string,
  type: AuthTokenType,
): Promise<string | null> {
  const token = hashToken(rawToken);
  const row = await db.verificationToken.findUnique({
    where: { token },
  });

  if (!row || row.type !== type) return null;

  await db.verificationToken.delete({ where: { token } });

  if (row.expires.getTime() < Date.now()) return null;
  return row.identifier;
}

/**
 * Email-verification via a typed 6-digit code, stored in the SAME
 * `verificationToken` table as the link tokens — no extra model.
 *
 * A bare code hash would collide across users on the table's unique `token`
 * (every "123456" hashes identically), so the stored token is `hash(email:code)`
 * — unique per email, and recomputable from the submitted (email, code) for an
 * O(1) lookup. Brute-force is capped by the auth rate-limiter at the route, not
 * an `attempts` column, so the code path needs no schema change.
 */
function emailCodeToken(identifier: string, code: string): string {
  return hashToken(`${identifier}:${code}`);
}

export async function issueEmailCode(email: string): Promise<string> {
  const identifier = normalizeEmail(email);
  const code = createNumericCode(6);
  const token = emailCodeToken(identifier, code);
  const expires = new Date(Date.now() + EMAIL_CODE_TTL_SECONDS * 1000);

  await db.verificationToken.deleteMany({
    where: { identifier, type: "email_verification" },
  });
  await db.verificationToken.create({
    data: { identifier, token, type: "email_verification", expires },
  });

  return code;
}

/**
 * Validate and single-use-consume a typed code. A wrong code hashes to a token
 * that does not exist, so it never deletes the legitimate pending code — only an
 * exact match consumes it. Returns false for unknown/expired/wrong codes.
 */
export async function consumeEmailCode(
  email: string,
  code: string,
): Promise<boolean> {
  const identifier = normalizeEmail(email);
  const token = emailCodeToken(identifier, code);
  const row = await db.verificationToken.findUnique({ where: { token } });

  if (!row || row.type !== "email_verification" || row.identifier !== identifier) {
    return false;
  }

  await db.verificationToken.delete({ where: { token } });

  return row.expires.getTime() >= Date.now();
}

