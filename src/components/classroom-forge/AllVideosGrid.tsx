"use client";

// Lesson-level catalog view ("All videos" tab, locked 2026-07-24): every
// published video lesson as one flat, searchable grid. Members coming from
// Discord think in videos, not courses — this view lets them land on the exact
// lesson without knowing which course holds it. Pure client render over the
// catalog payload (lesson titles/thumbnails already ship in GET /api/courses).

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useLocale } from "next-intl";
import { Lock, Play } from "lucide-react";

import { localizedPath } from "@/lib/member-navigation";
import {
  formatDuration,
  lessonThumbnail,
  type CatalogCourse,
  type CatalogLesson,
} from "@/lib/classroom-forge/data";
import { cn } from "@/lib/utils";

interface FlatLesson {
  lesson: CatalogLesson;
  course: CatalogCourse;
  href: string;
}

export interface AllVideosGridProps {
  courses: CatalogCourse[];
  /** Lowercased search query; empty = no narrowing. */
  normalizedQuery: string;
  hrefBase?: string;
  onClearFilters: () => void;
}

function flatten(courses: CatalogCourse[], hrefBase: string, locale: string): FlatLesson[] {
  const out: FlatLesson[] = [];
  for (const course of courses) {
    const modules = [...course.modules].sort((a, b) => a.position - b.position);
    for (const courseModule of modules) {
      const lessons = [...courseModule.lessons].sort((a, b) => a.position - b.position);
      for (const lesson of lessons) {
        if (!lesson.published) continue;
        const ref = lesson.slug ?? lesson.id;
        out.push({
          lesson,
          course,
          href: localizedPath(
            locale,
            `${hrefBase}/${encodeURIComponent(course.slug)}?lesson=${encodeURIComponent(ref)}`,
          ),
        });
      }
    }
  }
  return out;
}

export function AllVideosGrid({
  courses,
  normalizedQuery,
  hrefBase = "/classroom",
  onClearFilters,
}: AllVideosGridProps) {
  const locale = useLocale();

  const all = useMemo(() => flatten(courses, hrefBase, locale), [courses, hrefBase, locale]);
  const rows = useMemo(
    () =>
      normalizedQuery
        ? all.filter(
            ({ lesson, course }) =>
              lesson.title.toLowerCase().includes(normalizedQuery) ||
              course.title.toLowerCase().includes(normalizedQuery) ||
              // Keep every lesson of a course the query matched by instructor —
              // otherwise searching "alphi" (cleaned out of titles) shows the
              // course on the Courses tab but zero rows here.
              (course.instructor ?? "").toLowerCase().includes(normalizedQuery),
          )
        : all,
    [all, normalizedQuery],
  );

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-16 text-center">
        <h2 className="text-base font-semibold text-foreground">No videos match</h2>
        <p className="max-w-sm text-sm text-muted-foreground">Try a different search or clear the filters.</p>
        <button
          type="button"
          onClick={onClearFilters}
          className="text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Clear filters
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map(({ lesson, course, href }, index) => {
        const thumb = lessonThumbnail(lesson);
        const duration = formatDuration(lesson.durationSeconds);
        return (
          <Link
            key={lesson.id}
            href={href}
            className="cf-fade group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}
            aria-label={course.locked ? `${lesson.title} (locked)` : `Watch ${lesson.title}`}
          >
            <span className="relative block aspect-video w-full overflow-hidden bg-muted">
              {thumb ? (
                <Image
                  src={thumb}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                  className="object-cover opacity-90 transition-transform duration-200 group-hover:scale-[1.02]"
                  unoptimized
                />
              ) : (
                <span className="absolute inset-0 grid place-items-center text-muted-foreground">
                  <Play className="size-6" aria-hidden />
                </span>
              )}
              {duration ? (
                <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                  {duration}
                </span>
              ) : null}
              {course.locked ? (
                <span className="absolute inset-0 flex items-center justify-center bg-background/70">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-semibold text-foreground">
                    <Lock className="size-3.5" aria-hidden />
                    Locked
                  </span>
                </span>
              ) : null}
            </span>
            <span className="flex flex-col gap-1 p-3.5">
              <span className={cn("line-clamp-2 text-sm font-semibold leading-snug text-foreground")}>
                {lesson.title}
              </span>
              <span className="text-xs text-muted-foreground">{course.title}</span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}

