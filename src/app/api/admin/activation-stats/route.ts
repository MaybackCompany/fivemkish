import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// GET /api/admin/activation-stats — activation health for users in first 7 days
export async function GET() {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Users created in last 7 days with a selected path
    const recentUsers = await db.user.findMany({
      where: {
        createdAt: { gte: sevenDaysAgo },
        selectedPath: { not: null },
      },
      select: {
        id: true,
        selectedPath: true,
        createdAt: true,
        activationProgress: {
          select: {
            taskId: true,
            completedAt: true,
          },
        },
      },
    });

    const totalUsers = recentUsers.length;

    // Get total tasks per path
    const allTasks = await db.activationTask.findMany({
      select: { id: true, path: true, dayNumber: true },
    });

    const tasksByPath: Record<string, number> = {};
    for (const task of allTasks) {
      tasksByPath[task.path] = (tasksByPath[task.path] ?? 0) + 1;
    }

    // Calculate stats
    let totalTasksCompleted = 0;
    let totalPossibleTasks = 0;
    let fullyCompleted = 0;

    // Drop-off by day (how many users completed each day's task)
    const dayCompletion: Record<number, number> = {};
    for (let d = 1; d <= 7; d++) dayCompletion[d] = 0;

    // Map task IDs to day numbers
    const taskDayMap: Record<string, number> = {};
    for (const task of allTasks) {
      taskDayMap[task.id] = task.dayNumber;
    }

    for (const user of recentUsers) {
      const pathTaskCount = tasksByPath[user.selectedPath!] ?? 7;
      totalPossibleTasks += pathTaskCount;
      totalTasksCompleted += user.activationProgress.length;

      if (user.activationProgress.length >= pathTaskCount) {
        fullyCompleted++;
      }

      for (const progress of user.activationProgress) {
        const day = taskDayMap[progress.taskId];
        if (day && day >= 1 && day <= 7) {
          dayCompletion[day]++;
        }
      }
    }

    const avgTasksCompleted =
      totalUsers > 0 ? totalTasksCompleted / totalUsers : 0;
    const completionRate =
      totalPossibleTasks > 0 ? totalTasksCompleted / totalPossibleTasks : 0;

    // Format drop-off as array
    const dropOff = Object.entries(dayCompletion).map(([day, count]) => ({
      day: Number(day),
      completed: count,
      rate: totalUsers > 0 ? count / totalUsers : 0,
    }));

    return NextResponse.json({
      totalUsers,
      avgTasksCompleted: Math.round(avgTasksCompleted * 10) / 10,
      completionRate: Math.round(completionRate * 1000) / 10,
      fullyCompleted,
      dropOff,
    });
  } catch (error) {
    console.error("Failed to fetch activation stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch activation stats" },
      { status: 500 },
    );
  }
}

