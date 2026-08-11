import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// GET /api/me/lifetime-cta
//
// Surfaces a dashboard nudge to convert yearly subscribers to lifetime at the
// 90-day mark with 3+ milestones completed. Lifetime is the deepest commitment,
// so we only show it to members who've already proven the platform works for
// them. Tier must have a lifetime SKU configured.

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
      interval: "yearly",
    },
    include: { tier: true },
    orderBy: { createdAt: "desc" },
  });

  if (!sub || !sub.tier.stripeLifetimePriceId || !sub.tier.lifetimePrice) {
    return NextResponse.json({ show: false });
  }

  const daysOnYearly = Math.floor(
    (Date.now() - sub.createdAt.getTime()) / (24 * 60 * 60 * 1000),
  );

  if (daysOnYearly < 90) {
    return NextResponse.json({ show: false });
  }

  const milestonesDone = await db.userMilestoneProgress.count({
    where: { userId, completed: true },
  });

  if (milestonesDone < 3) {
    return NextResponse.json({ show: false });
  }

  return NextResponse.json({
    show: true,
    tierName: sub.tier.name,
    tierSlug: sub.tier.slug,
    lifetimePrice: sub.tier.lifetimePrice,
    yearlyPrice: sub.tier.yearlyPrice,
    daysOnYearly,
    milestonesDone,
  });
}

