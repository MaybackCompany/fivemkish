/**
 * Referral attribution and conversion.
 *
 * Flow:
 *   1. Visitor accepts analytics on /anything?ref=CODE → qu_ref is stored
 *   2. Visitor signs up → linkReferralOnSignup(userId) reads cookie, creates
 *      the Referral link so the referrer knows who joined
 *   3. Referred user starts a paid subscription → markReferralConverted(userId)
 *      flips status="converted" and records convertedAt
 *   4. Dashboard renders commission totals from converted referrals
 *
 * Idempotent: each step no-ops if already applied.
 */

import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { db } from "@/lib/db";
import {
  maskEmail,
  type CommissionEntry,
  type CommissionStatus,
  type CurrencyTotal,
  type ReferralStats,
} from "@/lib/affiliates";
import { ANALYTICS_CONSENT_COOKIE } from "@/lib/consent";

export const REFERRAL_COOKIE = "qu_ref";
export const REFERRAL_COOKIE_MAX_AGE_DAYS = 30;

// ─── Signup attribution ─────────────────────────────────────

export async function linkReferralOnSignup(userId: string): Promise<void> {
  try {
    const jar = await cookies();
    if (jar.get(ANALYTICS_CONSENT_COOKIE)?.value !== "accepted") return;
    const code = jar.get(REFERRAL_COOKIE)?.value;
    if (!code) return;

    const referral = await db.referral.findUnique({
      where: { referralCode: code },
      select: { id: true, referrerUserId: true, referredUserId: true, commissionRate: true },
    });

    // Guard: no code match or self-referral
    if (!referral) return;
    if (referral.referrerUserId === userId) return;

    // Guard: each user can only be attributed once
    const existingAttribution = await db.referral.findFirst({
      where: { referredUserId: userId },
      select: { id: true },
    });
    if (existingAttribution) return;

    // Attribution gets its OWN row instead of consuming the code row. The old
    // `update` claimed the code row, so a shared link stopped attributing after
    // its first signup (confirmed P0 "one-signup-per-code", 2026-07-10). The
    // row's referralCode is unique per row, so attribution rows carry a fresh
    // internal code; the public code row stays unclaimed forever. Legacy
    // already-claimed code rows (old links still in the wild) resolve the same
    // way, so pre-fix links keep attributing too.
    await db.referral.create({
      data: {
        referrerUserId: referral.referrerUserId,
        referralCode: `att_${randomBytes(8).toString("hex")}`,
        referredUserId: userId,
        commissionRate: referral.commissionRate,
      },
    });

    // Clear the cookie — the attribution is now durable in the DB
    jar.delete(REFERRAL_COOKIE);
  } catch (err) {
    console.error("[referral] linkReferralOnSignup failed:", err);
  }
}

// ─── Conversion marking ─────────────────────────────────────

export async function markReferralConverted(userId: string): Promise<void> {
  try {
    const referral = await db.referral.findFirst({
      where: { referredUserId: userId, status: "pending" },
      select: { id: true },
    });
    if (!referral) return;

    await db.referral.update({
      where: { id: referral.id },
      data: { status: "converted", convertedAt: new Date() },
    });
  } catch (err) {
    console.error("[referral] markReferralConverted failed:", err);
  }
}

// ─── Affiliate summary (ledger-backed) ──────────────────────

const HISTORY_LIMIT = 100;

export interface AffiliateSummary {
  stats: ReferralStats;
  earnings: CurrencyTotal[];
  history: CommissionEntry[];
}

/**
 * Build the referrer-facing summary from the Commission ledger (20% of every
 * payment a referred member makes — see src/lib/commissions.ts for accrual).
 * Earnings are summed per currency; history masks referred identities.
 */
export async function getAffiliateSummary(
  userId: string,
  options: { includeHistory?: boolean } = {},
): Promise<AffiliateSummary> {
  const includeHistory = options.includeHistory ?? true;
  const [referrals, grouped, rows] = await Promise.all([
    db.referral.findMany({
      where: { referrerUserId: userId, referredUserId: { not: null } },
      select: { status: true },
    }),
    db.commission.groupBy({
      by: ["currency", "status"],
      where: { referral: { referrerUserId: userId } },
      _sum: { amountMinor: true },
    }),
    includeHistory
      ? db.commission.findMany({
          where: { referral: { referrerUserId: userId } },
          orderBy: { createdAt: "desc" },
          take: HISTORY_LIMIT,
          select: {
            id: true,
            amountMinor: true,
            currency: true,
            status: true,
            createdAt: true,
            referral: {
              select: {
                referredEmail: true,
                referred: { select: { email: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const converted = referrals.filter(
    (r) => r.status === "converted" || r.status === "active",
  ).length;

  const stats: ReferralStats = {
    totalReferred: referrals.length,
    converted,
    pending: referrals.length - converted,
  };

  const byCurrency = new Map<string, CurrencyTotal>();
  for (const g of grouped) {
    const currency = g.currency.toUpperCase();
    const entry =
      byCurrency.get(currency) ??
      ({ currency, pendingMinor: 0, paidMinor: 0 } satisfies CurrencyTotal);
    const sum = g._sum.amountMinor ?? 0;
    const next: CurrencyTotal =
      g.status === "pending"
        ? { ...entry, pendingMinor: entry.pendingMinor + sum }
        : g.status === "paid"
          ? { ...entry, paidMinor: entry.paidMinor + sum }
          : entry; // refunded amounts never count toward earnings
    byCurrency.set(currency, next);
  }

  const history: CommissionEntry[] = rows.map((row) => ({
    id: row.id,
    referredMasked: maskEmail(
      row.referral.referred?.email ?? row.referral.referredEmail,
    ),
    amountMinor: row.amountMinor,
    currency: row.currency,
    status: row.status as CommissionStatus,
    createdAt: row.createdAt.toISOString(),
  }));

  return {
    stats,
    earnings: Array.from(byCurrency.values()),
    history,
  };
}
