import "server-only";

import { db } from "@/lib/db";
import { expandEventOccurrences } from "@/lib/events";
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

  const [course, completedLessons] = await Promise.all([
    db.course.findUnique({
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
    }),
    db.lessonProgress.count({
      where: {
        userId,
        completed: true,
        lesson: { module: { course: { slug: courseSlug } } },
      },
    }),
  ]);

  // Flatten lessons in display order to find this lesson's 1-based index.
  const orderedLessonIds: string[] = [];
  let moduleNumber = 1;
  course?.modules.forEach((mod, modIdx) => {
    if (mod.id === recent.lesson.module.id) moduleNumber = modIdx + 1;
    mod.lessons.forEach((lesson) => orderedLessonIds.push(lesson.id));
  });
  const totalLessons = orderedLessonIds.length;
  const lessonIndex = orderedLessonIds.indexOf(recent.lesson.id);
  const lessonNumber = lessonIndex === -1 ? 1 : lessonIndex + 1;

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
  const now = new Date();
  const recurrenceHorizon = new Date(now.getTime() + 32 * 366 * 24 * 60 * 60 * 1000);
  const candidates = await db.event.findMany({
    where: {
      published: true,
      OR: [
        { exceptions: { some: { startTime: { gte: now, lt: recurrenceHorizon } } } },
        { isRecurring: true, startTime: { lt: recurrenceHorizon } },
        { isRecurring: false, startTime: { gte: now } },
      ],
    },
    orderBy: { startTime: "asc" },
    select: {
      id: true,
      title: true,
      description: true,
      startTime: true,
      endTime: true,
      duration: true,
      timezone: true,
      isRecurring: true,
      rrule: true,
      locationUrl: true,
      locationAddress: true,
      exceptions: true,
      createdBy: { select: { displayName: true, name: true } },
      _count: { select: { rsvps: { where: { status: "going" } } } },
    },
  });

  const next = candidates
    .flatMap((event) => {
      const rangeEnd = event.isRecurring
        ? recurrenceHorizon
        : new Date(Math.max(recurrenceHorizon.getTime(), event.startTime.getTime() + 1));
      return expandEventOccurrences(event, event.exceptions, now, rangeEnd, 1).map(
        (occurrence) => ({ event, occurrence }),
      );
    })
    .sort((a, b) => a.occurrence.startTime.getTime() - b.occurrence.startTime.getTime())[0];

  if (!next) return null;
  const { event, occurrence } = next;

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
    title: occurrence.title,
    startTime: occurrence.startTime.toISOString(),
    endTime: occurrence.endTime.toISOString(),
    timezone: event.timezone,
    host: event.createdBy?.displayName || event.createdBy?.name || null,
    goingCount: event._count.rsvps,
    viewerGoing,
  };
}
