import crypto from "node:crypto";
export {
  getUpsellCopy,
  getUpsellForPath,
  getUpsellMapEntry,
  LEAD_UPSELL_COPY,
  LEAD_UPSELL_MAP,
} from "@/lib/lead-upsell-shared";
export type { LeadUpsellCopy, LeadUpsellTarget } from "@/lib/lead-upsell-shared";

// ---------------------------------------------------------------------------
// HMAC signed token
// ---------------------------------------------------------------------------

export interface LeadUpsellPayload {
  userId: string;
  sourceProductId: string;
  targetProductId: string;
  discountCents: number;
  upsellCents: number;
  expiresAt: number; // epoch ms
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not configured");
  }
  return secret;
}

function base64url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64urlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64");
}

export function signLeadUpsell(payload: LeadUpsellPayload): string {
  const json = JSON.stringify(payload);
  const encodedPayload = base64url(json);
  const signature = crypto
    .createHmac("sha256", getSecret())
    .update(encodedPayload)
    .digest();
  return `${encodedPayload}.${base64url(signature)}`;
}

export function verifyLeadUpsell(token: string): LeadUpsellPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, signaturePart] = parts;

  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(encodedPayload)
    .digest();
  let provided: Buffer;
  try {
    provided = base64urlDecode(signaturePart);
  } catch {
    return null;
  }

  if (provided.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(provided, expected)) return null;

  try {
    const json = base64urlDecode(encodedPayload).toString("utf8");
    const parsed = JSON.parse(json) as LeadUpsellPayload;
    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.sourceProductId !== "string" ||
      typeof parsed.targetProductId !== "string" ||
      !Number.isSafeInteger(parsed.discountCents) ||
      parsed.discountCents < 0 ||
      !Number.isSafeInteger(parsed.upsellCents) ||
      parsed.upsellCents < 50 ||
      !Number.isSafeInteger(parsed.expiresAt)
    ) {
      return null;
    }
    if (parsed.expiresAt <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}
