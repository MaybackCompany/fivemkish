/**
 * Low-level email transport (ADR 0002, candidate 03c).
 *
 * This module is intentionally SMALL: it owns only the Resend transport
 * (`sendEmail`) and the unsubscribe-URL minting (`getUnsubscribeUrl`) that the
 * EmailSender seam (src/lib/email/) depends on. Every campaign body — receipts,
 * welcome, lifecycle, drip, dunning, etc. — now lives as a registry entry in
 * src/lib/email/campaigns.ts and is dispatched via EmailSender.send. Do NOT add
 * new campaign bodies here; add a registry entry instead.
 */

import { randomBytes } from "crypto";
import { Resend } from "resend";
import { db } from "@/lib/db";

// ─── Resend Client Singleton ────────────────────────────────

function isRealResendKey(key: string | undefined): boolean {
  if (!key) return false;
  if (key === "re_placeholder") return false;
  // Resend live keys start with "re_" and are longer than the placeholder.
  return key.startsWith("re_") && key.length > "re_placeholder".length;
}

function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY;
  if (!isRealResendKey(apiKey)) {
    console.warn("RESEND_API_KEY is not set, emails will not be sent");
    return new Resend("re_placeholder");
  }
  return new Resend(apiKey as string);
}

// ─── Constants ──────────────────────────────────────────────

const FROM_ADDRESS = "FiveM Coach <hello@quasaruniversity.com>";
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com";

// ─── Base Send Function ─────────────────────────────────────

export async function sendEmail(
  to: string,
  subject: string,
  html: string,
): Promise<{ success: boolean; error?: string }> {
  if (!isRealResendKey(process.env.RESEND_API_KEY)) {
    console.warn(`[email] Skipping send (no RESEND_API_KEY): ${subject} → ${to}`);
    return { success: false, error: "RESEND_API_KEY not configured" };
  }

  try {
    const { error } = await getResendClient().emails.send({
      from: FROM_ADDRESS,
      to,
      subject,
      html,
    });

    if (error) {
      console.error("[email] Resend error:", error);
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email error";
    console.error("[email] Send failed:", message);
    return { success: false, error: message };
  }
}

// ─── Unsubscribe URL ────────────────────────────────────────

export async function getUnsubscribeUrl(userId: string): Promise<string> {
  // Look up user; generate and persist a cryptographic token if missing
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { unsubscribeToken: true },
  });

  let token = user?.unsubscribeToken;
  if (!token) {
    token = randomBytes(32).toString("hex");
    await db.user.update({
      where: { id: userId },
      data: { unsubscribeToken: token },
    });
  }

  return `${SITE_URL}/api/user/unsubscribe?userId=${encodeURIComponent(userId)}&token=${encodeURIComponent(token)}`;
}

