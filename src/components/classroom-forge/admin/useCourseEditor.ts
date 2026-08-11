"use client";

// classroom-forge/admin/useCourseEditor.ts — ALL state + mutations for the
// two-pane course editor. Extracted from `CourseEditorPanel.tsx` so that
// component stays render-only (outline sidebar + right pane JSX); this hook
// is the single source of truth for the course tree, which lesson/settings
// view is active, and every write against `admin-api.ts`.

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import {
  adminErrorMessage,
  createLesson,
  duplicateLesson,
  createModule,
  deleteLesson,
  deleteModule,
  fetchAdminCourse,
  reorderLessons,
  reorderModules,
  updateLesson,
  updateModule,
  type AdminCourse,
  type AdminLesson,
  type AdminModule,
  type LessonFieldsInput,
  type LessonContentType,
} from "@/lib/classroom-forge/admin-api";

interface ConfirmState {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
}

/** What the right pane currently shows. Single source of truth for the sidebar's active highlight too. */
export type RightView =
  | { kind: "empty" }
  | { kind: "settings" }
  | { kind: "lesson"; lessonId: string }
  | { kind: "create"; moduleId: string; contentType: LessonContentType };

export function findLesson(course: AdminCourse, lessonId: string): { lesson: AdminLesson; mod: AdminModule } | null {
  for (const mod of course.modules) {
    const lesson = mod.lessons.find((l) => l.id === lessonId);
    if (lesson) return { lesson, mod };
  }
  return null;
}

function firstLesson(course: AdminCourse): { lesson: AdminLesson; mod: AdminModule } | null {
  for (const mod of course.modules) {
    if (mod.lessons[0]) return { lesson: mod.lessons[0], mod };
  }
  return null;
}

export function defaultView(course: AdminCourse): RightView {
  const found = firstLesson(course);
  return found ? { kind: "lesson", lessonId: found.lesson.id } : { kind: "empty" };
}

/** Drops a stale reference (deleted lesson/module) from the view, falling back sanely. */
function reconcileView(course: AdminCourse, view: RightView): RightView {
  if (view.kind === "lesson") {
    return findLesson(course, view.lessonId) ? view : defaultView(course);
  }
  if (view.kind === "create") {
    return course.modules.some((m) => m.id === view.moduleId) ? view : defaultView(course);
  }
  return view;
}

export interface UseCourseEditorResult {
  course: AdminCourse | null;
  loading: boolean;
  loadError: string | null;
  reload: (signal?: AbortSignal) => Promise<void>;
  rightView: RightView;
  resetKey: number;
  dirty: boolean;
  justSaved: boolean;
  quizFor: { id: string; title: string } | null;
  setQuizFor: (value: { id: string; title: string } | null) => void;
  go: (next: RightView) => void;
  applyCourseDetails: (updated: AdminCourse) => void;
  markDirty: () => void;
  discardLessonEdits: () => void;
  refreshTree: () => Promise<void>;
  busyKey: string | null;
  confirm: ConfirmState | null;
  setConfirm: (value: ConfirmState | null) => void;

  addingModule: boolean;
  newModuleTitle: string;
  setNewModuleTitle: (value: string) => void;
  moduleSaving: boolean;
  moduleError: string | null;
  setAddingModule: (value: boolean) => void;
  setModuleError: (value: string | null) => void;
  addModule: (e: React.FormEvent) => Promise<void>;

  renamingModuleId: string | null;
  renameModuleTitle: string;
  setRenameModuleTitle: (value: string) => void;
  setRenamingModuleId: (value: string | null) => void;
  renameModule: (id: string) => Promise<void>;
  askDeleteModule: (mod: AdminModule) => void;
  moveModule: (index: number, dir: "up" | "down") => Promise<void>;
  applyModuleOrder: (nextModules: AdminModule[]) => Promise<void>;

  lessonSaving: boolean;
  lessonError: string | null;
  addLesson: (moduleId: string, values: { title: string } & LessonFieldsInput) => Promise<void>;
  saveLesson: (lessonId: string, values: { title: string } & LessonFieldsInput) => Promise<void>;
  askDeleteLesson: (lesson: AdminLesson) => void;
  duplicateLesson: (lesson: AdminLesson) => Promise<void>;
  moveLesson: (mod: AdminModule, index: number, dir: "up" | "down") => Promise<void>;
  applyLessonOrder: (mod: AdminModule, nextLessons: AdminLesson[]) => Promise<void>;
}

export function useCourseEditor(courseSlug: string, onChanged: () => void): UseCourseEditorResult {
  const { toast } = useToast();
  const [course, setCourse] = useState<AdminCourse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [rightView, setRightView] = useState<RightView>({ kind: "empty" });
  const [resetKey, setResetKey] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [quizFor, setQuizFor] = useState<{ id: string; title: string } | null>(null);

  const [addingModule, setAddingModule] = useState(false);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [moduleSaving, setModuleSaving] = useState(false);
  const [moduleError, setModuleError] = useState<string | null>(null);

  const [renamingModuleId, setRenamingModuleId] = useState<string | null>(null);
  const [renameModuleTitle, setRenameModuleTitle] = useState("");

  const [lessonSaving, setLessonSaving] = useState(false);
  const [lessonError, setLessonError] = useState<string | null>(null);

  /** Non-null while a background mutation (reorder/rename/delete) is in flight. */
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(null);
      try {
        const c = await fetchAdminCourse(courseSlug, signal);
        setCourse(c);
        setRightView(defaultView(c));
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        setLoadError(adminErrorMessage(err, "Failed to load this course."));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [courseSlug],
  );

  useEffect(() => {
    const ac = new AbortController();
    load(ac.signal);
    return () => ac.abort();
  }, [load]);

  // Warn on tab close / refresh with unsaved lesson edits.
  useEffect(() => {
    if (!dirty) return;
    function handler(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  /** Silent tree refetch — keeps the outline's expand state and scroll intact. */
  const refreshTree = useCallback(async () => {
    try {
      const c = await fetchAdminCourse(courseSlug);
      setCourse(c);
      setRightView((prev) => reconcileView(c, prev));
    } catch (err) {
      toast(adminErrorMessage(err, "Could not refresh the course."), "error");
    }
  }, [courseSlug, toast]);

  /** Applies a course-details save (`CourseDetailsForm`'s `onSaved`) without a refetch. */
  function applyCourseDetails(updated: AdminCourse) {
    setCourse(updated);
  }

  /** Guards navigating away from an unsaved lesson edit. */
  function go(next: RightView) {
    if (dirty && !window.confirm("Discard unsaved changes to this lesson?")) return;
    setDirty(false);
    setJustSaved(false);
    setLessonError(null);
    setRightView(next);
  }

  function markDirty() {
    setDirty(true);
    setJustSaved(false);
  }

  function discardLessonEdits() {
    setDirty(false);
    setLessonError(null);
    setResetKey((k) => k + 1);
  }

  /* ── Modules ─────────────────────────────────────────────────────────── */

  async function addModule(e: React.FormEvent) {
    e.preventDefault();
    const title = newModuleTitle.trim();
    if (!title || !course) return;
    setModuleSaving(true);
    setModuleError(null);
    try {
      await createModule(course.id, title);
      setNewModuleTitle("");
      setAddingModule(false);
      await refreshTree();
      toast("Module added");
      onChanged();
    } catch (err) {
      setModuleError(adminErrorMessage(err));
    } finally {
      setModuleSaving(false);
    }
  }

  async function renameModule(id: string) {
    const title = renameModuleTitle.trim();
    if (!title || !course) return;
    setBusyKey(`rename-${id}`);
    try {
      await updateModule(id, title);
      setCourse({ ...course, modules: course.modules.map((m) => (m.id === id ? { ...m, title } : m)) });
      setRenamingModuleId(null);
      toast("Module renamed");
      onChanged();
    } catch (err) {
      toast(adminErrorMessage(err), "error");
    } finally {
      setBusyKey(null);
    }
  }

  function askDeleteModule(mod: AdminModule) {
    setConfirm({
      title: "Delete module",
      message: `Delete "${mod.title}" and all ${mod.lessons.length} of its lessons? This cannot be undone.`,
      confirmLabel: "Delete module",
      onConfirm: async () => {
        setConfirm(null);
        setDirty(false);
        setBusyKey(`del-mod-${mod.id}`);
        try {
          await deleteModule(mod.id);
          await refreshTree();
          toast("Module deleted");
          onChanged();
        } catch (err) {
          toast(adminErrorMessage(err), "error");
        } finally {
          setBusyKey(null);
        }
      },
    });
  }

  async function applyModuleOrder(nextModules: AdminModule[]) {
    if (!course) return;
    const prev = course;
    setCourse({ ...course, modules: nextModules });
    setBusyKey("reorder-modules");
    try {
      await reorderModules(nextModules.map((m) => m.id));
      onChanged();
    } catch (err) {
      setCourse(prev);
      toast(adminErrorMessage(err, "Could not reorder modules."), "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function moveModule(index: number, dir: "up" | "down") {
    if (!course) return;
    const target = dir === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= course.modules.length) return;
    const mods = [...course.modules];
    [mods[index], mods[target]] = [mods[target], mods[index]];
    await applyModuleOrder(mods);
  }

  /* ── Lessons ─────────────────────────────────────────────────────────── */

  async function addLesson(moduleId: string, values: { title: string } & LessonFieldsInput) {
    setLessonSaving(true);
    setLessonError(null);
    try {
      const created = await createLesson({ moduleId, ...values });
      await refreshTree();
      setDirty(false);
      setJustSaved(true);
      setRightView({ kind: "lesson", lessonId: created.id });
      if (values.contentType === "quiz") {
        setQuizFor({ id: created.id, title: created.title });
      }
      toast(values.contentType === "quiz" ? "Quiz created" : "Lesson added");
      onChanged();
    } catch (err) {
      setLessonError(adminErrorMessage(err));
    } finally {
      setLessonSaving(false);
    }
  }

  async function saveLesson(lessonId: string, values: { title: string } & LessonFieldsInput) {
    setLessonSaving(true);
    setLessonError(null);
    try {
      await updateLesson({ id: lessonId, ...values });
      await refreshTree();
      setDirty(false);
      setJustSaved(true);
      toast("Lesson updated");
      onChanged();
    } catch (err) {
      setLessonError(adminErrorMessage(err));
    } finally {
      setLessonSaving(false);
    }
  }

  function askDeleteLesson(lesson: AdminLesson) {
    setConfirm({
      title: "Delete lesson",
      message: `Delete "${lesson.title}"? This cannot be undone.`,
      confirmLabel: "Delete lesson",
      onConfirm: async () => {
        setConfirm(null);
        setDirty(false);
        setBusyKey(`del-lesson-${lesson.id}`);
        try {
          await deleteLesson(lesson.id);
          await refreshTree();
          toast("Lesson deleted");
          onChanged();
        } catch (err) {
          toast(adminErrorMessage(err), "error");
        } finally {
          setBusyKey(null);
        }
      },
    });
  }

  async function copyLesson(lesson: AdminLesson) {
    setBusyKey(`duplicate-${lesson.id}`);
    try {
      const created = await duplicateLesson(lesson.id);
      await refreshTree();
      setRightView({ kind: "lesson", lessonId: created.id });
      toast("Lesson duplicated");
      onChanged();
    } catch (err) {
      toast(adminErrorMessage(err, "Could not duplicate lesson."), "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function applyLessonOrder(mod: AdminModule, nextLessons: AdminLesson[]) {
    if (!course) return;
    const prev = course;
    setCourse({ ...course, modules: course.modules.map((m) => (m.id === mod.id ? { ...m, lessons: nextLessons } : m)) });
    setBusyKey(`reorder-lessons-${mod.id}`);
    try {
      await reorderLessons(nextLessons.map((l) => l.id));
      onChanged();
    } catch (err) {
      setCourse(prev);
      toast(adminErrorMessage(err, "Could not reorder lessons."), "error");
    } finally {
      setBusyKey(null);
    }
  }

  async function moveLesson(mod: AdminModule, index: number, dir: "up" | "down") {
    const target = dir === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= mod.lessons.length) return;
    const lessons = [...mod.lessons];
    [lessons[index], lessons[target]] = [lessons[target], lessons[index]];
    await applyLessonOrder(mod, lessons);
  }

  return {
    course,
    loading,
    loadError,
    reload: load,
    rightView,
    resetKey,
    dirty,
    justSaved,
    quizFor,
    setQuizFor,
    go,
    applyCourseDetails,
    markDirty,
    discardLessonEdits,
    refreshTree,
    busyKey,
    confirm,
    setConfirm,

    addingModule,
    newModuleTitle,
    setNewModuleTitle,
    moduleSaving,
    moduleError,
    setAddingModule,
    setModuleError,
    addModule,

    renamingModuleId,
    renameModuleTitle,
    setRenameModuleTitle,
    setRenamingModuleId,
    renameModule,
    askDeleteModule,
    moveModule,
    applyModuleOrder,

    lessonSaving,
    lessonError,
    addLesson,
    saveLesson,
    askDeleteLesson,
    duplicateLesson: copyLesson,
    moveLesson,
    applyLessonOrder,
  };
}

