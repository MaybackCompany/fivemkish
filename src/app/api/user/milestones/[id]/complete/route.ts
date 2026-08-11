import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  triggerFirstMilestoneComplete,
  triggerReferralUnlocked,
  triggerFifthMilestoneComplete,
} from "@/lib/email-triggers";

// POST /api/user/milestones/[id]/complete — mark a milestone as complete
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: milestoneId } = await params;

    const milestone = await db.pathMilestone.findUnique({
      where: { id: milestoneId },
    });

    if (!milestone) {
      return NextResponse.json(
        { error: "Milestone not found" },
        { status: 404 },
      );
    }

    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { selectedPath: true },
    });

    if (milestone.path !== user?.selectedPath) {
      return NextResponse.json(
        { error: "This milestone is not part of your selected path" },
        { status: 403 },
      );
    }

    const progress = await db.userMilestoneProgress.upsert({
      where: {
        userId_milestoneId: {
          userId: session.user.id,
          milestoneId,
        },
      },
      update: {
        completed: true,
        completedAt: new Date(),
      },
      create: {
        userId: session.user.id,
        milestoneId,
        completed: true,
        completedAt: new Date(),
      },
    });

    // Smart triggers: first milestone, referral unlock at 3
    const totalCompleted = await db.userMilestoneProgress.count({
      where: { userId: session.user.id, completed: true },
    });
    if (totalCompleted === 1) {
      void triggerFirstMilestoneComplete(session.user.id).catch((err) =>
        console.error("[email-trigger] first-milestone failed:", err),
      );
    } else if (totalCompleted === 3) {
      void triggerReferralUnlocked(session.user.id).catch((err) =>
        console.error("[email-trigger] referral-unlock failed:", err),
      );
    } else if (totalCompleted === 5) {
      void triggerFifthMilestoneComplete(session.user.id).catch((err) =>
        console.error("[email-trigger] fifth-milestone failed:", err),
      );
    }

    return NextResponse.json(progress);
  } catch (error) {
    console.error("Failed to complete milestone:", error);
    return NextResponse.json(
      { error: "Failed to complete milestone" },
      { status: 500 },
    );
  }
}

