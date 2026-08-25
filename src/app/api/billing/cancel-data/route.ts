import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";

function publicTierName(tier: { name: string; slug: string }): string {
  return (
    publicOfferNameForLegacyTier(tier.slug) ??
    publicOfferLabelForLegacyPlanLabel(tier.name)
  );
}

// GET /api/billing/cancel-data — all data the cancel page needs in one fetch
export async function GET() {
  try {
    const session = await getSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Fetch subscription with tier
    const subscription = await db.subscription.findFirst({
      where: {
        userId: session.user.id,
        status: { in: ["active", "trialing", "past_due"] },
      },
      include: {
        tier: {
          select: {
            id: true,
            name: true,
            slug: true,
            price: true,
            yearlyPrice: true,
            permissionLevel: true,
            featuresJson: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!subscription) {
      return NextResponse.json(
        { error: "No active subscription found" },
        { status: 404 },
      );
    }

    // Fetch all active tiers for downgrade options
    const allTiers = await db.subscriptionTier.findMany({
      where: { isActive: true },
      orderBy: { position: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        yearlyPrice: true,
        permissionLevel: true,
        featuresJson: true,
      },
    });

    // Fetch user progress stats
    const [milestoneProgress, activationProgress, user] = await Promise.all([
      db.userMilestoneProgress.count({
        where: { userId: session.user.id, completed: true },
      }),
      db.userActivationProgress.count({
        where: { userId: session.user.id },
      }),
      db.user.findUnique({
        where: { id: session.user.id },
        select: { selectedPath: true },
      }),
    ]);

    const tiersFormatted = allTiers.map((t) => ({
      ...t,
      name: publicTierName(t),
      features: JSON.parse(t.featuresJson) as string[],
    }));

    return NextResponse.json({
      subscription: {
        id: subscription.id,
        status: subscription.status,
        interval: subscription.interval,
        currentPeriodEnd: subscription.currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        hasPaused: subscription.hasPaused,
        tier: {
          ...subscription.tier,
          name: publicTierName(subscription.tier),
          features: JSON.parse(subscription.tier.featuresJson) as string[],
        },
      },
      allTiers: tiersFormatted,
      progress: {
        milestonesCompleted: milestoneProgress,
        activationTasksDone: activationProgress,
      },
      selectedPath: user?.selectedPath ?? null,
    });
  } catch (error) {
    console.error("GET /api/billing/cancel-data error:", error);
    return NextResponse.json(
      { error: "Failed to fetch cancel data" },
      { status: 500 },
    );
  }
}
