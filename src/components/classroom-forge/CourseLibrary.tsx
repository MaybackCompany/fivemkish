"use client";

// Client container for the catalog: fetches `GET /api/courses` (typed via
// `fetchCatalog`) and renders loading / error / empty / ready states.
//
// Catalog IA locked 2026-07-24 (docs/DECISIONS.md "Classroom catalog reorg"):
// default view = 5 journey shelves (config in lib/classroom-forge/shelves.ts);
// 7 single-select category pills + instructor select + search narrow the grid
// (any active filter collapses shelves into one flat grid); a second "All
// videos" tab renders every published lesson as a flat searchable grid.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { BookOpen, RefreshCw, Search, TriangleAlert } from "lucide-react";

import { localizedPath } from "@/lib/member-navigation";
import {
  ClassroomApiError,
  fetchCatalog,
  fetchResume,
  type CatalogCourse,
  type ResumeTarget,
} from "@/lib/classroom-forge/data";
import { SHELVES, COURSE_CATEGORIES, shelfForCategory } from "@/lib/classroom-forge/shelves";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { AllVideosGrid } from "./AllVideosGrid";
import { CourseCard } from "./CourseCard";
import { CourseThumbnail } from "./CourseThumbnail";

type LibraryState =
  | { status: "loading" }
  | { status: "error"; error: unknown }
  | { status: "empty" }
  | { status: "ready"; courses: CatalogCourse[] };

const SKELETON_COUNT = 6;

/** Stable empty reference so the derived-course memos don't rerun off-state. */
const EMPTY_COURSES: readonly CatalogCourse[] = [];

export interface CatalogFilters {
  category: string | null;
  instructor: string | null;
  /** Trimmed, lowercased search query; "" = inactive. */
  normalizedQuery: string;
}

/**
 * Pure course predicate for the catalog filters. Search matches the course
 * title, instructor, or ANY lesson title (members search for the video, not
 * the course wrapper).
 */
export function courseMatchesFilters(course: CatalogCourse, filters: CatalogFilters): boolean {
  if (filters.category && course.category !== filters.category) return false;
  if (filters.instructor && (course.instructor ?? "").trim() !== filters.instructor) return false;
  if (filters.normalizedQuery) {
    const q = filters.normalizedQuery;
    const inCourse =
      course.title.toLowerCase().includes(q) ||
      (course.instructor ?? "").toLowerCase().includes(q);
    const inLessons = course.modules.some((courseModule) =>
      courseModule.lessons.some((lesson) => lesson.title.toLowerCase().includes(q)),
    );
    if (!inCourse && !inLessons) return false;
  }
  return true;
}

interface FilterBarProps {
  categories: string[];
  instructors: string[];
  category: string | null;
  instructor: string | null;
  query: string;
  onCategory: (value: string | null) => void;
  onInstructor: (value: string | null) => void;
  onQuery: (value: string) => void;
}

/**
 * Single-select category pills + native instructor select + search box.
 * Replaces the old mixed tag AND-chips (professors/topics/levels in one row).
 */
function FilterBar({
  categories,
  instructors,
  category,
  instructor,
  query,
  onCategory,
  onInstructor,
  onQuery,
}: FilterBarProps) {
  const chip =
    "rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Search courses and videos"
            aria-label="Search courses and videos"
            className="pl-8"
          />
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <span className="sr-only sm:not-sr-only">Instructor</span>
          <select
            value={instructor ?? ""}
            onChange={(event) => onInstructor(event.target.value || null)}
            aria-label="Filter by instructor"
            className="h-9 rounded-md border border-border bg-card px-2.5 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">All instructors</option>
            {instructors.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter courses by category">
        <button
          type="button"
          onClick={() => onCategory(null)}
          aria-pressed={category === null}
          className={cn(
            chip,
            category === null
              ? "border-transparent bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:text-foreground",
          )}
        >
          All
        </button>
        {categories.map((value) => {
          const active = category === value;
          return (
            <button
              key={value}
              type="button"
              onClick={() => onCategory(active ? null : value)}
              aria-pressed={active}
              className={cn(
                chip,
                active
                  ? "border-transparent bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {value}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface ResumeCardProps {
  resume: ResumeTarget;
  /** The catalog row for the resumed course, when present — supplies progress. */
  course?: CatalogCourse;
  hrefBase: string;
}

/**
 * "Continue learning" card: deep-links straight back into the last-viewed
 * lesson (the `/api/user/resume` target re-checks access server-side).
 */
function ResumeCard({ resume, course, hrefBase }: ResumeCardProps) {
  const locale = useLocale();
  const href = localizedPath(
    locale,
    `${hrefBase}/${encodeURIComponent(resume.courseSlug)}` +
      (resume.lessonSlug ? `?lesson=${encodeURIComponent(resume.lessonSlug)}` : ""),
  );
  const pct = course?.progressPercent ?? 0;

  return (
    <Link
      href={href}
      className="group flex overflow-hidden rounded-xl border border-border bg-card transition-colors duration-150 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="relative hidden aspect-video w-[260px] shrink-0 overflow-hidden sm:block">
        <CourseThumbnail course={{ coverImage: resume.coverImage }} />
      </span>
      <span className="flex flex-1 flex-col justify-center gap-1 p-5">
        <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary">Continue learning</span>
        <span className="text-base font-semibold tracking-tight text-foreground">{resume.courseTitle}</span>
        <span className="text-sm text-muted-foreground">{resume.lessonTitle}</span>
        {pct > 0 ? (
          <span className="mt-3 flex items-center gap-3">
            <Progress value={pct} aria-label={`${pct}% complete`} className="flex-1" />
            <span className="shrink-0 text-xs font-medium text-muted-foreground">{pct}%</span>
          </span>
        ) : null}
      </span>
    </Link>
  );
}

function CourseCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card" aria-hidden="true">
      <div className="aspect-video w-full animate-pulse bg-muted" />
      <div className="flex flex-col gap-3 p-4">
        <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-3 w-full animate-pulse rounded bg-muted" />
        <div className="h-3 w-4/5 animate-pulse rounded bg-muted" />
        <div className="h-2 w-full animate-pulse rounded-full bg-muted" />
        <div className="h-8 w-full animate-pulse rounded-lg bg-muted" />
      </div>
    </div>
  );
}

export interface CourseLibraryProps {
  /** Base path each card links into, e.g. `/classroom` (default) or an admin preview route. */
  hrefBase?: string;
  /** Show the "Continue learning" card above the grid. Off for admin previews. */
  showResume?: boolean;
}

export function CourseLibrary({ hrefBase, showResume = false }: CourseLibraryProps = {}) {
  const locale = useLocale();
  const [state, setState] = useState<LibraryState>({ status: "loading" });
  const [retryToken, setRetryToken] = useState(0);
  const [view, setView] = useState<"courses" | "videos">("courses");
  const [category, setCategory] = useState<string | null>(null);
  const [instructor, setInstructor] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [resume, setResume] = useState<ResumeTarget | null>(null);

  const courses = state.status === "ready" ? state.courses : EMPTY_COURSES;
  const normalizedQuery = query.trim().toLowerCase();

  // Pills in locked config order, limited to categories that actually exist;
  // legacy values not in the config are appended so no course is unreachable.
  const categories = useMemo(() => {
    const present = new Set(courses.map((course) => course.category ?? "").filter(Boolean));
    const known = COURSE_CATEGORIES.filter((value) => present.has(value));
    const legacy = [...present].filter((value) => !(COURSE_CATEGORIES as readonly string[]).includes(value)).sort();
    return [...known, ...legacy];
  }, [courses]);

  const instructors = useMemo(
    () =>
      [...new Set(courses.map((course) => (course.instructor ?? "").trim()).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b),
      ),
    [courses],
  );

  const filters: CatalogFilters = useMemo(
    () => ({ category, instructor, normalizedQuery }),
    [category, instructor, normalizedQuery],
  );
  const filtersActive = category !== null || instructor !== null || normalizedQuery !== "";

  const filteredCourses = useMemo(
    () => courses.filter((course) => courseMatchesFilters(course, filters)),
    [courses, filters],
  );

  // Shelf rows for the default (unfiltered) courses view, in journey order.
  const shelves = useMemo(
    () =>
      SHELVES.map((shelf) => ({
        shelf,
        courses: courses.filter((course) => shelfForCategory(course.category).key === shelf.key),
      })).filter((row) => row.courses.length > 0),
    [courses],
  );

  const clearFilters = useCallback(() => {
    setCategory(null);
    setInstructor(null);
    setQuery("");
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });

    fetchCatalog(controller.signal)
      .then((rows) => {
        setState(rows.length === 0 ? { status: "empty" } : { status: "ready", courses: rows });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", error });
      });

    return () => controller.abort();
  }, [retryToken]);

  // Resume is best-effort and independent of the grid: a failure (or nothing to
  // resume) just omits the card, so it never blocks or errors the catalog.
  useEffect(() => {
    if (!showResume) return;
    const controller = new AbortController();
    void fetchResume(controller.signal).then((target) => {
      if (!controller.signal.aborted) setResume(target);
    });
    return () => controller.abort();
  }, [showResume, retryToken]);

  const retry = useCallback(() => setRetryToken((token) => token + 1), []);

  if (state.status === "loading") {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-live="polite">
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <CourseCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (state.status === "error") {
    const status = state.error instanceof ClassroomApiError ? state.error.status : null;
    const isAuthError = status === 401;
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-16 text-center" role="alert">
        <TriangleAlert className="size-7 text-muted-foreground" aria-hidden />
        <h2 className="text-base font-semibold text-foreground">
          {isAuthError ? "Sign in to view your courses" : "Could not load courses"}
        </h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          {isAuthError
            ? "Your session may have expired. Sign in again to continue where you left off."
            : "Something went wrong reaching the classroom. Try again."}
        </p>
        {isAuthError ? (
          <Link href={localizedPath(locale, "/login")} className={cn(buttonVariants({ variant: "default" }))}>
            Sign in
          </Link>
        ) : (
          <Button variant="outline" onClick={retry}>
            <RefreshCw className="size-4" aria-hidden />
            Try again
          </Button>
        )}
      </div>
    );
  }

  if (state.status === "empty") {
    return (
      <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-16 text-center">
        <BookOpen className="size-7 text-muted-foreground" aria-hidden />
        <h2 className="text-base font-semibold text-foreground">No courses yet</h2>
        <p className="max-w-sm text-sm text-muted-foreground">Check back soon. New courses are on the way.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Entrance fade for cards: transform/opacity only, 200ms, motion for everyone (locked). */}
      <style>{`.cf-fade{animation:cf-fade-in 200ms ease-out both}@keyframes cf-fade-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}`}</style>

      {resume ? (
        <ResumeCard
          resume={resume}
          course={courses.find((course) => course.slug === resume.courseSlug)}
          hrefBase={hrefBase ?? "/classroom"}
        />
      ) : null}

      <div className="flex flex-col gap-3">
        <div className="inline-flex w-fit items-center gap-1 rounded-lg bg-muted p-[3px]" role="group" aria-label="Catalog view">
          {(["courses", "videos"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setView(value)}
              aria-pressed={view === value}
              className={cn(
                "rounded-md px-3 py-1 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                view === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {value === "courses" ? "Courses" : "All videos"}
            </button>
          ))}
        </div>
        <FilterBar
          categories={categories}
          instructors={instructors}
          category={category}
          instructor={instructor}
          query={query}
          onCategory={setCategory}
          onInstructor={setInstructor}
          onQuery={setQuery}
        />
      </div>

      {view === "videos" ? (
        <AllVideosGrid
          courses={filteredCourses}
          normalizedQuery={normalizedQuery}
          hrefBase={hrefBase}
          onClearFilters={clearFilters}
        />
      ) : filtersActive ? (
        filteredCourses.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-6 py-16 text-center">
            <BookOpen className="size-7 text-muted-foreground" aria-hidden />
            <h2 className="text-base font-semibold text-foreground">No courses match</h2>
            <p className="max-w-sm text-sm text-muted-foreground">Try a different search or clear the filters.</p>
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredCourses.map((course, index) => (
              <CourseCard
                key={course.id}
                course={course}
                hrefBase={hrefBase}
                className="cf-fade"
                style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}
              />
            ))}
          </div>
        )
      ) : (
        <div className="flex flex-col gap-8">
          {shelves.map(({ shelf, courses: shelfCourses }) => (
            <section key={shelf.key} aria-labelledby={`shelf-${shelf.key}`}>
              <div className="mb-3">
                <h2 id={`shelf-${shelf.key}`} className="text-lg font-semibold tracking-tight text-foreground">
                  {shelf.label}
                </h2>
                <p className="text-sm text-muted-foreground">{shelf.blurb}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {shelfCourses.map((course, index) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    hrefBase={hrefBase}
                    className="cf-fade"
                    style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

