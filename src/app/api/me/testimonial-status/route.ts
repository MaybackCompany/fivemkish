import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// GET /api/me/testimonial-status
// Returns whether the user is eligible to submit a testimonial and whether
// they've already submitted one. Eligibility: active subscription 14+ days
// old AND at least 1 completed milestone. The dashboard widget uses this
// to decide whether to surface the "Share your win" CTA.
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ eligible: false, submitted: false });
  }

  const submitted = await db.testimonial.findFirst({
    where: { userId: session.user.id },
    select: { id: true },
  });

  if (submitted) {
    return NextResponse.json({ eligible: true, submitted: true });
  }

  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const sub = await db.subscription.findFirst({
    where: {
      userId: session.user.id,
      status: "active",
      createdAt: { lte: fourteenDaysAgo },
    },
    select: { id: true },
  });

  if (!sub) {
    return NextResponse.json({ eligible: false, submitted: false });
  }

  const milestonesDone = await db.userMilestoneProgress.count({
    where: { userId: session.user.id, completed: true },
  });

  return NextResponse.json({
    eligible: milestonesDone >= 1,
    submitted: false,
  });
}

