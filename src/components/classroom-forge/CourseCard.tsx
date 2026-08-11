"use client";

// Ports the dashboard course card from the quasar-next-classroom reference
// (classroom-app.tsx, source lines ~538-590) onto a `CatalogCourse` (the
// `GET /api/courses` row) and app tokens instead of hardcoded hex.

import Link from "next/link";
import { useLocale } from "next-intl";
import { Lock, Play } from "lucide-react";

import { localizedPath } from "@/lib/member-navigation";
import { formatDuration, type CatalogCourse } from "@/lib/classroom-forge/data";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { CourseThumbnail } from "./CourseThumbnail";

export interface CourseCardProps {
  course: CatalogCourse;
  className?: string;
  /** Inline style passthrough (the catalog uses it for entrance stagger delays). */
  style?: React.CSSProperties;
  /** Base path each card links into, e.g. `/classroom` (default) or an admin preview route. */
  hrefBase?: string;
}

/** Resolves the catalog course's next incomplete lesson id from its reading-order position. */
function nextLessonId(course: CatalogCourse): string | null {
  if (course.nextLessonNumber === null) return null;
  const lessons = [...course.modules]
    .sort((a, b) => a.position - b.position)
    .flatMap((courseModule) => [...courseModule.lessons].sort((a, b) => a.position - b.position));
  return lessons[course.nextLessonNumber - 1]?.id ?? null;
}

function resolveHref(course: CatalogCourse, hrefBase: string): string {
  const base = `${hrefBase}/${encodeURIComponent(course.slug)}`;
  if (course.locked) return base;
  const lessonId = nextLessonId(course);
  return lessonId ? `${base}?lesson=${encodeURIComponent(lessonId)}` : base;
}

function resolveCta(course: CatalogCourse): string {
  if (course.locked) return "View";
  if (course.progressPercent > 0 && course.nextLessonNumber !== null) {
    return `Continue · Lesson ${course.nextLessonNumber}`;
  }
  if (course.progressPercent > 0) return "Review";
  return "Start";
}

/** "3 chapters · 12 lessons · 1h 06m" — omits any part the course doesn't carry. */
function resolveMeta(course: CatalogCourse): string {
  const duration = formatDuration(course.totalDurationSeconds);
  return [
    course.moduleCount ? `${course.moduleCount} chapter${course.moduleCount === 1 ? "" : "s"}` : null,
    course.totalLessons ? `${course.totalLessons} lesson${course.totalLessons === 1 ? "" : "s"}` : null,
    duration || null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function CourseCard({ course, className, style, hrefBase = "/classroom" }: CourseCardProps) {
  const locale = useLocale();
  const href = localizedPath(locale, resolveHref(course, hrefBase));
  const cta = resolveCta(course);
  const meta = resolveMeta(course);
  const badge = course.badge?.trim();

  return (
    <article
      style={style}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-transform duration-150 hover:-translate-y-0.5",
        className,
      )}
    >
      <Link
        href={href}
        className="relative block aspect-video w-full overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={course.locked ? `${course.title} (locked)` : `Open ${course.title}`}
      >
        <CourseThumbnail
          course={course}
          className="opacity-90 transition-transform duration-200 group-hover:scale-[1.02]"
        />
        {badge ? (
          <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-black/55 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-sm">
            {badge}
          </span>
        ) : null}
        {course.locked ? (
          <span className="absolute inset-0 flex items-center justify-center bg-background/70">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground">
              <Lock className="size-3.5" aria-hidden />
              Locked
            </span>
          </span>
        ) : (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 grid place-items-center opacity-0 transition-opacity duration-150 group-hover:opacity-100"
          >
            <span className="grid size-11 place-items-center rounded-full bg-background/90 text-foreground">
              <Play className="size-4 translate-x-px fill-current" />
            </span>
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {course.category || course.level ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {course.category ? <Badge variant="outline">{course.category}</Badge> : null}
            {course.level ? <Badge variant="secondary">{course.level}</Badge> : null}
          </div>
        ) : null}

        <div>
          <Link href={href} className="block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <h3 className="line-clamp-2 text-base font-semibold tracking-tight text-foreground">{course.title}</h3>
          </Link>
          {course.instructor?.trim() ? (
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">
              Taught by <span className="text-foreground">{course.instructor.trim()}</span>
            </p>
          ) : null}
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">{course.description}</p>
          {meta ? <p className="mt-2 text-xs font-medium text-muted-foreground">{meta}</p> : null}
        </div>

        {/* Per-card tag pills removed for scannability — tags are already the
            top-of-page filter chips (TagFilterBar); duplicating them on every
            card added a second chip row with no new signal. */}

        <div className="mt-auto flex flex-col gap-2">
          <Progress value={course.progressPercent} aria-label={`${course.progressPercent}% complete`} />
          <p className="text-xs font-medium text-muted-foreground">
            {course.completedLessons}/{course.totalLessons} lessons
          </p>
        </div>

        <Link
          href={href}
          className={cn(buttonVariants({ variant: course.locked ? "outline" : "default" }), "w-full")}
        >
          {cta}
        </Link>
      </div>
    </article>
  );
}

