"use client";

// classroom-forge/admin/CourseOutlineSidebar.tsx — the left pane of the QNC-
// parity course editor: back link, course eyebrow + title, a "Course
// settings" entry, then collapsible module/lesson outline cards. Mirrors the
// student `LessonOutline.tsx` responsive pattern (static aside on desktop,
// `Sheet` drawer below `lg`) but adds instructor affordances: add/rename/
// delete module, add/delete lesson, a per-lesson "..." menu, native HTML5
// drag-and-drop reorder (lessons within a module, modules within the
// course), and the up/down buttons as the keyboard/touch-accessible
// fallback for the SAME reorder calls DnD makes.

import { useState } from "react";
import type { FormEvent, ReactElement } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  CircleHelp,
  Code2,
  FileText,
  Globe,
  GripVertical,
  Loader2,
  Menu,
  Play,
  Plus,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { formatDuration } from "@/lib/classroom-forge/data";
import type { AdminCourse, AdminLesson, AdminModule } from "@/lib/classroom-forge/admin-api";
import type { LessonContentType } from "@/lib/classroom-forge/admin-api";
import { OutlineLessonRow } from "./OutlineLessonRow";

/** What the "..." lesson menu is currently open for, or null (closed). */
type LessonMenuState = string | null;

const CONTENT_CHOICES = [
  ["video", "Video", Play],
  ["embed", "Embed", Globe],
  ["pdf", "PDF", FileText],
  ["quiz", "Quiz", CircleHelp],
  ["code", "Code", Code2],
] as const satisfies readonly (readonly [LessonContentType, string, LucideIcon])[];

interface DragItem {
  type: "module" | "lesson";
  /** Owning module id, for a lesson drag (drops are rejected across modules). */
  moduleId?: string;
  id: string;
}

export interface CourseOutlineSidebarProps {
  course: AdminCourse;
  /** Selected lesson id (editing or freshly created), or null. Drives the active highlight. */
  selectedLessonId: string | null;
  /** True while "Course settings" (not a lesson) is shown in the right pane. */
  settingsSelected: boolean;
  busyKey: string | null;
  onBack: () => void;
  onSelectSettings: () => void;
  onSelectLesson: (lessonId: string) => void;

  addingModule: boolean;
  newModuleTitle: string;
  moduleSaving: boolean;
  moduleError: string | null;
  onStartAddModule: () => void;
  onCancelAddModule: () => void;
  onNewModuleTitleChange: (value: string) => void;
  onSubmitAddModule: (e: FormEvent) => void;

  renamingModuleId: string | null;
  renameModuleTitle: string;
  onStartRenameModule: (mod: AdminModule) => void;
  onCancelRenameModule: () => void;
  onRenameModuleTitleChange: (value: string) => void;
  onSubmitRenameModule: (id: string) => void;

  onMoveModule: (index: number, dir: "up" | "down") => void;
  onReorderModules: (orderedModules: AdminModule[]) => void;
  onDeleteModule: (mod: AdminModule) => void;

  onMoveLesson: (mod: AdminModule, index: number, dir: "up" | "down") => void;
  onReorderLessons: (mod: AdminModule, orderedLessons: AdminLesson[]) => void;
  onAddLesson: (moduleId: string, contentType: LessonContentType) => void;
  onDuplicateLesson: (lesson: AdminLesson) => void;
  onDeleteLesson: (lesson: AdminLesson) => void;
  onCopyLink: () => void;
}

/** Maps a lesson's authoring kind/contentType to its outline icon. */
function lessonIcon(lesson: AdminLesson): LucideIcon {
  if (lesson.contentType === "quiz") return CircleHelp;
  if (lesson.contentType === "code") return Code2;
  if (lesson.contentType === "embed") return Globe;
  if (lesson.contentType === "pdf") return FileText;
  if (lesson.kind === "written" || lesson.contentType === "text") return FileText;
  return Play;
}

function contentTypeLabel(lesson: AdminLesson): string {
  if (lesson.contentType === "quiz") return "Quiz";
  if (lesson.contentType === "code") return "Code";
  if (lesson.contentType === "embed") return "Embed";
  if (lesson.contentType === "pdf") return "PDF";
  if (lesson.contentType === "text") return "Written";
  return "Video";
}

function lessonSubtitle(lesson: AdminLesson): string {
  const duration = formatDuration(lesson.durationSeconds);
  return duration ? `${contentTypeLabel(lesson)} · ${duration}` : contentTypeLabel(lesson);
}

/** Moves `draggedId` to sit where `targetId` currently is, else returns `items` unchanged. */
function reorderById<T extends { id: string }>(items: T[], draggedId: string, targetId: string): T[] {
  if (draggedId === targetId) return items;
  const next = [...items];
  const fromIndex = next.findIndex((item) => item.id === draggedId);
  const toIndex = next.findIndex((item) => item.id === targetId);
  if (fromIndex === -1 || toIndex === -1) return items;
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Collapsible module/lesson outline for the course editor. Renders the SAME
 * `body` markup in both the desktop `<aside>` and the mobile `Sheet`, keeping
 * expand/drag/menu state in sync between the two surfaces.
 */
export function CourseOutlineSidebar(props: CourseOutlineSidebarProps): ReactElement {
  const { course, onBack } = props;
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(course.modules.map((m) => m.id)));
  const [lessonMenu, setLessonMenu] = useState<LessonMenuState>(null);
  const [dragItem, setDragItem] = useState<DragItem | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lessonPickerModule, setLessonPickerModule] = useState<string | null>(null);

  function toggleModule(moduleId: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  }

  function selectLesson(lessonId: string) {
    props.onSelectLesson(lessonId);
    setMobileOpen(false);
    setLessonMenu(null);
  }

  function selectSettings() {
    props.onSelectSettings();
    setMobileOpen(false);
  }

  function handleModuleDrop(targetModuleId: string) {
    if (dragItem?.type === "module") {
      props.onReorderModules(reorderById(course.modules, dragItem.id, targetModuleId));
    }
    setDragItem(null);
    setDragOverId(null);
  }

  function handleLessonDrop(mod: AdminModule, targetLessonId: string) {
    if (dragItem?.type === "lesson" && dragItem.moduleId === mod.id) {
      props.onReorderLessons(mod, reorderById(mod.lessons, dragItem.id, targetLessonId));
    }
    setDragItem(null);
    setDragOverId(null);
  }

  const body = (
    <div className="flex flex-col">
      <div className="border-b border-border px-1 pb-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">Course outline</p>
        <h2 className="mt-1 line-clamp-2 text-sm font-semibold text-foreground">{course.title}</h2>
        <button
          type="button"
          onClick={selectSettings}
          aria-current={props.settingsSelected ? "true" : undefined}
          className={cn(
            "mt-3 inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            props.settingsSelected && "border-primary/40 bg-primary/10 text-primary",
          )}
        >
          <Settings className="size-3.5" aria-hidden="true" />
          Course settings
        </button>
      </div>

      <div className="flex flex-col gap-2 pt-3">
        {course.modules.length === 0 && !props.addingModule && (
          <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
            No modules yet. Add your first module to start building this course.
          </p>
        )}

        {course.modules.map((mod, mIndex) => {
          const isExpanded = expanded.has(mod.id);
          const moduleDropTarget = dragItem?.type === "module" && dragOverId === mod.id;
          return (
            <section
              key={mod.id}
              draggable={props.renamingModuleId !== mod.id}
              onDragStart={(e) => {
                // Firefox refuses to start a drag unless dataTransfer carries data.
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", mod.id);
                setDragItem({ type: "module", id: mod.id });
              }}
              onDragOver={(e) => {
                if (dragItem?.type !== "module") return;
                e.preventDefault();
                setDragOverId(mod.id);
              }}
              onDragLeave={() => setDragOverId((id) => (id === mod.id ? null : id))}
              onDrop={(e) => {
                e.preventDefault();
                handleModuleDrop(mod.id);
              }}
              onDragEnd={() => {
                setDragItem(null);
                setDragOverId(null);
              }}
              className={cn(
                "overflow-hidden rounded-xl border border-border bg-card",
                moduleDropTarget && "ring-2 ring-primary/50",
              )}
            >
              <div className="flex items-center gap-1.5 border-b border-border px-2 py-2">
                <GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground" aria-hidden="true" />
                <div className="flex shrink-0 flex-col">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={props.busyKey !== null || mIndex === 0}
                    onClick={() => props.onMoveModule(mIndex, "up")}
                    aria-label={`Move ${mod.title} up`}
                  >
                    <ChevronUp className="size-3" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    disabled={props.busyKey !== null || mIndex === course.modules.length - 1}
                    onClick={() => props.onMoveModule(mIndex, "down")}
                    aria-label={`Move ${mod.title} down`}
                  >
                    <ChevronDown className="size-3" aria-hidden="true" />
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => toggleModule(mod.id)}
                  aria-expanded={isExpanded}
                  aria-label={`${isExpanded ? "Collapse" : "Expand"} ${mod.title}`}
                >
                  <ChevronDown className={cn("size-4 transition-transform duration-150", !isExpanded && "-rotate-90")} aria-hidden="true" />
                </Button>

                {props.renamingModuleId === mod.id ? (
                  <form
                    className="flex flex-1 items-center gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      props.onSubmitRenameModule(mod.id);
                    }}
                  >
                    <label htmlFor={`rename-${mod.id}`} className="sr-only">
                      Module title
                    </label>
                    <Input
                      id={`rename-${mod.id}`}
                      value={props.renameModuleTitle}
                      onChange={(e) => props.onRenameModuleTitleChange(e.target.value)}
                      autoFocus
                      required
                    />
                    <Button type="submit" size="icon-xs" disabled={props.busyKey === `rename-${mod.id}`} aria-label="Save module name">
                      {props.busyKey === `rename-${mod.id}` ? (
                        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Check className="size-3.5" aria-hidden="true" />
                      )}
                    </Button>
                    <Button type="button" variant="ghost" size="icon-xs" onClick={props.onCancelRenameModule} aria-label="Cancel rename">
                      <X className="size-3.5" aria-hidden="true" />
                    </Button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => props.onStartRenameModule(mod)}
                    className="min-w-0 flex-1 truncate text-left text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    title="Click to rename"
                  >
                    {mod.title}
                  </button>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => {
                    setExpanded((current) => new Set(current).add(mod.id));
                    setLessonPickerModule((current) => current === mod.id ? null : mod.id);
                  }}
                  aria-label={`Add lesson to ${mod.title}`}
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="icon-xs"
                  disabled={props.busyKey === `del-mod-${mod.id}`}
                  onClick={() => props.onDeleteModule(mod)}
                  aria-label={`Delete ${mod.title}`}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              </div>

              {isExpanded && (
                <div className="divide-y divide-border">
                  {mod.lessons.length === 0 && (
                    <p className="px-3 py-4 text-xs text-muted-foreground">No lessons in this module yet.</p>
                  )}
                  {mod.lessons.map((lesson, lIndex) => (
                    <OutlineLessonRow
                      key={lesson.id}
                      lesson={lesson}
                      mod={mod}
                      index={lIndex}
                      icon={lessonIcon(lesson)}
                      subtitle={lessonSubtitle(lesson)}
                      active={lesson.id === props.selectedLessonId}
                      dropTarget={dragItem?.type === "lesson" && dragOverId === lesson.id}
                      reordering={props.busyKey !== null}
                      menuOpen={lessonMenu === lesson.id}
                      onMenuOpenChange={(open) => setLessonMenu(open ? lesson.id : null)}
                      onSelect={() => selectLesson(lesson.id)}
                      onMove={(dir) => props.onMoveLesson(mod, lIndex, dir)}
                      onCopyLink={() => {
                        props.onCopyLink();
                        setLessonMenu(null);
                      }}
                      onDuplicate={() => {
                        setLessonMenu(null);
                        props.onDuplicateLesson(lesson);
                      }}
                      onDelete={() => {
                        setLessonMenu(null);
                        props.onDeleteLesson(lesson);
                      }}
                      onDragStart={(e) => {
                        // Firefox refuses to start a drag unless dataTransfer carries data.
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", lesson.id);
                        setDragItem({ type: "lesson", moduleId: mod.id, id: lesson.id });
                      }}
                      onDragOver={(e) => {
                        if (dragItem?.type !== "lesson" || dragItem.moduleId !== mod.id) return;
                        e.preventDefault();
                        setDragOverId(lesson.id);
                      }}
                      onDragLeave={() => setDragOverId((id) => (id === lesson.id ? null : id))}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleLessonDrop(mod, lesson.id);
                      }}
                      onDragEnd={() => {
                        setDragItem(null);
                        setDragOverId(null);
                      }}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}

        {props.addingModule ? (
          <form onSubmit={props.onSubmitAddModule} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
            <div className="flex items-center gap-2">
              <label htmlFor="new-module-title" className="sr-only">
                Module title
              </label>
              <Input
                id="new-module-title"
                value={props.newModuleTitle}
                onChange={(e) => props.onNewModuleTitleChange(e.target.value)}
                placeholder="Module title"
                autoFocus
                required
              />
              <Button type="submit" size="sm" disabled={props.moduleSaving}>
                {props.moduleSaving && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
                Add
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={props.onCancelAddModule}>
                Cancel
              </Button>
            </div>
            {props.moduleError && (
              <p className="text-xs text-destructive" role="alert" aria-live="assertive">
                {props.moduleError}
              </p>
            )}
          </form>
        ) : (
          <Button type="button" variant="outline" size="sm" className="self-start" onClick={props.onStartAddModule}>
            <Plus className="size-4" aria-hidden="true" />
            Add module
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden h-full min-h-0 w-[340px] shrink-0 flex-col overflow-hidden border-r border-border bg-card lg:flex">
        <div className="flex h-14 shrink-0 items-center border-b border-border px-3">
          <Button type="button" variant="ghost" size="sm" onClick={onBack}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Courses
          </Button>
        </div>
        <nav aria-label="Course outline" className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain p-3" data-lenis-prevent data-testid="instructor-course-outline-scroll">
          {body}
        </nav>
      </aside>

      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-border px-3 lg:hidden">
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Courses
        </Button>
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger className={cn(buttonVariants({ variant: "outline", size: "icon" }), "ml-auto")} aria-label="Open course outline">
            <Menu className="size-4" aria-hidden="true" />
          </SheetTrigger>
          <SheetContent side="left" data-theme="dark" className="dark w-[min(92vw,360px)] touch-pan-y overflow-y-auto overscroll-contain p-3" data-lenis-prevent>
            <SheetTitle className="sr-only">Course outline</SheetTitle>
            {body}
          </SheetContent>
        </Sheet>
      </div>

      <Dialog open={lessonPickerModule !== null} onOpenChange={(open) => { if (!open) setLessonPickerModule(null); }}>
        <DialogContent data-theme="dark" className="dark max-w-lg">
          <DialogHeader>
            <DialogTitle>Add content</DialogTitle>
            <DialogDescription>Select the lesson format to create.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {CONTENT_CHOICES.map(([contentType, label, PickerIcon]) => (
              <button
                key={contentType}
                type="button"
                onClick={() => {
                  if (!lessonPickerModule) return;
                  props.onAddLesson(lessonPickerModule, contentType);
                  setLessonPickerModule(null);
                  setMobileOpen(false);
                }}
                className="flex min-h-28 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-background px-3 text-sm font-semibold text-foreground transition-colors hover:border-primary/60 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="grid size-10 place-items-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
                  <PickerIcon className="size-5" aria-hidden />
                </span>
                {label}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

