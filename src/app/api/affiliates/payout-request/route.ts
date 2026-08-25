import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import { getAffiliateSummary } from "@/lib/referral";
import { sendEmail } from "@/lib/email";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import {
  PAYOUT_THRESHOLD_MINOR,
  formatEarnings,
  payoutEligibleBucket,
} from "@/lib/affiliates";
import { authRateLimitKey, checkAuthRateLimit } from "@/lib/auth-rate-limit";

const PAYOUT_NOTIFY_EMAIL =
  process.env.AFFILIATE_PAYOUT_NOTIFY_EMAIL ?? "hello@quasaruniversity.com";

// POST /api/affiliates/payout-request — affiliate asks for their pending
// balance to be paid out. Threshold is enforced server-side (USD-denominated).
// Payouts are reviewed and sent manually each month; this alerts the owner.
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const rate = await checkAuthRateLimit(
    "billing_write",
    authRateLimitKey(request, `user:${session.user.id}`),
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: rate.unavailable ? "Request protection is temporarily unavailable." : "Too many requests. Please try again later." },
      { status: rate.unavailable ? 503 : 429, headers: { "Retry-After": String(rate.retryAfter ?? 60) } },
    );
  }
  const userId = session.user.id;

  const [summary, user] = await Promise.all([
    getAffiliateSummary(userId),
    db.user.findUnique({
      where: { id: userId },
      select: { payoutEmail: true, email: true, displayName: true },
    }),
  ]);

  if (!user?.payoutEmail) {
    return NextResponse.json(
      { error: "Add a payout email first." },
      { status: 400 },
    );
  }

  // Any currency bucket clearing the threshold unlocks the request — prices
  // are EUR-locked, so the old USD-only check dead-ended EUR affiliates.
  const bucket = payoutEligibleBucket(summary.earnings);
  if (!bucket) {
    return NextResponse.json(
      {
        error: `You need ${formatMinorUnits(PAYOUT_THRESHOLD_MINOR, "EUR")} (or the equivalent in your earning currency) to request a payout. You have ${formatEarnings(summary.earnings, "pendingMinor")} so far.`,
      },
      { status: 400 },
    );
  }

  // One open request at a time. Block a second while the first is being
  // reviewed (requested) or approved-but-not-yet-paid (approved).
  const openRequest = await db.affiliatePayoutRequest.findFirst({
    where: { userId, status: { in: ["requested", "approved"] } },
    select: { id: true },
  });
  if (openRequest) {
    return NextResponse.json(
      { error: "You already have a payout request in progress." },
      { status: 409 },
    );
  }

  // Row FIRST — it is the source of truth and the idempotency lock (the 409
  // above). The notify email is best-effort AFTER it: an email failure no
  // longer fails the request or invites duplicate owner mails on retry; the
  // request is recorded and visible in the DB/admin either way.
  const payoutRequest = await db.affiliatePayoutRequest.create({
    data: {
      userId,
      amountMinor: bucket.pendingMinor,
      currency: bucket.currency.toUpperCase(),
      payoutEmail: user.payoutEmail,
      status: "requested",
    },
    select: { id: true, status: true },
  });

  const pendingLabel = formatEarnings(summary.earnings, "pendingMinor");
  try {
    await sendEmail(
      PAYOUT_NOTIFY_EMAIL,
      `Affiliate payout request from ${user.displayName || user.email || userId}`,
      `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#101317">
        <h2 style="font-size:18px;margin:0 0 10px">Payout request</h2>
        <p style="font-size:14px;line-height:1.6;color:#5b6470;margin:0 0 6px">
          Affiliate: <strong>${user.email ?? userId}</strong><br/>
          Payout email: <strong>${user.payoutEmail}</strong><br/>
          Pending balance: <strong>${pendingLabel}</strong>
        </p>
        <p style="font-size:13px;color:#9aa1ab;margin:0">Verify the ledger in the database before sending.</p>
      </div>`,
    );
  } catch (err) {
    console.error(
      `[affiliates] payout notify email failed (request ${payoutRequest.id} recorded):`,
      err,
    );
  }

  return NextResponse.json({
    ok: true,
    request: { id: payoutRequest.id, status: payoutRequest.status },
  });
}
