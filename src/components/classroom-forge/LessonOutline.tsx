"use client";

// classroom-forge/LessonOutline.tsx — collapsible module/lesson outline for
// the lesson workspace.
//
// Ports the sidebar chapter/lesson list from the quasar-next-classroom
// reference (`classroom-app.tsx` lines ~462-536): collapsible modules via a
// `Set` of expanded ids, per-lesson icon tile + kind/duration subtitle,
// active-lesson highlight, and the "Course outline" eyebrow + title header.
// The reference's manual off-canvas scrim is replaced by the shared `Sheet`
// primitive for the mobile drawer. No search box — the reference has none.

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChevronDown, CircleHelp, Code2, FileText, Globe, Play } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { formatDuration } from "@/lib/classroom-forge/data";
import type { Module, Lesson } from "@/app/[locale]/classroom/[slug]/course-viewer/types";

export interface LessonOutlineProps {
  modules: Module[];
  activeLessonId: string | null;
  onSelectLesson: (lessonId: string) => void;
  /** Course title shown under the "Course outline" eyebrow. */
  courseTitle: string;
  /** Localized catalog URL used by the desktop rail's back action. */
  backHref: string;
  /** Mobile drawer state is owned by the workspace header. */
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
}

/** Resolves the id of the module that owns `lessonId`, or null. */
function findModuleId(modules: Module[], lessonId: string | null): string | null {
  if (!lessonId) return null;
  return modules.find((mod) => mod.lessons.some((lesson) => lesson.id === lessonId))?.id ?? null;
}

/** Maps a lesson's authoring kind/contentType to its outline icon. */
function lessonIcon(lesson: Lesson): LucideIcon {
  if (lesson.kind === "quiz" || lesson.contentType === "quiz") return CircleHelp;
  if (lesson.kind === "code" || lesson.contentType === "code") return Code2;
  if (lesson.contentType === "embed") return Globe;
  if (lesson.contentType === "pdf") return FileText;
  if (lesson.kind === "written" || lesson.contentType === "text") return FileText;
  return Play;
}

/** Maps a lesson's authoring kind/contentType to its outline kind label. */
function lessonKindLabel(lesson: Lesson): string {
  if (lesson.kind === "quiz" || lesson.contentType === "quiz") return "Quiz";
  if (lesson.kind === "code" || lesson.contentType === "code") return "Code";
  if (lesson.contentType === "embed") return "Embed";
  if (lesson.contentType === "pdf") return "PDF";
  if (lesson.kind === "written" || lesson.contentType === "text") return "Written";
  return "Video";
}

/** "Video · 38m" / "PDF" / "Quiz" — kind label, plus duration only when one exists. */
function lessonSubtitle(lesson: Lesson): string {
  const label = lessonKindLabel(lesson);
  const duration = formatDuration(lesson.durationSeconds);
  return duration ? `${label} · ${duration}` : label;
}

interface OutlineHeaderProps {
  courseTitle: string;
}

/** "Course outline" eyebrow + course title, shown atop the desktop aside and mobile sheet. */
function OutlineHeader({ courseTitle }: OutlineHeaderProps) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-primary">Course outline</p>
      <h2 className="mt-1 line-clamp-2 text-sm font-semibold text-foreground">{courseTitle}</h2>
    </div>
  );
}

interface OutlineListProps {
  modules: Module[];
  activeLessonId: string | null;
  expanded: Set<string>;
  onToggleModule: (moduleId: string) => void;
  onSelectLesson: (lessonId: string) => void;
}

/** Shared module/lesson list markup, reused by the desktop aside and the mobile sheet. */
function OutlineList({ modules, activeLessonId, expanded, onToggleModule, onSelectLesson }: OutlineListProps) {
  return (
    <div className="space-y-2">
      {[...modules]
        .sort((a, b) => a.position - b.position)
        .map((mod) => {
          const isExpanded = expanded.has(mod.id);
          const lessons = [...mod.lessons].sort((a, b) => a.position - b.position);
          return (
            <section key={mod.id} className="overflow-hidden rounded-xl border border-border bg-card">
              <button
                type="button"
                onClick={() => onToggleModule(mod.id)}
                aria-expanded={isExpanded}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground transition-transform duration-150",
                    !isExpanded && "-rotate-90",
                  )}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{mod.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{lessons.length}</span>
              </button>
              {isExpanded ? (
                <div className="divide-y divide-border border-t border-border">
                  {lessons.map((lesson) => {
                    const active = lesson.id === activeLessonId;
                    const Icon = lessonIcon(lesson);
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => onSelectLesson(lesson.id)}
                        aria-current={active ? "true" : undefined}
                        className={cn(
                          "flex w-full items-center gap-3 px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          active ? "bg-muted" : "hover:bg-muted/60",
                        )}
                      >
                        <span
                          className={cn(
                            "grid size-11 shrink-0 place-items-center rounded-xl border",
                            active
                              ? "border-primary/40 bg-primary/10 text-primary"
                              : "border-border bg-muted text-muted-foreground",
                          )}
                        >
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              "block line-clamp-2 text-sm font-medium leading-5",
                              active ? "text-primary" : "text-foreground",
                            )}
                          >
                            {lesson.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">{lessonSubtitle(lesson)}</span>
                        </span>
                        {lesson.completed ? <Check className="size-4 shrink-0 text-primary" aria-hidden /> : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </section>
          );
        })}
    </div>
  );
}

/**
 * Collapsible module/lesson outline for the lesson workspace. Desktop renders
 * a static scrollable `<aside>`; below `lg` it collapses into a controlled
 * `Sheet` opened by the workspace header. Both surfaces share `OutlineList`
 * so expand/active state stays in sync.
 */
export function LessonOutline({
  modules,
  activeLessonId,
  onSelectLesson,
  courseTitle,
  backHref,
  mobileOpen,
  onMobileOpenChange,
}: LessonOutlineProps) {
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(findModuleId(modules, activeLessonId) ? [findModuleId(modules, activeLessonId) as string] : []),
  );

  // Auto-expand the active lesson's module whenever it changes (mount + navigation).
  useEffect(() => {
    const activeModuleId = findModuleId(modules, activeLessonId);
    if (!activeModuleId) return;
    setExpanded((current) => (current.has(activeModuleId) ? current : new Set(current).add(activeModuleId)));
  }, [modules, activeLessonId]);

  const toggleModule = (moduleId: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  };

  const selectLesson = (lessonId: string) => {
    onSelectLesson(lessonId);
    onMobileOpenChange(false);
  };

  return (
    <>
      <aside className="hidden h-full w-[350px] shrink-0 flex-col border-r border-border bg-card lg:flex">
        <div className="flex h-16 shrink-0 items-center border-b border-border px-4">
          <Link
            href={backHref}
            className="inline-flex items-center gap-2 rounded-md text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Courses
          </Link>
        </div>
        <div className="shrink-0 border-b border-border px-4 py-4">
          <OutlineHeader courseTitle={courseTitle} />
        </div>
        <nav aria-label="Course outline" className="min-h-0 flex-1 overflow-y-auto p-3" data-lenis-prevent>
          <OutlineList
            modules={modules}
            activeLessonId={activeLessonId}
            expanded={expanded}
            onToggleModule={toggleModule}
            onSelectLesson={selectLesson}
          />
        </nav>
      </aside>

      <div className="lg:hidden">
        <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
          <SheetContent side="left" data-theme="dark" className="dark flex w-[min(92vw,360px)] flex-col overflow-hidden p-0">
            <SheetTitle className="sr-only">Course outline</SheetTitle>
            <div className="shrink-0 border-b border-border px-4 py-4 pr-12">
              <OutlineHeader courseTitle={courseTitle} />
            </div>
            <nav aria-label="Course outline" className="min-h-0 flex-1 overflow-y-auto p-3" data-lenis-prevent>
              <OutlineList
                modules={modules}
                activeLessonId={activeLessonId}
                expanded={expanded}
                onToggleModule={toggleModule}
                onSelectLesson={selectLesson}
              />
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}

