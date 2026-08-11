import crypto from "node:crypto";

// ---------------------------------------------------------------------------
// Lead upsell mapping: each lead product's pathTag -> target core service
// ---------------------------------------------------------------------------

export interface LeadUpsellTarget {
  targetSlug: string;
  originalCents: number;
  upsellCents: number;
}

export const LEAD_UPSELL_MAP: Record<string, LeadUpsellTarget> = {
  server_owner: {
    targetSlug: "debug-triage-pack",
    originalCents: 3900,
    upsellCents: 3100,
  },
  developer: {
    targetSlug: "script-review",
    originalCents: 9900,
    upsellCents: 7900,
  },
};

// Legacy "entrepreneur" pathTag silently normalizes to "developer".
// Why: Tebex monetization is now a module inside Script Creator (developer),
// not a standalone path. Pre-existing lead products with pathTag="entrepreneur"
// continue to upsell — they target the same Script Creator core service.
function normalizeLeadPathTag(pathTag: string): string {
  return pathTag === "entrepreneur" ? "developer" : pathTag;
}

export function getUpsellForPath(
  pathTag: string | null | undefined,
): LeadUpsellTarget | null {
  if (!pathTag) return null;
  return LEAD_UPSELL_MAP[normalizeLeadPathTag(pathTag)] ?? null;
}

export function getUpsellMapEntry(
  pathTag: string | null | undefined,
): LeadUpsellTarget | null {
  return getUpsellForPath(pathTag);
}

export function getUpsellCopy(
  pathTag: string | null | undefined,
): LeadUpsellCopy | null {
  if (!pathTag) return null;
  return LEAD_UPSELL_COPY[normalizeLeadPathTag(pathTag)] ?? null;
}

// Constant-ish copy per path — MEDVi clinical trust voice.
export interface LeadUpsellCopy {
  headline: string;
  subhead: string;
}

export const LEAD_UPSELL_COPY: Record<string, LeadUpsellCopy> = {
  server_owner: {
    headline: "Your blueprint is done. Now stabilize the server.",
    subhead:
      "Owners who pair the blueprint with a triage pack ship faster. 20% off expires in 24 hours.",
  },
  developer: {
    headline: "The guide is yours. Let us review your script.",
    subhead:
      "A Quasar engineer audits performance, security, and Tebex fit. 20% off expires in 24 hours.",
  },
};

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
      typeof parsed.discountCents !== "number" ||
      typeof parsed.upsellCents !== "number" ||
      typeof parsed.expiresAt !== "number"
    ) {
      return null;
    }
    if (parsed.expiresAt < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

