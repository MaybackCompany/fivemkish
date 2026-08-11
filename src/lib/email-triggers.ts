/**
 * Event-based email triggers (ADR 0002, candidate 03c — thin shim).
 *
 * These fire at moments of high behavioral intent rather than on a calendar.
 * Each helper is idempotent: recipient resolution, opt-out, dedup (via the
 * campaign's internal EmailLog key) and send are ALL owned by EmailSender.send.
 * What remains here is the business GATING that decides whether a trigger email
 * is warranted at all (Builder-only upsell, referral-code minting, remaining
 * milestone count) plus the per-trigger `data` each campaign renders from.
 *
 * SHIM RATIONALE: the gating logic is not part of the email seam and does not
 * belong inline in the API route call sites. Keeping these named helpers
 * preserves the call-site API (progress / posts / milestones routes call
 * triggerX(userId)) and the exact dedup keys, while the render/transport now
 * flows through EmailSender. FOLLOW-UP: fold the gating into the routes or a
 * dedicated "trigger policy" module in a later pass.
 */

import { db } from "@/lib/db";
import { EmailSender, resolveRecipient } from "@/lib/email/sender";

// ─── Trigger 1: First lesson complete ───────────────────────

export async function triggerFirstLessonComplete(userId: string): Promise<void> {
  await EmailSender.send("triggers.triggerFirstLessonComplete", { userId }, {
    displayName: await displayNameFor(userId),
  });
}

// ─── Trigger 2: First milestone complete ────────────────────

export async function triggerFirstMilestoneComplete(userId: string): Promise<void> {
  await EmailSender.send("triggers.triggerFirstMilestoneComplete", { userId }, {
    displayName: await displayNameFor(userId),
  });
}

// ─── Trigger 3: 3 milestones → referral unlock ──────────────

export async function triggerReferralUnlocked(userId: string): Promise<void> {
  // Preserve the OLD ordering: the referral code was minted only AFTER the
  // recipient resolved to a valid, non-opted-out target. Gate on that first so
  // an opted-out user does not get a code minted as a side effect.
  const target = await resolveRecipient({ userId });
  if (!target || target.optOut) return;

  // Generate or fetch referral code (business gating — stays here).
  let referral = await db.referral.findFirst({
    where: { referrerUserId: userId, referredUserId: null },
    select: { referralCode: true },
  });
  if (!referral) {
    const code = `qu-${userId.slice(0, 6)}-${Math.random().toString(36).slice(2, 6)}`;
    referral = await db.referral.create({
      data: { referrerUserId: userId, referralCode: code },
      select: { referralCode: true },
    });
  }

  await EmailSender.send("triggers.triggerReferralUnlocked", { userId }, {
    displayName: await displayNameFor(userId),
    referralCode: referral.referralCode,
  });
}

// ─── Trigger 4: Builder user completes framework module → Elite upsell ──

export async function triggerFrameworkModuleComplete(userId: string): Promise<void> {
  // Only Builder subscribers qualify (business gating — stays here).
  const sub = await db.subscription.findFirst({
    where: { userId, status: "active" },
    include: { tier: { select: { slug: true } } },
  });
  if (!sub || sub.tier.slug !== "pro") return;

  await EmailSender.send("triggers.triggerFrameworkModuleComplete", { userId }, {
    displayName: await displayNameFor(userId),
  });
}

// ─── Trigger 4b: Milestone 5 → mid-path momentum ────────────

export async function triggerFifthMilestoneComplete(userId: string): Promise<void> {
  // Look up path + remaining milestone count for the closing line.
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { selectedPath: true },
  });
  if (!user?.selectedPath) return;

  const totalForPath = await db.pathMilestone.count({
    where: { path: user.selectedPath },
  });
  const remaining = Math.max(0, totalForPath - 5);

  await EmailSender.send("triggers.triggerFifthMilestoneComplete", { userId }, {
    displayName: await displayNameFor(userId),
    remaining,
  });
}

// ─── Trigger 5: First community post → engagement coaching ──

export async function triggerFirstCommunityPost(userId: string): Promise<void> {
  await EmailSender.send("triggers.triggerFirstCommunityPost", { userId }, {
    displayName: await displayNameFor(userId),
  });
}

// ─── Helper ─────────────────────────────────────────────────
//
// The old triggers rendered the recipient's displayName (from the user row)
// into the body. EmailSender resolves the SEND target from userId but passes
// displayName through `data`, so we read it here to preserve the rendered copy.

async function displayNameFor(userId: string): Promise<string> {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: { displayName: true },
  });
  return u?.displayName ?? "";
}

