import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// GET /api/user/milestones — return milestones for user's selected path
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { selectedPath: true },
    });

    if (!user || !user.selectedPath) {
      return NextResponse.json({
        selectedPath: null,
        milestones: [],
        currentStep: 1,
      });
    }

    const milestones = await db.pathMilestone.findMany({
      where: { path: user.selectedPath },
      orderBy: { position: "asc" },
    });

    const progress = await db.userMilestoneProgress.findMany({
      where: { userId: session.user.id },
    });

    const progressMap = new Map(
      progress.map((p) => [p.milestoneId, p]),
    );

    let currentStep = milestones.length + 1;

    const milestonesWithProgress = milestones.map((milestone) => {
      const userProgress = progressMap.get(milestone.id);
      const completed = userProgress?.completed ?? false;

      if (!completed && milestone.position < currentStep) {
        currentStep = milestone.position;
      }

      return {
        ...milestone,
        completed,
        completedAt: userProgress?.completedAt ?? null,
      };
    });

    return NextResponse.json({
      selectedPath: user.selectedPath,
      milestones: milestonesWithProgress,
      currentStep,
    });
  } catch (error) {
    console.error("Failed to fetch milestones:", error);
    return NextResponse.json(
      { error: "Failed to fetch milestones" },
      { status: 500 },
    );
  }
}

