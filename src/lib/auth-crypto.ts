import { createHash, randomBytes, randomInt } from "crypto";
import bcrypt from "bcryptjs";

const PASSWORD_ROUNDS = 12;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function safeDisplayFromEmail(email: string): string {
  const local = email.split("@")[0] || "member";
  return local
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .slice(0, 64);
}

export function usernameFromEmail(email: string): string {
  return (email.split("@")[0] || "member")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32) || "member";
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, PASSWORD_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function createRawToken(): string {
  return randomBytes(32).toString("hex");
}

/**
 * Cryptographically-random numeric code (default 6 digits) for emailed
 * verification. `randomInt` is uniform and CSPRNG-backed — never Math.random.
 * Zero-padded so every code is exactly `digits` long.
 */
export function createNumericCode(digits = 6): string {
  return randomInt(0, 10 ** digits)
    .toString()
    .padStart(digits, "0");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isStrongEnoughPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 128;
}

