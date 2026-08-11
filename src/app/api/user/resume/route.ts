import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { isAdminSession, canAccessCourseSync, getGrantedCourseIds } from "@/lib/access-control";

// GET /api/user/resume — the learner's most recently viewed lesson, for the
// classroom "Continue learning" card. Null when there's nothing to resume.
export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ resume: null });

  const lp = await db.lessonProgress.findFirst({
    // Only video-course lessons resume into the classroom player (written
    // courses live in the Library, which the v2 player doesn't render).
    where: {
      userId: session.user.id,
      lastViewedAt: { not: null },
      lesson: { published: true, module: { course: { kind: "video" } } },
    },
    orderBy: { lastViewedAt: "desc" },
    select: {
      lesson: {
        select: {
          slug: true,
          title: true,
          module: {
            select: {
              course: { select: { id: true, slug: true, title: true, published: true, coverImage: true, permissionLevel: true } },
            },
          },
        },
      },
    },
  });

  const course = lp?.lesson.module?.course;
  if (!lp || !course || !course.published) return NextResponse.json({ resume: null });

  // Don't surface a resume card for a course the user can no longer open
  // (e.g. after a downgrade) — the card would deep-link a now-gated course.
  const isAdmin = await isAdminSession(session);
  const grantedCourseIds = await getGrantedCourseIds(session.user.id);
  if (!canAccessCourseSync(session, course, isAdmin, grantedCourseIds)) {
    return NextResponse.json({ resume: null });
  }

  return NextResponse.json({
    resume: {
      courseSlug: course.slug,
      courseTitle: course.title,
      coverImage: course.coverImage,
      lessonSlug: lp.lesson.slug,
      lessonTitle: lp.lesson.title,
    },
  });
}

