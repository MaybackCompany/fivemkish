import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// GET /api/user/activation — return activation tasks + progress for user's path
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { selectedPath: true, createdAt: true },
    });

    if (!user || !user.selectedPath) {
      return NextResponse.json({
        tasks: [],
        completedCount: 0,
        totalTasks: 0,
        activationActive: false,
        daysRemaining: 0,
        allComplete: false,
      });
    }

    const tasks = await db.activationTask.findMany({
      where: { path: user.selectedPath },
      orderBy: { dayNumber: "asc" },
    });

    const taskIds = tasks.map((t) => t.id);

    const progress = await db.userActivationProgress.findMany({
      where: { userId: session.user.id, taskId: { in: taskIds } },
    });

    const completedSet = new Set(progress.map((p) => p.taskId));

    const tasksWithProgress = tasks.map((task) => ({
      id: task.id,
      dayNumber: task.dayNumber,
      title: task.title,
      description: task.description,
      actionUrl: task.actionUrl,
      iconEmoji: task.iconEmoji,
      completed: completedSet.has(task.id),
    }));

    const completedCount = completedSet.size;
    const totalTasks = tasks.length;
    const allComplete = totalTasks > 0 && completedCount >= totalTasks;

    const daysSinceCreation = Math.floor(
      (Date.now() - new Date(user.createdAt).getTime()) / 86400000,
    );
    const daysRemaining = Math.max(0, 7 - daysSinceCreation);
    const activationActive = daysSinceCreation < 7 && !allComplete;

    return NextResponse.json({
      tasks: tasksWithProgress,
      completedCount,
      totalTasks,
      activationActive,
      daysRemaining,
      allComplete,
    });
  } catch (error) {
    console.error("Failed to fetch activation tasks:", error);
    return NextResponse.json(
      { error: "Failed to fetch activation tasks" },
      { status: 500 },
    );
  }
}

