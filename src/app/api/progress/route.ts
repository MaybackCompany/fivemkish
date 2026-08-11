import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { canAccessCourse } from "@/lib/access-control";
import { isClassroomAdmin } from "@/lib/classroom-forge/admin";
import {
  triggerFirstLessonComplete,
  triggerFrameworkModuleComplete,
} from "@/lib/email-triggers";

// POST /api/progress — mark a lesson as completed or uncompleted
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { lessonId, completed } = body;

  if (!lessonId || completed === undefined) {
    return NextResponse.json({ error: "lessonId and completed are required" }, { status: 400 });
  }

  // Verify lesson exists and user has permission
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    include: {
      module: {
        include: {
          course: {
            include: {
              modules: {
                include: {
                  lessons: { select: { id: true, published: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
  }

  const canAuthor = await isClassroomAdmin(session);
  if (!lesson.published && !canAuthor) {
    return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
  }

  // Same entitlement gate as viewing the course (admin / tier level / lifetime /
  // per-course grant). Prevents marking progress on content you cannot access.
  if (!canAuthor && !(await canAccessCourse(session, lesson.module.course))) {
    return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
  }

  // Check if this lesson was already completed (to avoid double XP)
  const existing = await db.lessonProgress.findUnique({
    where: {
      userId_lessonId: {
        userId: session.user.id,
        lessonId,
      },
    },
  });
  const wasAlreadyCompleted = existing?.completed ?? false;

  const progress = await db.lessonProgress.upsert({
    where: {
      userId_lessonId: {
        userId: session.user.id,
        lessonId,
      },
    },
    update: {
      completed,
      completedAt: completed ? new Date() : null,
    },
    create: {
      userId: session.user.id,
      lessonId,
      completed,
      completedAt: completed ? new Date() : null,
    },
  });

  // Run completion side effects only when newly completed (not re-toggled).
  let courseCompleted = false;
  if (completed && !wasAlreadyCompleted) {
    // Smart trigger: first lesson ever completed
    const totalCompleted = await db.lessonProgress.count({
      where: { userId: session.user.id, completed: true },
    });
    if (totalCompleted === 1) {
      void triggerFirstLessonComplete(session.user.id).catch((err) =>
        console.error("[email-trigger] first-lesson failed:", err),
      );
    }

    // Smart trigger: framework module completed → Elite upsell for Builder users
    const moduleTitle = lesson.module.title.toLowerCase();
    if (
      moduleTitle.includes("framework") ||
      moduleTitle.includes("esx") ||
      moduleTitle.includes("qbcore") ||
      moduleTitle.includes("qbox")
    ) {
      const moduleLessonIds = lesson.module.course.modules
        .find((m) => m.id === lesson.module.id)
        ?.lessons.filter((candidate) => candidate.published).map((candidate) => candidate.id) ?? [];
      if (moduleLessonIds.length > 0) {
        const moduleCompleted = await db.lessonProgress.count({
          where: {
            userId: session.user.id,
            lessonId: { in: moduleLessonIds },
            completed: true,
          },
        });
        if (moduleCompleted >= moduleLessonIds.length) {
          void triggerFrameworkModuleComplete(session.user.id).catch((err) =>
            console.error("[email-trigger] framework-module failed:", err),
          );
        }
      }
    }

    // Check if entire course is now completed
    const allLessonIds = lesson.module.course.modules.flatMap((module) =>
      module.lessons.filter((candidate) => candidate.published).map((candidate) => candidate.id)
    );

    const completedCount = await db.lessonProgress.count({
      where: {
        userId: session.user.id,
        lessonId: { in: allLessonIds },
        completed: true,
      },
    });

    if (completedCount >= allLessonIds.length) {
      courseCompleted = true;

      // Send course completion notification
      await db.notification.create({
        data: {
          userId: session.user.id,
          type: "system",
          title: `Course Completed!`,
          body: `Congratulations! You finished "${lesson.module.course.title}".`,
          actionUrl: `/classroom/${lesson.module.course.slug}`,
        },
      });
    }
  }

  return NextResponse.json({ ...progress, courseCompleted });
}

