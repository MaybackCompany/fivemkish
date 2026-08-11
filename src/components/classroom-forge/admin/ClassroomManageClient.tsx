"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { BookOpen, ChevronDown, ChevronUp, GraduationCap, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { ClassroomForgeShell } from "@/components/classroom-forge/ClassroomForgeShell";
import { CourseThumbnail } from "@/components/classroom-forge/CourseThumbnail";
import {
  COURSE_KIND_OPTIONS,
  Field,
  PERMISSION_LEVELS,
  Select,
  Textarea,
} from "./fields";
import { CourseEditorPanel } from "./CourseEditorPanel";
import { MediaPicker, CLASSROOM_OTHER_MAX_BYTES } from "./MediaPicker";
import {
  adminErrorMessage,
  archiveCourse,
  createCourse,
  deleteCoursePermanently,
  fetchAdminCatalog,
  publishCourse,
  reorderCourses,
  type AdminCatalogCourse,
  type CourseKind,
} from "@/lib/classroom-forge/admin-api";

type CourseStatus = "published" | "draft" | "archived";

function statusOf(course: AdminCatalogCourse): CourseStatus {
  if (course.archivedAt) return "archived";
  return course.published ? "published" : "draft";
}

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

interface CreateForm {
  title: string;
  slug: string;
  slugTouched: boolean;
  description: string;
  category: string;
  level: string;
  permissionLevel: number;
  kind: CourseKind;
  coverImage: string;
  durationMinutes: string;
}

const EMPTY_CREATE: CreateForm = {
  title: "",
  slug: "",
  slugTouched: false,
  description: "",
  category: "",
  level: "",
  permissionLevel: 1,
  kind: "video",
  coverImage: "",
  durationMinutes: "",
};

/**
 * Kishi-only classroom CMS. Lists every admin-visible course (draft / published
 * / archived), creates courses, toggles publish (surfacing the thumbnail gate
 * inline), archives / restores, reorders, and opens the structural editor.
 */
export function ClassroomManageClient(): ReactElement {
  const { toast } = useToast();
  const [courses, setCourses] = useState<AdminCatalogCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editorSlug, setEditorSlug] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<CreateForm>(EMPTY_CREATE);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [pendingId, setPendingId] = useState<string | null>(null);
  const [reorderBusy, setReorderBusy] = useState(false);
  const [cardError, setCardError] = useState<{ id: string; message: string } | null>(null);
  const [confirmArchive, setConfirmArchive] = useState<AdminCatalogCourse | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminCatalogCourse | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<CourseStatus | "all">("all");

  const visibleCourses = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return courses.filter((course) => {
      if (statusFilter !== "all" && statusOf(course) !== statusFilter) return false;
      if (!needle) return true;
      return [course.title, course.description, course.category, course.level]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(needle));
    });
  }, [courses, query, statusFilter]);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setLoadError(null);
    try {
      setCourses(await fetchAdminCatalog(signal));
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      setLoadError(adminErrorMessage(err, "Failed to load courses."));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    try {
      setCourses(await fetchAdminCatalog());
    } catch (err) {
      toast(adminErrorMessage(err, "Could not refresh courses."), "error");
    }
  }, [toast]);

  useEffect(() => {
    const ac = new AbortController();
    load(ac.signal);
    return () => ac.abort();
  }, [load]);

  function editForm<K extends keyof CreateForm>(key: K, value: CreateForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setCreateError(null);
  }

  function resetCreate() {
    setForm(EMPTY_CREATE);
    setCreateError(null);
  }

  async function submitCreate() {
    const title = form.title.trim();
    const slug = (form.slug || generateSlug(title)).trim();
    if (!title) {
      setCreateError("A course title is required.");
      return;
    }
    if (!slug) {
      setCreateError("A slug is required.");
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      const created = await createCourse({
        title,
        slug,
        description: form.description || undefined,
        category: form.category || undefined,
        level: form.level || undefined,
        permissionLevel: form.permissionLevel,
        kind: form.kind,
        coverImage: form.coverImage.trim() || undefined,
        durationSeconds: form.durationMinutes.trim()
          ? Math.max(0, Math.round(Number(form.durationMinutes) * 60))
          : 0,
      });
      toast("Course created");
      setCreateOpen(false);
      resetCreate();
      await refresh();
      // Land straight in the editor for the new course.
      setEditorSlug(created.slug);
    } catch (err) {
      setCreateError(adminErrorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  async function togglePublish(course: AdminCatalogCourse) {
    setPendingId(course.id);
    setCardError(null);
    try {
      await publishCourse(course.id, !course.published);
      toast(course.published ? "Course unpublished" : "Course published");
      await refresh();
    } catch (err) {
      // Surfaces the publish route's 400 "usable thumbnail required" inline.
      setCardError({ id: course.id, message: adminErrorMessage(err) });
    } finally {
      setPendingId(null);
    }
  }

  async function restoreCourse(course: AdminCatalogCourse) {
    setPendingId(course.id);
    setCardError(null);
    try {
      await archiveCourse(course.id, false);
      toast("Course restored");
      await refresh();
    } catch (err) {
      setCardError({ id: course.id, message: adminErrorMessage(err) });
    } finally {
      setPendingId(null);
    }
  }

  function performArchive(course: AdminCatalogCourse) {
    setConfirmArchive(null);
    setPendingId(course.id);
    setCardError(null);
    archiveCourse(course.id, true)
      .then(async () => {
        toast("Course archived");
        await refresh();
      })
      .catch((err: unknown) => setCardError({ id: course.id, message: adminErrorMessage(err) }))
      .finally(() => setPendingId(null));
  }

  function performPermanentDelete(course: AdminCatalogCourse) {
    setConfirmDelete(null);
    setPendingId(course.id);
    setCardError(null);
    deleteCoursePermanently(course.id)
      .then(async () => {
        toast("Course permanently deleted");
        await refresh();
      })
      .catch((err: unknown) => setCardError({ id: course.id, message: adminErrorMessage(err) }))
      .finally(() => setPendingId(null));
  }

  async function moveCourse(index: number, dir: "up" | "down") {
    const target = dir === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= courses.length) return;
    const next = [...courses];
    [next[index], next[target]] = [next[target], next[index]];
    const prev = courses;
    setCourses(next);
    setReorderBusy(true);
    try {
      await reorderCourses(next.map((c) => c.id));
    } catch (err) {
      setCourses(prev);
      toast(adminErrorMessage(err, "Could not reorder courses."), "error");
    } finally {
      setReorderBusy(false);
    }
  }

  if (editorSlug) {
    return (
      <ClassroomForgeShell variant="player">
        <CourseEditorPanel
          courseSlug={editorSlug}
          onClose={() => {
            setEditorSlug(null);
            refresh();
          }}
          onChanged={refresh}
        />
      </ClassroomForgeShell>
    );
  }

  return (
    <ClassroomForgeShell>
      <div className="mx-auto w-full max-w-[1500px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="mb-7 flex flex-col gap-5 border-b border-border pb-7 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-lg border border-primary/35 bg-primary/10 px-3 py-2 text-sm font-semibold text-primary">
              <GraduationCap className="size-4" aria-hidden="true" />
              FiveM Courses
            </div>
            <h1 className="text-3xl font-semibold text-foreground sm:text-4xl">Classroom</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Build, publish, and preview the member curriculum from one workspace.
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
            <Button type="button" onClick={() => setCreateOpen(true)} className="shrink-0">
              <Plus className="size-4" aria-hidden="true" />
              Create course
            </Button>
            <label className="relative min-w-0 flex-1 lg:w-72">
              <span className="sr-only">Search courses</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} className="pl-9" placeholder="Search courses" />
            </label>
            <label>
              <span className="sr-only">Filter courses by status</span>
              <Select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as CourseStatus | "all")}>
                <option value="all">All statuses</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </Select>
            </label>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground" aria-live="polite">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading courses...
          </div>
        ) : loadError ? (
          <div className="flex flex-col items-center gap-3 py-24 text-center">
            <p className="text-sm text-destructive" role="alert">
              {loadError}
            </p>
            <Button variant="outline" size="sm" onClick={() => load()}>
              Retry
            </Button>
          </div>
        ) : courses.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-dashed border-border py-24 text-center text-sm text-muted-foreground">
            <BookOpen className="mx-auto mb-2 size-5" aria-hidden="true" />
            No courses yet. Create your first course to get started.
            <Button size="sm" className="mt-4" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              Create course
            </Button>
          </div>
        ) : visibleCourses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border py-20 text-center">
            <BookOpen className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-foreground">No courses match these filters</p>
            <Button variant="ghost" size="sm" className="mt-2" onClick={() => { setQuery(""); setStatusFilter("all"); }}>
              Clear filters
            </Button>
          </div>
        ) : (
          <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-busy={reorderBusy}>
            {visibleCourses.map((course) => {
              const index = courses.findIndex((item) => item.id === course.id);
              const status = statusOf(course);
              const busy = pendingId === course.id;
              return (
                <li key={course.id} className="group flex flex-col overflow-hidden rounded-[16px] border border-border bg-card transition-[transform,border-color] duration-150 hover:-translate-y-0.5 hover:border-primary/45">
                  <div className="relative flex flex-col">
                    <div className="absolute right-3 top-3 z-10 flex rounded-lg border border-white/15 bg-black/65 p-0.5 backdrop-blur-sm">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        disabled={reorderBusy || index === 0}
                        onClick={() => moveCourse(index, "up")}
                        aria-label={`Move ${course.title} up`}
                      >
                        <ChevronUp className="size-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        disabled={reorderBusy || index === courses.length - 1}
                        onClick={() => moveCourse(index, "down")}
                        aria-label={`Move ${course.title} down`}
                      >
                        <ChevronDown className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>

                    <button type="button" onClick={() => setEditorSlug(course.slug)} className="relative block aspect-video w-full overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <CourseThumbnail course={course} className="opacity-80 transition-transform duration-200 group-hover:scale-[1.02]" />
                      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-black/20" />
                      <span className="absolute bottom-4 left-4"><StatusBadge status={status} /></span>
                    </button>

                    <div className="flex min-w-0 flex-1 flex-col gap-2 p-5">
                      <button type="button" onClick={() => setEditorSlug(course.slug)} className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                        <span className="line-clamp-2 text-lg font-semibold text-foreground">{course.title}</span>
                      </button>
                      <p className="line-clamp-2 min-h-10 text-sm leading-5 text-muted-foreground">{course.description || "No description yet."}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {course.category ? <Badge variant="outline">{course.category}</Badge> : null}
                      <span className="text-xs text-muted-foreground">
                        {course.moduleCount} {course.moduleCount === 1 ? "module" : "modules"} · {course.totalLessons}{" "}
                        {course.totalLessons === 1 ? "lesson" : "lessons"}
                      </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border px-3 py-2.5">
                    <Button variant="outline" size="sm" onClick={() => setEditorSlug(course.slug)}>
                      Open editor
                    </Button>
                    {status === "archived" ? (
                      <>
                        <Button variant="ghost" size="sm" disabled={busy} onClick={() => restoreCourse(course)}>
                          {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
                          Restore
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          disabled={busy}
                          onClick={() => setConfirmDelete(course)}
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                          Delete
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button variant="ghost" size="sm" disabled={busy} onClick={() => togglePublish(course)}>
                          {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
                          {course.published ? "Unpublish" : "Publish"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => setConfirmArchive(course)}
                        >
                          Archive
                        </Button>
                      </>
                    )}
                  </div>

                  {cardError?.id === course.id && (
                    <p className="border-t border-border px-3 py-2 text-xs text-destructive" role="alert" aria-live="assertive">
                      {cardError.message}
                    </p>
                  )}
                </li>
              );
            })}
            <li>
              <button type="button" onClick={() => setCreateOpen(true)} className="group flex min-h-[360px] size-full flex-col items-center justify-center rounded-[16px] border border-dashed border-border bg-card/40 p-6 text-muted-foreground transition-colors hover:border-primary/60 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="grid size-14 place-items-center rounded-xl border border-border bg-card"><Plus className="size-5" aria-hidden="true" /></span>
                <span className="mt-4 text-sm font-semibold">Add course</span>
                <span className="mt-1 text-xs text-muted-foreground">Start a new draft curriculum</span>
              </button>
            </li>
          </ul>
        )}

        {/* Create course dialog */}
        <Dialog
          open={createOpen}
          onOpenChange={(open) => {
            setCreateOpen(open);
            if (!open) resetCreate();
          }}
        >
          <DialogContent data-theme="dark" className="dark max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>New course</DialogTitle>
              <DialogDescription>Courses start unpublished. Publish once a thumbnail is set.</DialogDescription>
            </DialogHeader>

            <form
              className="grid gap-3 sm:grid-cols-2"
              onSubmit={(e) => {
                e.preventDefault();
                submitCreate();
              }}
            >
              <Field label="Title" htmlFor="new-course-title" className="sm:col-span-2">
                <Input
                  id="new-course-title"
                  value={form.title}
                  onChange={(e) => {
                    const title = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      title,
                      slug: prev.slugTouched ? prev.slug : generateSlug(title),
                    }));
                    setCreateError(null);
                  }}
                  placeholder="FiveM Scripting Masterclass"
                  required
                  autoFocus
                />
              </Field>

              <Field label="Slug" htmlFor="new-course-slug" hint="Lowercase letters, numbers, and dashes.">
                <Input
                  id="new-course-slug"
                  value={form.slug}
                  onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value, slugTouched: true }))}
                  placeholder="fivem-scripting-masterclass"
                />
              </Field>

              <Field label="Access level" htmlFor="new-course-permission">
                <Select
                  id="new-course-permission"
                  value={form.permissionLevel}
                  onChange={(e) => editForm("permissionLevel", Number(e.target.value))}
                >
                  {PERMISSION_LEVELS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Category" htmlFor="new-course-category">
                <Input
                  id="new-course-category"
                  value={form.category}
                  onChange={(e) => editForm("category", e.target.value)}
                  placeholder="e.g. Scripting"
                />
              </Field>

              <Field label="Course kind" htmlFor="new-course-kind">
                <Select id="new-course-kind" value={form.kind} onChange={(e) => editForm("kind", e.target.value as CourseKind)}>
                  {COURSE_KIND_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Duration (minutes)" htmlFor="new-course-duration" hint="Blank uses lesson durations.">
                <Input
                  id="new-course-duration"
                  type="number"
                  min={0}
                  max={60000}
                  value={form.durationMinutes}
                  onChange={(e) => editForm("durationMinutes", e.target.value)}
                  placeholder="Automatic"
                />
              </Field>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Field label="Cover image URL" htmlFor="new-course-cover" hint="Paste a URL, or upload an image below.">
                  <Input
                    id="new-course-cover"
                    type="text"
                    inputMode="url"
                    value={form.coverImage}
                    onChange={(e) => editForm("coverImage", e.target.value)}
                    placeholder="https://..."
                  />
                </Field>
                <MediaPicker
                  kind="image"
                  accept="image/png,image/jpeg,image/webp"
                  maxBytes={CLASSROOM_OTHER_MAX_BYTES}
                  label="Upload cover"
                  onUploaded={(result) => editForm("coverImage", result.ref)}
                />
              </div>

              <Field label="Description" htmlFor="new-course-description" className="sm:col-span-2">
                <Textarea
                  id="new-course-description"
                  value={form.description}
                  onChange={(e) => editForm("description", e.target.value)}
                  rows={3}
                  placeholder="What learners will achieve in this course..."
                />
              </Field>
            </form>

            {createError && (
              <p className="text-xs text-destructive" role="alert" aria-live="assertive">
                {createError}
              </p>
            )}

            <DialogFooter>
              <Button variant="ghost" onClick={() => setCreateOpen(false)} disabled={creating}>
                Cancel
              </Button>
              <Button type="button" onClick={submitCreate} disabled={creating}>
                {creating && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
                Create course
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          open={confirmArchive !== null}
          title="Archive course"
          message={
            confirmArchive
              ? `Archive "${confirmArchive.title}"? It will be unpublished and hidden from members until restored.`
              : ""
          }
          confirmLabel="Archive"
          variant="danger"
          onConfirm={() => confirmArchive && performArchive(confirmArchive)}
          onCancel={() => setConfirmArchive(null)}
        />
        <ConfirmDialog
          open={confirmDelete !== null}
          title="Permanently delete course"
          message={
            confirmDelete
              ? `Permanently delete "${confirmDelete.title}" and all of its chapters, lessons, quizzes, and progress? This cannot be undone.`
              : ""
          }
          confirmLabel="Delete permanently"
          variant="danger"
          onConfirm={() => confirmDelete && performPermanentDelete(confirmDelete)}
          onCancel={() => setConfirmDelete(null)}
        />
      </div>
    </ClassroomForgeShell>
  );
}

function StatusBadge({ status }: { status: CourseStatus }): ReactElement {
  if (status === "published") return <Badge variant="default">Published</Badge>;
  if (status === "archived") return <Badge variant="outline">Archived</Badge>;
  return <Badge variant="secondary">Draft</Badge>;
}

