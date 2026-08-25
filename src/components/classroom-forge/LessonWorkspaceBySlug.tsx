"use client";

import type { Course } from "@/lib/classroom-forge/data";
import { LessonWorkspace } from "./LessonWorkspace";

interface LessonWorkspaceBySlugProps {
  initialCourse: Course;
  initialLessonSlug?: string | null;
  locale: string;
}

/**
 * Client boundary for the server-loaded, quiz-safe course. The route performs
 * authentication and entitlement checks before this component is rendered.
 */
export function LessonWorkspaceBySlug({
  initialCourse,
  initialLessonSlug,
  locale,
}: LessonWorkspaceBySlugProps) {
  return (
    <LessonWorkspace
      course={initialCourse}
      initialLessonSlug={initialLessonSlug}
      locale={locale}
    />
  );
}
