import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { publicOfferLabelForLegacyPlanLabel } from "@/lib/offer-pages";

// GET /api/me/billing-alert
// Returns { pastDue: true, tierName } when the signed-in user has a past_due
// subscription that needs card-update attention. Null-safe: returns pastDue=false
// for logged-out users, free tier, or active subs.
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ pastDue: false });
  }

  const sub = await db.subscription.findFirst({
    where: { userId: session.user.id, status: "past_due" },
    orderBy: { updatedAt: "desc" },
    include: { tier: { select: { name: true } } },
  });

  if (!sub) {
    return NextResponse.json({ pastDue: false });
  }

  return NextResponse.json({
    pastDue: true,
    tierName: publicOfferLabelForLegacyPlanLabel(sub.tier.name),
  });
}
