import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { publicOfferNameForLegacyTier } from "@/lib/offer-pages";

// GET /api/me/conversion-cta
//
// Surfaces a dashboard nudge to switch monthly/quarterly billing to yearly.
// Only fires for members with proven momentum (2+ milestones completed) after
// at least 30 days on the platform. Users without engagement don't get nagged.

export async function GET() {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json({ show: false });
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { emailOptOut: true },
  });

  if (user?.emailOptOut) {
    return NextResponse.json({ show: false });
  }

  const sub = await db.subscription.findFirst({
    where: {
      userId,
      status: { in: ["active", "trialing"] },
      interval: { in: ["monthly", "quarterly"] },
    },
    include: { tier: true },
    orderBy: { createdAt: "desc" },
  });

  if (!sub || !sub.tier.stripeYearlyPriceId) {
    return NextResponse.json({ show: false });
  }

  const daysOnPlan = Math.floor(
    (Date.now() - sub.createdAt.getTime()) / (24 * 60 * 60 * 1000),
  );

  if (daysOnPlan < 30) {
    return NextResponse.json({ show: false });
  }

  const milestonesDone = await db.userMilestoneProgress.count({
    where: { userId, completed: true },
  });

  if (milestonesDone < 2) {
    return NextResponse.json({ show: false });
  }

  // Savings math: (monthly price * 12) - yearly price
  const monthlyEquivalent = sub.tier.price * 12;
  const savingsYearly = Math.max(0, monthlyEquivalent - (sub.tier.yearlyPrice ?? 0));

  return NextResponse.json({
    show: true,
    tierName: publicOfferNameForLegacyTier(sub.tier.slug) ?? sub.tier.name,
    tierSlug: sub.tier.slug,
    monthlyPrice: sub.tier.price,
    yearlyPrice: sub.tier.yearlyPrice,
    savingsYearly,
    daysOnPlan,
    milestonesDone,
  });
}
