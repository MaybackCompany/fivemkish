import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { isAdminSession, canAccessCourseSync, getGrantedCourseIds } from "@/lib/access-control";
import { isClassroomAdmin } from "@/lib/classroom-forge/admin";
import { hasReadyQuizJson } from "@/lib/classroom-forge/quiz";

// GET /api/courses/[slug] — get a single course with full content
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const session = await getSession();
  const { slug } = await params;

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const course = await db.course.findUnique({
    where: { slug },
    include: {
      modules: {
        orderBy: { position: "asc" },
        include: {
          lessons: {
            orderBy: { position: "asc" },
          },
        },
      },
    },
  });

  // Admin is the live Discord Director check (DB role alone is not trusted).
  const isAdmin = await isAdminSession(session);
  const canAuthor = await isClassroomAdmin(session);
  const studentView = req.nextUrl.searchParams.get("view") === "student";

  // The canonical student payload never exposes an unpublished course, even
  // when an author requests it. Draft previews use the dedicated admin route.
  if (!course || (!course.published && (!canAuthor || studentView))) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }

  // Entitlement: tier level, lifetime (folded into level), per-course AccessGrant,
  // or admin. Free (level<=1) courses are open to any logged-in user.
  const grantedCourseIds = await getGrantedCourseIds(session.user.id);
  if (!canAccessCourseSync(session, course, isAdmin || canAuthor, grantedCourseIds)) {
    return NextResponse.json(
      { error: "Insufficient permissions", requiredLevel: course.permissionLevel },
      { status: 403 }
    );
  }

  // Get user's progress for this course
  const visibleModules = course.modules.map((mod) => ({
    ...mod,
    lessons: canAuthor && !studentView ? mod.lessons : mod.lessons.filter((lesson) => lesson.published),
  }));
  const allLessonIds = visibleModules.flatMap((m) => m.lessons.map((l) => l.id));

  const progress = await db.lessonProgress.findMany({
    where: {
      userId: session.user.id,
      lessonId: { in: allLessonIds },
    },
  });
  const progressMap = new Map(progress.map((p) => [p.lessonId, p]));

  // Attach progress to each lesson
  const courseWithProgress = {
    ...course,
    modules: visibleModules.map((mod) => ({
      ...mod,
      lessons: mod.lessons.map((lesson) => {
        // Never ship quiz answers to the client: strip quizJson, expose only a
        // boolean. The QuizTab fetches questions (no `correct`) from its own
        // server-graded endpoint.
        const { quizJson, ...rest } = lesson;
        return {
          ...rest,
          completed: progressMap.get(lesson.id)?.completed ?? false,
          completedAt: progressMap.get(lesson.id)?.completedAt ?? null,
          hasQuiz: hasReadyQuizJson(quizJson),
        };
      }),
    })),
  };

  return NextResponse.json(courseWithProgress);
}

