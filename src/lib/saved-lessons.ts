import type { Session } from "next-auth";
import { db } from "@/lib/db";
import {
  canAccessCourseSync,
  getGrantedCourseIds,
  isAdminSession,
} from "@/lib/access-control";

export interface AccessibleSavedLesson {
  lessonId: string;
  lessonTitle: string;
  moduleTitle: string;
  courseSlug: string;
  courseTitle: string;
  savedAt: Date;
}

/**
 * Load bookmarks that are still student-visible and that the current viewer
 * can still open. The wider candidate window prevents a handful of stale
 * bookmarks from crowding accessible items out of the dashboard's five slots.
 */
export async function loadAccessibleSavedLessons(
  session: Session,
  limit: number,
): Promise<AccessibleSavedLesson[]> {
  const safeLimit = Math.max(1, Math.min(Math.trunc(limit), 50));
  const [rows, isAdmin, grantedCourseIds] = await Promise.all([
    db.savedLesson.findMany({
      where: {
        userId: session.user.id,
        lesson: {
          published: true,
          module: {
            course: {
              published: true,
              archivedAt: null,
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        lessonId: true,
        createdAt: true,
        lesson: {
          select: {
            title: true,
            module: {
              select: {
                title: true,
                course: {
                  select: {
                    id: true,
                    slug: true,
                    title: true,
                    permissionLevel: true,
                    published: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    isAdminSession(session),
    getGrantedCourseIds(session.user.id),
  ]);

  return rows
    .filter((row) =>
      canAccessCourseSync(
        session,
        row.lesson.module.course,
        isAdmin,
        grantedCourseIds,
      ),
    )
    .slice(0, safeLimit)
    .map((row) => ({
      lessonId: row.lessonId,
      lessonTitle: row.lesson.title,
      moduleTitle: row.lesson.module.title,
      courseSlug: row.lesson.module.course.slug,
      courseTitle: row.lesson.module.course.title,
      savedAt: row.createdAt,
    }));
}
