import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";
import {
  canAccessCourseSync,
  getGrantedCourseIds,
  isAdminSession,
} from "@/lib/access-control";
import { loadAccessibleSavedLessons } from "@/lib/saved-lessons";

export const dynamic = "force-dynamic";

// GET /api/user/saved — the member's bookmarked lessons (with course link).
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const saved = await loadAccessibleSavedLessons(session, 50);

  return NextResponse.json({
    saved: saved.map((s) => ({
      lessonId: s.lessonId,
      lessonTitle: s.lessonTitle,
      moduleTitle: s.moduleTitle,
      courseSlug: s.courseSlug,
      courseTitle: s.courseTitle,
      savedAt: s.savedAt.toISOString(),
    })),
  });
}

// POST /api/user/saved — toggle a bookmark. { lessonId } -> { saved: boolean }.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { lessonId?: string } | null;
  const lessonId = body?.lessonId;
  if (!lessonId) return NextResponse.json({ error: "Missing lessonId" }, { status: 400 });

  const existing = await db.savedLesson.findUnique({
    where: { userId_lessonId: { userId: session.user.id, lessonId } },
    select: { id: true },
  });

  if (existing) {
    await db.savedLesson.delete({ where: { id: existing.id } });
    return NextResponse.json({ saved: false });
  }

  // Confirm the lesson is live and resolve its canonical course entitlement
  // before creating. Removing an old bookmark remains allowed above so a user
  // can always clean up stale data after a downgrade.
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      published: true,
      module: {
        select: {
          course: {
            select: {
              id: true,
              permissionLevel: true,
              published: true,
              archivedAt: true,
            },
          },
        },
      },
    },
  });
  if (!lesson) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });

  const course = lesson.module.course;
  if (!lesson.published || !course.published || course.archivedAt) {
    return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
  }

  const [isAdmin, grantedCourseIds] = await Promise.all([
    isAdminSession(session),
    getGrantedCourseIds(session.user.id),
  ]);
  if (!canAccessCourseSync(session, course, isAdmin, grantedCourseIds)) {
    return NextResponse.json(
      { error: "Insufficient permissions" },
      { status: 403 },
    );
  }

  await db.savedLesson.create({ data: { userId: session.user.id, lessonId } });
  return NextResponse.json({ saved: true });
}
