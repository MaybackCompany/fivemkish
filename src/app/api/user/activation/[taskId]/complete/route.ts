import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";

// POST /api/user/activation/[taskId]/complete — mark an activation task as complete
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ taskId: string }> },
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { taskId } = await params;

    const task = await db.activationTask.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      return NextResponse.json(
        { error: "Activation task not found" },
        { status: 404 },
      );
    }

    // Verify task belongs to user's selected path
    const currentUser = await db.user.findUnique({
      where: { id: session.user.id },
      select: { selectedPath: true },
    });

    if (task.path !== currentUser?.selectedPath) {
      return NextResponse.json(
        { error: "This task is not part of your selected path" },
        { status: 403 },
      );
    }

    const progress = await db.userActivationProgress.upsert({
      where: {
        userId_taskId: {
          userId: session.user.id,
          taskId,
        },
      },
      update: {
        completedAt: new Date(),
      },
      create: {
        userId: session.user.id,
        taskId,
        completedAt: new Date(),
      },
    });

    return NextResponse.json(progress);
  } catch (error) {
    console.error("Failed to complete activation task:", error);
    return NextResponse.json(
      { error: "Failed to complete activation task" },
      { status: 500 },
    );
  }
}

