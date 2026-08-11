import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import {
  canAccessCourseSync,
  getGrantedCourseIds,
  isAdminSession,
} from "@/lib/access-control";
import { isClassroomAdmin } from "@/lib/classroom-forge/admin";

/** Public YouTube thumbnail frame for a watch/share URL, or null for non-YT. */
function youtubeThumbnail(videoUrl: string | null): string | null {
  const yt = videoUrl?.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
  return yt ? `https://img.youtube.com/vi/${yt[1]}/hqdefault.jpg` : null;
}

// GET /api/courses — list all published courses (accessible + locked)
export async function GET() {
  const session = await getSession();

  // If not logged in, return all published non-hidden courses (for SEO / public listing)
  // Each course gets a `locked` flag so the UI can show a lock icon
  const isAdmin = await isAdminSession(session);
  const canAuthor = await isClassroomAdmin(session);

  const courses = await db.course.findMany({
    where: canAuthor
      ? {} // Only the classroom allowlist sees drafts and archived courses.
      : {
          published: true,
          hidden: false,
        },
    orderBy: { position: "asc" },
    include: {
      modules: {
        orderBy: { position: "asc" },
        include: {
          lessons: {
            where: canAuthor ? undefined : { published: true },
            orderBy: { position: "asc" },
            select: {
              id: true,
              title: true,
              slug: true,
              position: true,
              published: true,
              contentType: true,
              durationSeconds: true,
              videoUrl: true,
              videoAssetId: true,
              embedUrl: true,
              pdfUrl: true,
              attachmentsJson: true,
              thumbnail: true,
            },
          },
        },
      },
    },
  });

  // Add progress + locked flag
  const completedSet = new Set<string>();
  if (session?.user?.id) {
    const progress = await db.lessonProgress.findMany({
      where: { userId: session.user.id, completed: true },
      select: { lessonId: true },
    });
    progress.forEach((p) => completedSet.add(p.lessonId));
  }

  // Per-course grants so lock badges honor admin-granted / lifetime access, not
  // just the tier level (canonical canAccessCourseSync handles all three).
  const grantedCourseIds = await getGrantedCourseIds(session?.user?.id);

  const coursesWithMeta = courses.map((course) => {
    let totalLessons = 0;
    let completedLessons = 0;
    // Sum of authored lesson runtimes (seconds); 0 when none carry a duration.
    let totalDurationSeconds = 0;
    // 1-based position of the next incomplete lesson in reading order — drives
    // the "Continue · Lesson {n}" CTA. Null once every lesson is done.
    let nextLessonNumber: number | null = null;
    let lessonIndex = 0;

    course.modules.forEach((mod) => {
      mod.lessons.forEach((lesson) => {
        totalLessons++;
        lessonIndex++;
        totalDurationSeconds += lesson.durationSeconds ?? 0;
        if (completedSet.has(lesson.id)) {
          completedLessons++;
        } else if (nextLessonNumber === null) {
          nextLessonNumber = lessonIndex;
        }
      });
    });

    const locked = !canAccessCourseSync(session, course, isAdmin || canAuthor, grantedCourseIds);

    // The catalog list is public (SEO/logged-out listing), so a locked course
    // must not ship the paid media pointers — strip videoUrl/embed/asset/
    // attachments for lessons the viewer can't access. Title/thumbnail/duration
    // stay (they drive the catalog card + lock overlay). Course pages fetch the
    // gated `/api/courses/[slug]` separately, which enforces its own access.
    const modules = locked
      ? course.modules.map((mod) => ({
          ...mod,
          lessons: mod.lessons.map((lesson) => ({
            ...lesson,
            // Keep a display thumbnail (public YouTube frame or stored value) so
            // the locked card still renders an image, but drop every pointer to
            // the paid media itself.
            thumbnail: lesson.thumbnail ?? youtubeThumbnail(lesson.videoUrl),
            videoUrl: null,
            videoAssetId: null,
            embedUrl: null,
            pdfUrl: null,
            attachmentsJson: "[]",
          })),
        }))
      : course.modules;

    return {
      ...course,
      modules,
      totalLessons,
      completedLessons,
      moduleCount: course.modules.length,
      totalDurationSeconds: course.durationSeconds > 0 ? course.durationSeconds : totalDurationSeconds,
      nextLessonNumber,
      progressPercent:
        totalLessons > 0
          ? Math.round((completedLessons / totalLessons) * 100)
          : 0,
      locked,
    };
  });

  return NextResponse.json(coursesWithMeta);
}

