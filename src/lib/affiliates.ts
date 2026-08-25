/**
 * Affiliate program — shared constants, types, and pure helpers.
 *
 * Client-safe: no server-only imports. The canonical ReferralData shape is
 * defined here and shared by the dashboard ReferralWidget, the account
 * ReferralsSection, and the affiliate dashboard. Never fork a second model.
 *
 * Commission model (locked): 20% RECURRING — the affiliate earns 20% of every
 * payment a referred member makes, for as long as they stay. Accrual happens
 * in the Stripe/Whop webhooks (see src/lib/commissions.ts).
 */

import { formatMinorUnits } from "@/lib/pricing-matrix";

export const AFFILIATE_COMMISSION_RATE = 0.2;

// Payout eligibility is evaluated per earning-currency bucket. For the
// two-decimal currencies used by current checkout prices, 5000 minor units is
// 50 in that currency. Always format the value with its bucket currency.
export const PAYOUT_THRESHOLD_MINOR = 5000;

export type CommissionStatus = "pending" | "paid" | "refunded";

export interface CommissionEntry {
  id: string;
  referredMasked: string;
  amountMinor: number;
  currency: string;
  status: CommissionStatus;
  createdAt: string;
}

export interface CurrencyTotal {
  currency: string;
  pendingMinor: number;
  paidMinor: number;
}

export interface ReferralStats {
  totalReferred: number;
  converted: number;
  pending: number;
}

export type PayoutRequestStatus =
  | "requested"
  | "approved"
  | "paid"
  | "rejected";

export interface PayoutRequestView {
  id: string;
  amountMinor: number;
  currency: string;
  status: string;
  createdAt: string;
  processedAt: string | null;
}

export interface ReferralData {
  referralCode: string;
  referralLink: string;
  payoutEmail: string | null;
  stats: ReferralStats;
  earnings: CurrencyTotal[];
  history: CommissionEntry[];
  payoutRequests: PayoutRequestView[];
}

export interface ShareTemplate {
  label: string;
  text: string;
}

// Share copy follows the recurring model: no "first payment" / "first month"
// framing, no discount promises we do not enforce, no em dashes, no emoji.
export function buildShareTemplates(link: string): ShareTemplate[] {
  return [
    {
      label: "Discord",
      text: `FiveMCoach gives server owners and developers a clearer path when generic advice stops fitting the project. Take a look: ${link}`,
    },
    {
      label: "X / Twitter",
      text: `Building in FiveM is easier when you can find the next step that fits your project. FiveMCoach brings practical learning, project context, and support into one place: ${link}`,
    },
    {
      label: "DM",
      text: `Thought this might help with your FiveM project. FiveMCoach helps builders find relevant resources and support when they are unsure what to do next: ${link}`,
    },
  ];
}

// Mask a referred member's identity for display to the affiliate.
// "jordan@example.com" -> "j***@example.com". Never render the full email.
export function maskEmail(email: string | null | undefined): string {
  if (!email) return "Member";
  const atIndex = email.indexOf("@");
  if (atIndex < 1) return "Member";
  return `${email.slice(0, 1)}***@${email.slice(atIndex + 1)}`;
}

// Sum one bucket ("pendingMinor" | "paidMinor") across currencies and format
// each via formatMinorUnits. Multi-currency totals join with " + ". An explicit
// zero bucket supplies its currency; an empty collection keeps the USD default.
export function formatEarnings(
  totals: readonly CurrencyTotal[],
  bucket: "pendingMinor" | "paidMinor",
): string {
  const parts = totals
    .filter((t) => t[bucket] > 0)
    .map((t) => formatMinorUnits(t[bucket], t.currency));
  return parts.length > 0
    ? parts.join(" + ")
    : formatMinorUnits(0, totals[0]?.currency ?? "USD");
}

// Total earned (pending + paid) across currencies, formatted.
export function formatTotalEarned(totals: readonly CurrencyTotal[]): string {
  const parts = totals
    .filter((t) => t.pendingMinor + t.paidMinor > 0)
    .map((t) => formatMinorUnits(t.pendingMinor + t.paidMinor, t.currency));
  return parts.length > 0 ? parts.join(" + ") : formatMinorUnits(0, "USD");
}

// USD pending balance in minor units. The payout threshold is USD-denominated;
// non-USD balances are paid out in the monthly review but do not unlock the
// request button on their own.
export function pendingUsdMinor(totals: readonly CurrencyTotal[]): number {
  const usd = totals.find((t) => t.currency.toUpperCase() === "USD");
  return usd?.pendingMinor ?? 0;
}

// First currency bucket whose pending balance clears the payout threshold.
// Prices are EUR-locked, so most commissions accrue in EUR — the old USD-only
// check meant an all-EUR affiliate could NEVER request a payout (confirmed P1,
// 2026-07-10). Threshold = 5000 minor units in the bucket's own currency
// (50 EUR / 50 USD / 50 GBP; every charge currency in the matrix is 2-decimal,
// including AED).
export function payoutEligibleBucket(
  totals: readonly CurrencyTotal[],
): CurrencyTotal | null {
  return totals.find((t) => t.pendingMinor >= PAYOUT_THRESHOLD_MINOR) ?? null;
}
