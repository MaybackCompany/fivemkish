import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { getAffiliateSummary } from "@/lib/referral";
import type { ReferralData } from "@/lib/affiliates";

// GET /api/referrals — canonical affiliate payload (ReferralData).
// Consumed by the dashboard ReferralWidget, the account ReferralsSection,
// and the affiliate dashboard. One model, one truth.
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  // The user's PERMANENT referral code = their oldest Referral row, claimed or
  // not. The old logic looked for an UNCLAIMED row and minted a fresh code once
  // the current one attributed a signup — so every affiliate's published link
  // silently rotated after one use (confirmed P0 "link churn", 2026-07-10).
  // Attribution now creates its own rows (see linkReferralOnSignup), so the
  // code row is never consumed and the link an affiliate posts stays theirs
  // forever. Existing affiliates keep the first code they ever shared.
  const codeRow = await db.referral.findFirst({
    where: { referrerUserId: userId },
    orderBy: { createdAt: "asc" },
    select: { referralCode: true },
  });

  let referralCode: string;
  if (codeRow) {
    referralCode = codeRow.referralCode;
  } else {
    referralCode = randomBytes(4).toString("hex").toUpperCase();
    await db.referral.create({
      data: { referrerUserId: userId, referralCode },
    });
  }

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com"
  ).replace(/\/$/, "");
  const referralLink = `${siteUrl}/r/${referralCode}`;

  const [summary, user, payoutRequestRows] = await Promise.all([
    getAffiliateSummary(userId),
    db.user.findUnique({
      where: { id: userId },
      select: { payoutEmail: true },
    }),
    db.affiliatePayoutRequest.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        amountMinor: true,
        currency: true,
        status: true,
        createdAt: true,
        processedAt: true,
      },
    }),
  ]);

  const data: ReferralData = {
    referralCode,
    referralLink,
    payoutEmail: user?.payoutEmail ?? null,
    stats: summary.stats,
    earnings: summary.earnings,
    history: summary.history,
    payoutRequests: payoutRequestRows.map((r) => ({
      id: r.id,
      amountMinor: r.amountMinor,
      currency: r.currency,
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      processedAt: r.processedAt ? r.processedAt.toISOString() : null,
    })),
  };

  return NextResponse.json(data);
}

