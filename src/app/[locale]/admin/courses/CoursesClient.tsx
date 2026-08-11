"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import type { ReactNode } from "react";
import {
  BookOpen,
  ImageIcon,
  ChevronDown,
  ChevronRight,
  Video,
  Globe,
  FileText,
  Trash2,
  Plus,
  Upload,
  X,
} from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { LoadingState } from "@/components/ui/LoadingState";
import { PageHeader } from "../_ui/ui";
import { CrmCards, type CardSpec } from "../_ui/CrmCards";
import { CrmModal, CrmField, CrmInput, CrmSelect, CrmTextarea, Toggle } from "../_ui/CrmModal";

interface Lesson {
  id: string;
  title: string;
  position: number;
  contentType: string;
  videoUrl: string | null;
  embedUrl: string | null;
  richText: string;
}

interface Module {
  id: string;
  title: string;
  position: number;
  lessons: Lesson[];
}

interface Course {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  permissionLevel: number;
  position: number;
  published: boolean;
  modules: Module[];
}

function lessonIcon(contentType: string): ReactNode {
  const cls = "h-3.5 w-3.5";
  if (contentType === "video") return <Video className={cls} aria-hidden="true" />;
  if (contentType === "embed") return <Globe className={cls} aria-hidden="true" />;
  return <FileText className={cls} aria-hidden="true" />;
}

export default function CoursesAdminPage() {
  const { toast } = useToast();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [expandedCourse, setExpandedCourse] = useState<string | null>(null);
  const [expandedModule, setExpandedModule] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  // New course form
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [courseTitle, setCourseTitle] = useState("");
  const [courseSlug, setCourseSlug] = useState("");
  const [courseDesc, setCourseDesc] = useState("");
  const [courseLevel, setCourseLevel] = useState(1);
  const [coursePublished, setCoursePublished] = useState(false);
  const [courseCoverImage, setCourseCoverImage] = useState("");
  /** Local blob URL shown in the modal; courseCoverImage is what gets saved. */
  const [coverPreview, setCoverPreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // New module form
  const [addingModuleTo, setAddingModuleTo] = useState<string | null>(null);
  const [moduleTitle, setModuleTitle] = useState("");

  // New lesson form
  const [addingLessonTo, setAddingLessonTo] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonType, setLessonType] = useState("video");
  const [lessonVideoUrl, setLessonVideoUrl] = useState("");
  const [lessonEmbedUrl, setLessonEmbedUrl] = useState("");
  const [lessonRichText, setLessonRichText] = useState("");

  // Editing lesson
  const [editingLesson, setEditingLesson] = useState<string | null>(null);
  const [editLessonTitle, setEditLessonTitle] = useState("");
  const [editLessonType, setEditLessonType] = useState("video");
  const [editLessonVideoUrl, setEditLessonVideoUrl] = useState("");
  const [editLessonEmbedUrl, setEditLessonEmbedUrl] = useState("");
  const [editLessonRichText, setEditLessonRichText] = useState("");

  // Edit cover image for existing course
  const [editingCoverFor, setEditingCoverFor] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const editCoverInputRef = useRef<HTMLInputElement>(null);

  const fetchCourses = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/courses");
      if (!res.ok) throw new Error("Failed to load courses");
      setCourses(await res.json());
      setFetchError(null);
    } catch {
      setFetchError("Failed to load courses. Please refresh.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  function generateSlug(title: string) {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function resetCourseForm() {
    setCourseTitle("");
    setCourseSlug("");
    setCourseDesc("");
    setCourseLevel(1);
    setCoursePublished(false);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverPreview("");
    setCourseCoverImage("");
    setShowCourseForm(false);
    setFormError(null);
  }

  async function uploadFile(file: File): Promise<string | null> {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: formData });
    if (res.ok) {
      const data = await res.json();
      return data.url;
    }
    return null;
  }

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Instant local preview: the thumbnail must never depend on the upload
    // round-trip (a transient optimizer/CDN hiccup used to render a broken
    // image even though the file stored fine). The server URL is only what
    // gets SAVED; the preview is the local blob.
    const local = URL.createObjectURL(file);
    setCoverPreview(local);
    setUploading(true);
    const url = await uploadFile(file);
    if (url) {
      setCourseCoverImage(url);
    } else {
      URL.revokeObjectURL(local);
      setCoverPreview("");
      toast("Cover upload failed", "error");
    }
    setUploading(false);
  }

  async function handleEditCoverUpload(e: React.ChangeEvent<HTMLInputElement>, courseId: string) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    const url = await uploadFile(file);
    if (url) {
      await fetch(`/api/admin/courses/${courseId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverImage: url }),
      });
      fetchCourses();
    }
    setUploadingCover(false);
    setEditingCoverFor(null);
  }

  async function createCourse() {
    if (!courseTitle) {
      setFormError("A course title is required.");
      return;
    }
    setSaving(true);
    setFormError(null);
    const res = await fetch("/api/admin/courses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: courseTitle,
        slug: courseSlug || generateSlug(courseTitle),
        description: courseDesc,
        permissionLevel: courseLevel,
        published: coursePublished,
        coverImage: courseCoverImage || null,
      }),
    });
    setSaving(false);
    if (res.ok) {
      resetCourseForm();
      fetchCourses();
      toast("Course created successfully");
    } else {
      setFormError("Failed to create course");
      toast("Failed to create course", "error");
    }
  }

  async function togglePublished(course: Course) {
    await fetch(`/api/admin/courses/${course.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !course.published }),
    });
    fetchCourses();
    toast(course.published ? "Course unpublished" : "Course published");
  }

  function deleteCourse(id: string) {
    setConfirmAction({
      title: "Delete Course",
      message: "This will permanently delete the course and all its modules/lessons. This cannot be undone.",
      onConfirm: async () => {
        await fetch(`/api/admin/courses/${id}`, { method: "DELETE" });
        fetchCourses();
        setConfirmAction(null);
        toast("Course deleted");
      },
    });
  }

  async function createModule(e: React.FormEvent, courseId: string) {
    e.preventDefault();
    const res = await fetch("/api/admin/modules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ courseId, title: moduleTitle }),
    });
    if (res.ok) {
      setModuleTitle("");
      setAddingModuleTo(null);
      fetchCourses();
      toast("Module added");
    }
  }

  function deleteModule(id: string) {
    setConfirmAction({
      title: "Delete Module",
      message: "This will delete the module and all its lessons.",
      onConfirm: async () => {
        await fetch(`/api/admin/modules?id=${id}`, { method: "DELETE" });
        fetchCourses();
        setConfirmAction(null);
        toast("Module deleted");
      },
    });
  }

  async function createLesson(e: React.FormEvent, moduleId: string) {
    e.preventDefault();
    const res = await fetch("/api/admin/lessons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        moduleId,
        title: lessonTitle,
        contentType: lessonType,
        videoUrl: lessonVideoUrl || null,
        embedUrl: lessonEmbedUrl || null,
        richText: lessonRichText || "",
      }),
    });
    if (res.ok) {
      setLessonTitle("");
      setLessonType("video");
      setLessonVideoUrl("");
      setLessonEmbedUrl("");
      setLessonRichText("");
      setAddingLessonTo(null);
      fetchCourses();
      toast("Lesson added");
    }
  }

  async function updateLesson(e: React.FormEvent, lessonId: string) {
    e.preventDefault();
    await fetch("/api/admin/lessons", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: lessonId,
        title: editLessonTitle,
        contentType: editLessonType,
        videoUrl: editLessonVideoUrl || null,
        embedUrl: editLessonEmbedUrl || null,
        richText: editLessonRichText || "",
      }),
    });
    setEditingLesson(null);
    fetchCourses();
    toast("Lesson updated");
  }

  function deleteLesson(id: string) {
    setConfirmAction({
      title: "Delete Lesson",
      message: "This will permanently delete this lesson.",
      onConfirm: async () => {
        await fetch(`/api/admin/lessons?id=${id}`, { method: "DELETE" });
        fetchCourses();
        setConfirmAction(null);
        toast("Lesson deleted");
      },
    });
  }

  function startEditLesson(lesson: Lesson) {
    setEditingLesson(lesson.id);
    setEditLessonTitle(lesson.title);
    setEditLessonType(lesson.contentType);
    setEditLessonVideoUrl(lesson.videoUrl || "");
    setEditLessonEmbedUrl(lesson.embedUrl || "");
    setEditLessonRichText(lesson.richText || "");
  }

  // Labels = the lowest membership tier whose permissionLevel meets the
  // requirement (Builder=2, Elite=3, Enterprise=5 per prisma/seed.ts).
  const levelLabels: Record<number, string> = {
    0: "Free",
    1: "Builder",
    2: "Builder",
    3: "Elite",
    4: "Enterprise",
    5: "Enterprise",
  };

  if (loading) {
    return <LoadingState label="Loading courses..." />;
  }

  if (fetchError) {
    return (
      <div className="cos-empty">
        <div className="ic" aria-hidden="true">
          <BookOpen className="h-5 w-5" style={{ color: "var(--destructive)" }} />
        </div>
        <p style={{ color: "var(--destructive)" }}>{fetchError}</p>
        <button onClick={() => fetchCourses()} className="cos-btn">
          Retry
        </button>
      </div>
    );
  }

  // Shared lesson editor body — built on the CrmField kit so create + edit
  // share one design-grade form. Neutral surfaces, accent only on the CTA.
  const lessonForm = (
    isEdit: boolean,
    onSubmit: (e: React.FormEvent) => void,
    onCancel: () => void,
  ) => {
    const type = isEdit ? editLessonType : lessonType;
    const setType = isEdit ? setEditLessonType : setLessonType;
    const title = isEdit ? editLessonTitle : lessonTitle;
    const setTitle = isEdit ? setEditLessonTitle : setLessonTitle;
    const videoUrl = isEdit ? editLessonVideoUrl : lessonVideoUrl;
    const setVideoUrl = isEdit ? setEditLessonVideoUrl : setLessonVideoUrl;
    const embedUrl = isEdit ? editLessonEmbedUrl : lessonEmbedUrl;
    const setEmbedUrl = isEdit ? setEditLessonEmbedUrl : setLessonEmbedUrl;
    const richText = isEdit ? editLessonRichText : lessonRichText;
    const setRichText = isEdit ? setEditLessonRichText : setLessonRichText;
    const idp = isEdit ? "edit" : "new";
    return (
      <form
        onSubmit={onSubmit}
        style={{
          background: "var(--c-surface-2)",
          border: "1px solid var(--c-border)",
          borderRadius: 12,
          padding: 16,
        }}
      >
        <div className="crmx-modal-grid">
          <CrmField label="Lesson title" htmlFor={`${idp}-lesson-title`} full>
            <CrmInput
              id={`${idp}-lesson-title`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Introduction to scripting"
              required
              autoFocus
            />
          </CrmField>
          <CrmField label="Type" htmlFor={`${idp}-lesson-type`} full={type === "text"}>
            <CrmSelect id={`${idp}-lesson-type`} value={type} onChange={(e) => setType(e.target.value)}>
              <option value="video">Video (YouTube/Loom)</option>
              <option value="embed">Website Embed</option>
              <option value="text">Rich Text</option>
            </CrmSelect>
          </CrmField>
          {type === "video" && (
            <CrmField label="Video URL" htmlFor={`${idp}-lesson-video`}>
              <CrmInput
                id={`${idp}-lesson-video`}
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="YouTube or Loom URL"
              />
            </CrmField>
          )}
          {type === "embed" && (
            <CrmField label="Embed URL" htmlFor={`${idp}-lesson-embed`}>
              <CrmInput
                id={`${idp}-lesson-embed`}
                type="url"
                value={embedUrl}
                onChange={(e) => setEmbedUrl(e.target.value)}
                placeholder="Website URL to embed"
              />
            </CrmField>
          )}
          <CrmField label="Rich text / notes" htmlFor={`${idp}-lesson-rich`} hint="HTML supported" full>
            <CrmTextarea
              id={`${idp}-lesson-rich`}
              value={richText}
              onChange={(e) => setRichText(e.target.value)}
              placeholder="Lesson notes, transcript, or supporting content…"
              rows={4}
            />
          </CrmField>
        </div>
        <div style={{ display: "flex", gap: 9, marginTop: 14 }}>
          <button type="submit" className="cos-btn primary xs">
            {isEdit ? "Save lesson" : "Add lesson"}
          </button>
          <button type="button" onClick={onCancel} className="cos-btn xs">
            Cancel
          </button>
        </div>
      </form>
    );
  };

  // The nested module/lesson editor — a design-grade panel rendered below
  // the cards grid. Each module is a bordered block; lessons are neutral rows.
  const courseEditor = (course: Course) => (
    <div className="crmx-card">
      <div className="crmx-card-head">
        <div>
          <div className="crmx-card-title">{course.title}</div>
          <div className="crmx-card-sub">
            {course.modules.length} {course.modules.length === 1 ? "module" : "modules"} ·{" "}
            {course.modules.reduce((acc, m) => acc + m.lessons.length, 0)} lessons
          </div>
        </div>
        <button type="button" className="cos-btn xs" onClick={() => setExpandedCourse(null)}>
          Close editor
        </button>
      </div>

      <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
        {course.modules.length === 0 && addingModuleTo !== course.id && (
          <p style={{ fontSize: 12.5, color: "var(--c-muted)", padding: "4px 0" }}>
            No modules yet. Add your first module to start building this course.
          </p>
        )}

        {course.modules.map((mod) => {
          const open = expandedModule === mod.id;
          return (
            <div
              key={mod.id}
              style={{
                background: "var(--c-surface-2)",
                border: "1px solid var(--c-border)",
                borderRadius: 12,
                overflow: "hidden",
              }}
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() => setExpandedModule(open ? null : mod.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setExpandedModule(open ? null : mod.id);
                  }
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "12px 14px",
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                  <span style={{ color: "var(--c-muted)", display: "grid", placeItems: "center" }} aria-hidden="true">
                    {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 600 }}>{mod.title}</span>
                  <span className="crmx-tag">{mod.lessons.length} lessons</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteModule(mod.id);
                  }}
                  className="cos-btn ghost icon xs"
                  title="Delete module"
                  aria-label="Delete module"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              {open && (
                <div
                  style={{
                    borderTop: "1px solid var(--c-border)",
                    padding: 14,
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  {mod.lessons.map((lesson) => (
                    <div key={lesson.id}>
                      {editingLesson === lesson.id ? (
                        lessonForm(true, (e) => updateLesson(e, lesson.id), () => setEditingLesson(null))
                      ) : (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 12,
                            padding: "10px 12px",
                            background: "var(--c-surface)",
                            border: "1px solid var(--c-border)",
                            borderRadius: 10,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                            <span style={{ color: "var(--c-muted)", display: "grid", placeItems: "center" }} aria-hidden="true">
                              {lessonIcon(lesson.contentType)}
                            </span>
                            <span style={{ fontSize: 12.5, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {lesson.title}
                            </span>
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flex: "none" }}>
                            <button type="button" onClick={() => startEditLesson(lesson)} className="cos-btn ghost xs">
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteLesson(lesson.id)}
                              className="cos-btn ghost icon xs"
                              title="Delete lesson"
                              aria-label="Delete lesson"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {addingLessonTo === mod.id ? (
                    lessonForm(false, (e) => createLesson(e, mod.id), () => setAddingLessonTo(null))
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingLessonTo(mod.id)}
                      className="cos-btn ghost xs"
                      style={{ alignSelf: "flex-start" }}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add lesson
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {addingModuleTo === course.id ? (
          <form
            onSubmit={(e) => createModule(e, course.id)}
            style={{ display: "flex", gap: 9 }}
          >
            <CrmInput
              value={moduleTitle}
              onChange={(e) => setModuleTitle(e.target.value)}
              placeholder="Module title"
              required
              autoFocus
              style={{ flex: 1 }}
            />
            <button type="submit" className="cos-btn primary">
              Add
            </button>
            <button type="button" onClick={() => setAddingModuleTo(null)} className="cos-btn">
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAddingModuleTo(course.id)}
            className="cos-btn primary"
            style={{ alignSelf: "flex-start" }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add module
          </button>
        )}
      </div>
    </div>
  );

  const items: CardSpec[] = courses.map((course) => {
    const lessonCount = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
    const open = expandedCourse === course.id;
    return {
      id: course.id,
      icon: course.coverImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={course.coverImage} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 12 }} />
      ) : (
        <BookOpen className="h-5 w-5" aria-hidden="true" />
      ),
      title: course.title,
      sub: `/${course.slug}`,
      status: course.published
        ? { label: "Published", tone: "ok" as const }
        : { label: "Draft", tone: "default" as const },
      stats: [
        { label: "Modules", value: String(course.modules.length) },
        { label: "Lessons", value: String(lessonCount) },
        { label: "Level", value: `${course.permissionLevel} · ${levelLabels[course.permissionLevel]}` },
      ],
      cta: {
        label: open ? "Close" : "Edit",
        onClick: () => setExpandedCourse(open ? null : course.id),
      },
      footerExtra: (
        <>
          <button
            type="button"
            onClick={() => togglePublished(course)}
            className="cos-btn ghost xs"
            title={course.published ? "Unpublish course" : "Publish course"}
          >
            {course.published ? "Unpublish" : "Publish"}
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingCoverFor(course.id);
              setTimeout(() => editCoverInputRef.current?.click(), 50);
            }}
            className="cos-btn ghost icon xs"
            title="Change cover image"
            aria-label="Change cover image"
          >
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => deleteCourse(course.id)} className="cos-btn danger xs">
            Delete
          </button>
        </>
      ),
    };
  });

  const openCourse = courses.find((c) => c.id === expandedCourse) ?? null;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<BookOpen className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Courses"
        sub={`${courses.length} ${courses.length === 1 ? "course" : "courses"} in the library`}
        actions={
          <button
            type="button"
            onClick={() => {
              resetCourseForm();
              setShowCourseForm(true);
            }}
            className="cos-btn primary"
          >
            New Course
          </button>
        }
      />

      {/* New Course modal */}
      <CrmModal
        open={showCourseForm}
        title="New course"
        sub="Add a new course to your library"
        onClose={resetCourseForm}
        onSubmit={createCourse}
        submitLabel="Create course"
        submitting={saving}
        error={formError}
        wide
      >
        <div className="crmx-modal-grid">
          {/* Cover image upload + preview */}
          <CrmField label="Cover image" hint="JPG, PNG, WebP or GIF · max 5MB · 800×450 (16:9)" full>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
              {coverPreview || courseCoverImage ? (
                <div
                  style={{
                    position: "relative",
                    width: 192,
                    aspectRatio: "16 / 9",
                    borderRadius: 12,
                    overflow: "hidden",
                    border: "1px solid var(--c-border)",
                  }}
                >
                  {/* Plain img on purpose: a 192px admin-only preview gains
                      nothing from the optimizer and must not break with it. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverPreview || courseCoverImage}
                    alt="Cover preview"
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (coverPreview) URL.revokeObjectURL(coverPreview);
                      setCoverPreview("");
                      setCourseCoverImage("");
                    }}
                    className="cos-btn icon xs"
                    aria-label="Remove cover image"
                    style={{ position: "absolute", top: 6, right: 6 }}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  style={{
                    width: 192,
                    aspectRatio: "16 / 9",
                    borderRadius: 12,
                    border: "1px dashed var(--c-border-2)",
                    background: "var(--c-surface-2)",
                    color: "var(--c-muted)",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    cursor: "pointer",
                  }}
                >
                  {uploading ? (
                    <span style={{ fontSize: 12 }}>Uploading…</span>
                  ) : (
                    <>
                      <Upload className="h-5 w-5" aria-hidden="true" />
                      <span style={{ fontSize: 12 }}>Upload image</span>
                    </>
                  )}
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleCoverUpload}
                className="hidden"
              />
            </div>
          </CrmField>

          <CrmField label="Title" htmlFor="course-title" full>
            <CrmInput
              id="course-title"
              value={courseTitle}
              onChange={(e) => {
                setCourseTitle(e.target.value);
                if (!courseSlug) setCourseSlug(generateSlug(e.target.value));
              }}
              placeholder="FiveM Scripting Masterclass"
              required
              autoFocus
            />
          </CrmField>

          <CrmField label="Slug" htmlFor="course-slug">
            <CrmInput
              id="course-slug"
              value={courseSlug}
              onChange={(e) => setCourseSlug(e.target.value)}
              placeholder="auto-generated-from-title"
            />
          </CrmField>

          <CrmField label="Permission level" htmlFor="course-permission-level">
            <CrmSelect
              id="course-permission-level"
              value={courseLevel}
              onChange={(e) => setCourseLevel(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  Level {n} · {levelLabels[n]}
                </option>
              ))}
            </CrmSelect>
          </CrmField>

          <CrmField label="Description" htmlFor="course-description" full>
            <CrmTextarea
              id="course-description"
              value={courseDesc}
              onChange={(e) => setCourseDesc(e.target.value)}
              rows={3}
              placeholder="What learners will achieve in this course…"
            />
          </CrmField>

          <div className="full">
            <div className="crmx-checkrow">
              <div className="body">
                <div className="t">Published</div>
                <div className="s">Make this course visible to eligible members</div>
              </div>
              <Toggle on={coursePublished} onClick={() => setCoursePublished(!coursePublished)} label="Published" />
            </div>
          </div>
        </div>
      </CrmModal>

      {/* Course cards */}
      <CrmCards
        items={items}
        empty={
          <>
            <BookOpen className="h-5 w-5 mx-auto mb-2" aria-hidden="true" />
            No courses yet. Create your first course above.
          </>
        }
      />

      {/* Expanded course: module/lesson editor */}
      {openCourse && courseEditor(openCourse)}

      {/* Hidden file input for editing cover on existing courses */}
      <input
        ref={editCoverInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(e) => {
          if (editingCoverFor) handleEditCoverUpload(e, editingCoverFor);
        }}
        className="hidden"
      />
      {uploadingCover && (
        <div className="cos-modal-wrap">
          <div className="cos-panel px-8 py-6 text-sm t2">Uploading cover image...</div>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.title ?? ""}
        message={confirmAction?.message ?? ""}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => confirmAction?.onConfirm()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}

