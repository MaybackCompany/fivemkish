import "server-only";

import { db } from "@/lib/db";
import type {
  ContinueLearning,
  NextEvent,
} from "./types";

/**
 * Server-side dashboard data builders. These extend the dashboard's SSR first
 * paint with fields the existing route handlers do not expose (lesson ordinal,
 * course progress, event host). Each returns null on any miss so a single empty
 * query can never break first paint.
 */

/**
 * The most recently viewed, not-yet-completed lesson, enriched with its
 * position within the course (module ordinal, lesson ordinal, totals) and the
 * viewer's completion count — everything the Continue learning card renders.
 */
export async function loadContinueLearning(
  userId: string,
): Promise<ContinueLearning | null> {
  const recent = await db.lessonProgress.findFirst({
    // Only resume into a course that still renders — an unpublished/hidden
    // course would 404 the classroom page ("Course not found").
    where: {
      userId,
      completed: false,
      lastViewedAt: { not: null },
      lesson: { module: { course: { published: true, hidden: false } } },
    },
    orderBy: { lastViewedAt: "desc" },
    select: {
      lessonId: true,
      lesson: {
        select: {
          id: true,
          title: true,
          module: {
            select: {
              id: true,
              title: true,
              course: { select: { slug: true, title: true } },
            },
          },
        },
      },
    },
  });

  if (!recent?.lesson) return null;

  const courseSlug = recent.lesson.module.course.slug;

  // Pull the whole course's module/lesson order once to compute the lesson's
  // ordinal position and total — modules then lessons both ordered by position.
  const course = await db.course.findUnique({
    where: { slug: courseSlug },
    select: {
      modules: {
        orderBy: { position: "asc" },
        select: {
          id: true,
          lessons: {
            orderBy: { position: "asc" },
            select: { id: true },
          },
        },
      },
    },
  });

  // Flatten lessons in display order to find this lesson's 1-based index.
  const orderedLessonIds: string[] = [];
  let moduleNumber = 1;
  course?.modules.forEach((mod, modIdx) => {
    if (mod.id === recent.lesson.module.id) moduleNumber = modIdx + 1;
    mod.lessons.forEach((l) => orderedLessonIds.push(l.id));
  });
  const totalLessons = orderedLessonIds.length;
  const lessonIndex = orderedLessonIds.indexOf(recent.lesson.id);
  const lessonNumber = lessonIndex === -1 ? 1 : lessonIndex + 1;

  // Completed lessons in THIS course by the viewer.
  const completedLessons =
    totalLessons > 0
      ? await db.lessonProgress.count({
          where: {
            userId,
            completed: true,
            lessonId: { in: orderedLessonIds },
          },
        })
      : 0;

  return {
    courseSlug,
    courseTitle: recent.lesson.module.course.title,
    moduleTitle: recent.lesson.module.title,
    lessonTitle: recent.lesson.title,
    moduleNumber,
    lessonNumber,
    totalLessons,
    completedLessons,
    resumeHref: `/classroom/${courseSlug}`,
  };
}

/**
 * The next upcoming published event, with host name (creator join), going
 * count, and whether the viewer has a "going" RSVP. Host is null when the
 * creator has no display name rather than inventing one.
 */
export async function loadNextEvent(
  userId: string | null,
): Promise<NextEvent | null> {
  const event = await db.event.findFirst({
    where: { published: true, startTime: { gte: new Date() } },
    orderBy: { startTime: "asc" },
    select: {
      id: true,
      title: true,
      startTime: true,
      endTime: true,
      timezone: true,
      createdBy: { select: { displayName: true, name: true } },
      _count: { select: { rsvps: { where: { status: "going" } } } },
    },
  });

  if (!event) return null;

  let viewerGoing = false;
  if (userId) {
    const rsvp = await db.eventRsvp.findUnique({
      where: { eventId_userId: { eventId: event.id, userId } },
      select: { status: true },
    });
    viewerGoing = rsvp?.status === "going";
  }

  return {
    id: event.id,
    title: event.title,
    startTime: event.startTime.toISOString(),
    endTime: event.endTime ? event.endTime.toISOString() : null,
    timezone: event.timezone,
    host: event.createdBy?.displayName || event.createdBy?.name || null,
    goingCount: event._count.rsvps,
    viewerGoing,
  };
}

