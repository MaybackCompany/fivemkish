"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { fetchCourse, ClassroomApiError, type Course } from "@/lib/classroom-forge/data";
import { LessonWorkspace } from "./LessonWorkspace";

interface LessonWorkspaceBySlugProps {
  slug: string;
  initialLessonSlug?: string | null;
  locale: string;
}

/**
 * Client wrapper that loads a full course via the existing `/api/courses/[slug]`
 * endpoint (which strips `quizJson` server-side, so quiz answers never reach the
 * client) and hands it to `LessonWorkspace`. Mirrors the old `CoursePlayerV2`
 * client-fetch pattern; access is already enforced by the server page (this only
 * renders when the viewer has access) and re-enforced by the API.
 */
export function LessonWorkspaceBySlug({
  slug,
  initialLessonSlug,
  locale,
}: LessonWorkspaceBySlugProps) {
  const [course, setCourse] = useState<Course | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    setCourse(null);
    setError(null);
    fetchCourse(slug, ac.signal)
      .then(setCourse)
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setError(e instanceof ClassroomApiError ? `Could not load this course (${e.status}).` : "Could not load this course.");
      });
    return () => ac.abort();
  }, [slug]);

  if (error) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-background px-6 text-center">
        <p className="text-sm text-muted-foreground" role="alert">
          {error}
        </p>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-background" aria-busy="true">
        <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Loading course" />
      </div>
    );
  }

  return (
    <LessonWorkspace
      course={course}
      initialLessonSlug={initialLessonSlug}
      locale={locale}
    />
  );
}

