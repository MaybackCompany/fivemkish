import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";

// GET /api/me/tier-upgrade-cta
//
// Surfaces a dashboard nudge to upgrade an engaged Builder member to Elite.
// Engagement gate: 60+ days on the plan, 3+ milestones completed. Builder users
// who hit this threshold are hitting the ceiling of Builder support — the
// mentor-call + VPS layer pays for itself.

const INTERVAL_LABEL: Record<string, string> = {
  monthly: "mo",
  quarterly: "qtr",
  yearly: "yr",
};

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
    },
    include: { tier: true },
    orderBy: { createdAt: "desc" },
  });

  if (!sub || sub.tier.slug !== "pro") {
    return NextResponse.json({ show: false });
  }

  const elite = await db.subscriptionTier.findUnique({
    where: { slug: "elite" },
  });

  if (!elite || !elite.isActive) {
    return NextResponse.json({ show: false });
  }

  const interval = sub.interval;
  const elitePriceId =
    interval === "yearly"
      ? elite.stripeYearlyPriceId
      : interval === "quarterly"
        ? elite.stripeQuarterlyPriceId
        : elite.stripePriceId;

  if (!elitePriceId) {
    return NextResponse.json({ show: false });
  }

  const daysOnPlan = Math.floor(
    (Date.now() - sub.createdAt.getTime()) / (24 * 60 * 60 * 1000),
  );

  if (daysOnPlan < 60) {
    return NextResponse.json({ show: false });
  }

  const milestonesDone = await db.userMilestoneProgress.count({
    where: { userId, completed: true },
  });

  if (milestonesDone < 3) {
    return NextResponse.json({ show: false });
  }

  const elitePrice =
    interval === "yearly"
      ? elite.yearlyPrice
      : interval === "quarterly"
        ? elite.quarterlyPrice
        : elite.price;

  const proPrice =
    interval === "yearly"
      ? sub.tier.yearlyPrice
      : interval === "quarterly"
        ? sub.tier.quarterlyPrice
        : sub.tier.price;

  const delta = Math.max(0, (elitePrice ?? 0) - (proPrice ?? 0));

  return NextResponse.json({
    show: true,
    targetTierSlug: "elite",
    targetTierName:
      publicOfferNameForLegacyTier(elite.slug) ??
      publicOfferLabelForLegacyPlanLabel(elite.name),
    currentTierName:
      publicOfferNameForLegacyTier(sub.tier.slug) ??
      publicOfferLabelForLegacyPlanLabel(sub.tier.name),
    interval,
    intervalLabel: INTERVAL_LABEL[interval] ?? interval,
    elitePrice,
    proPrice,
    delta,
    daysOnPlan,
    milestonesDone,
  });
}
