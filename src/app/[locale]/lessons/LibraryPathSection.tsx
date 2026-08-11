"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  Circle,
  FileText,
  PlayCircle,
} from "lucide-react";
import { localizedPath } from "@/lib/member-navigation";
import type { LibraryPath } from "@/lib/library";

interface LibraryPathSectionProps {
  path: LibraryPath;
  locale: string;
}

function lessonHref(
  locale: string,
  courseSlug: string,
  lessonSlug: string | null,
): string {
  const base = `/classroom/${courseSlug}`;
  const href = lessonSlug ? `${base}?lesson=${encodeURIComponent(lessonSlug)}` : base;
  return localizedPath(locale, href);
}

export function LibraryPathSection({ path, locale }: LibraryPathSectionProps) {
  // Open the first module by default; the rest collapse to keep the page scannable.
  const [openModules, setOpenModules] = useState<Set<string>>(
    () => new Set(path.modules.slice(0, 1).map((m) => m.id)),
  );

  function toggle(moduleId: string) {
    setOpenModules((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  }

  const pct =
    path.totalLessons > 0
      ? Math.round((path.completedLessons / path.totalLessons) * 100)
      : 0;

  // Continue target: first incomplete lesson, else the very first lesson.
  const allLessons = path.modules.flatMap((m) => m.lessons);
  const nextLesson =
    allLessons.find((l) => !l.completed) ?? allLessons[0] ?? null;

  return (
    <section aria-labelledby={`path-${path.slug}`} className="scroll-mt-24">
      {/* Path header: portal pattern: mono eyebrow + display title */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div className="min-w-0">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            {path.eyebrow}
          </span>
          <h2
            id={`path-${path.slug}`}
            className="mt-1.5 font-display text-[26px] font-semibold leading-tight tracking-[-0.02em] text-foreground"
          >
            {path.title}
          </h2>
          <p className="mt-2 max-w-[56ch] text-pretty text-[14.5px] text-muted-foreground">
            {path.blurb}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-full border border-border bg-card px-2 py-0.5 font-mono uppercase tracking-[0.08em] text-muted-foreground">
              {path.track}
            </span>
            <span className="rounded-full border border-border bg-card px-2 py-0.5 font-mono uppercase tracking-[0.08em] text-muted-foreground">
              {path.modules.length} modules
            </span>
            <span className="rounded-full border border-border bg-card px-2 py-0.5 font-mono uppercase tracking-[0.08em] text-muted-foreground">
              {path.totalLessons} lessons
            </span>
          </div>
        </div>

        {nextLesson ? (
          <Link
            href={lessonHref(locale, path.slug, nextLesson.slug)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[var(--r-ctl)] bg-accent px-4 py-2 text-[13.5px] font-semibold text-accent-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PlayCircle className="h-4 w-4" aria-hidden="true" />
            {path.completedLessons > 0 ? "Continue" : "Start path"}
          </Link>
        ) : null}
      </div>

      {/* Progress bar */}
      <div className="mt-4 flex items-center gap-3">
        <div
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${path.title} progress`}
        >
          <span
            className="block h-full rounded-full bg-accent transition-[width] duration-200"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
          {path.completedLessons}/{path.totalLessons} · {pct}%
        </span>
      </div>

      {/* Modules */}
      <div className="mt-5 space-y-3">
        {path.modules.map((module, index) => {
          const open = openModules.has(module.id);
          const moduleDone = module.lessons.filter((l) => l.completed).length;
          return (
            <div
              key={module.id}
              className="overflow-hidden rounded-[var(--r-card)] border border-border bg-card"
            >
              <button
                type="button"
                onClick={() => toggle(module.id)}
                aria-expanded={open}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-200 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--r-dense)] bg-muted font-mono text-[12px] font-semibold tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display text-[15px] font-semibold text-foreground">
                    {module.title}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {moduleDone}/{module.lessons.length} lessons
                  </span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                    open ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                />
              </button>

              {open ? (
                <ul className="border-t border-border" role="list">
                  {module.lessons.map((lesson) => (
                    <li key={lesson.id}>
                      <Link
                        href={lessonHref(locale, path.slug, lesson.slug)}
                        className="group flex items-center gap-3 px-4 py-2.5 transition-colors duration-200 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        {lesson.completed ? (
                          <CheckCircle2
                            className="h-4 w-4 shrink-0 text-success"
                            aria-label="Completed"
                          />
                        ) : (
                          <Circle
                            className="h-4 w-4 shrink-0 text-muted-foreground/50"
                            aria-hidden="true"
                          />
                        )}
                        <FileText
                          className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 truncate text-[14px] text-foreground group-hover:text-foreground">
                          {lesson.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

