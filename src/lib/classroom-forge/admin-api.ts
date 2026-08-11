/**
 * Typed write client for the Phase 5a classroom admin API (Kishi-only). Every
 * function here wraps exactly one gated route under `/api/classroom/admin/*`;
 * the CMS client component calls THESE, never raw `fetch`, so endpoint paths and
 * payload shapes live in one place.
 *
 * Reads reuse the existing catalog/course endpoints (`GET /api/courses`,
 * `GET /api/courses/[slug]`) via `CLASSROOM_API` — for an admin session those
 * return the full admin-visible set (unpublished + archived) plus, for the
 * single-course read, every editable lesson field (only quiz answers are
 * stripped server-side).
 *
 * Error model mirrors `ClassroomApiError` (resource + HTTP status) but ALSO
 * carries the server's `error` message so the UI can surface it inline — the
 * publish route's 400 "usable thumbnail required" gate depends on this.
 */

import { CLASSROOM_API } from "./data";

/** Course authoring kind (server enum: `courseKind`). */
export type CourseKind = "video" | "written";
/** Lesson authoring kind (server enum: `lessonKind`). */
export type LessonKind = "video" | "reference" | "written";
/** Lesson content presentation (server enum: `contentType`). */
export type LessonContentType = "video" | "embed" | "text" | "pdf" | "quiz" | "code";

/** Thrown on a non-2xx admin API response; carries status + the server message. */
export class ClassroomAdminApiError extends Error {
  readonly status: number;
  readonly resource: string;
  constructor(resource: string, status: number, message: string) {
    super(message || `classroom admin ${resource} request failed (${status})`);
    this.name = "ClassroomAdminApiError";
    this.resource = resource;
    this.status = status;
  }
}

/** Human-readable message for a failed admin call (falls back for network errors). */
export function adminErrorMessage(
  err: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (err instanceof ClassroomAdminApiError) return err.message;
  return fallback;
}

/** Admin-visible course row from `GET /api/courses` (includes archive state). */
export interface AdminCatalogLesson {
  id: string;
  title: string;
  position: number;
  published: boolean;
  contentType: string;
  durationSeconds: number | null;
  videoUrl: string | null;
  videoAssetId: string | null;
  embedUrl: string | null;
  pdfUrl: string | null;
  attachmentsJson: string;
}

export interface AdminCatalogModule {
  id: string;
  title: string;
  position: number;
  lessons: AdminCatalogLesson[];
}

export interface AdminCatalogCourse {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  kind: string;
  category: string | null;
  level: string | null;
  permissionLevel: number;
  durationSeconds: number;
  published: boolean;
  hidden: boolean;
  /** ISO timestamp when soft-archived, else null. Drives the "Archived" badge. */
  archivedAt: string | null;
  position: number;
  modules: AdminCatalogModule[];
  totalLessons: number;
  moduleCount: number;
}

/** Full lesson shape from `GET /api/courses/[slug]` (quiz answers already stripped). */
export interface AdminLesson {
  id: string;
  title: string;
  position: number;
  published: boolean;
  kind: string;
  contentType: string;
  videoUrl: string | null;
  embedUrl: string | null;
  pdfUrl: string | null;
  codeLanguage: string;
  codeContent: string;
  /** R2-backed MediaAsset id for a locally uploaded MP4/webm (Phase 4); null = external only. */
  videoAssetId: string | null;
  richText: string;
  transcript: string;
  attachmentsJson: string;
  thumbnail: string | null;
  /** Structured content blocks (Summary/SOP callouts, imported rich blocks, etc). */
  blocksJson: string;
  /** Multi-language timestamped transcript JSON: {"EN":[{t,text}],...}. */
  transcriptsJson?: string;
  /** Lesson duration in seconds, shown on catalog cards. */
  durationSeconds?: number | null;
  /** Server-derived: this lesson has an authored quiz (drives the QuizBuilder seam). */
  hasQuiz?: boolean;
}

export interface AdminModule {
  id: string;
  title: string;
  position: number;
  lessons: AdminLesson[];
}

export interface AdminCourse {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  category: string | null;
  level: string | null;
  permissionLevel: number;
  durationSeconds: number;
  kind: string;
  published: boolean;
  archivedAt: string | null;
  /** Raw DB JSON string of tags (e.g. `["Lua","Beginner"]`); parse with `parseTags`. */
  tags?: string;
  /** Catalog ribbon text (e.g. "NEW"); "" = none. */
  badge?: string;
  modules: AdminModule[];
}

/** Scalar course record returned by the create/update/publish/archive routes. */
export interface AdminCourseRecord {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  category: string;
  level: string;
  permissionLevel: number;
  durationSeconds: number;
  kind: string;
  published: boolean;
  archivedAt: string | null;
  position: number;
  /** Catalog ribbon text (e.g. "NEW"); "" = none. */
  badge: string;
}

export interface AdminModuleRecord {
  id: string;
  courseId: string;
  title: string;
  position: number;
}

export interface AdminLessonRecord {
  id: string;
  moduleId: string;
  title: string;
  position: number;
  published: boolean;
  contentType?: string;
}

/** Endpoint paths — single source of truth so components never hardcode them. */
const ADMIN_API = {
  courses: "/api/classroom/admin/courses",
  coursesPublish: "/api/classroom/admin/courses/publish",
  coursesArchive: "/api/classroom/admin/courses/status",
  coursesReorder: "/api/classroom/admin/courses/reorder",
  modules: "/api/classroom/admin/modules",
  modulesReorder: "/api/classroom/admin/modules/reorder",
  lessons: "/api/classroom/admin/lessons",
  lessonsReorder: "/api/classroom/admin/lessons/reorder",
  lessonsQuiz: "/api/classroom/admin/lessons/quiz",
} as const;

/**
 * The ONLY canonical reference form for a private classroom MediaAsset. The
 * access-gated serve route (`/api/classroom/media/[assetId]`) matches a lesson's
 * `pdfUrl` (and `videoAssetId`) against EXACTLY this string — never store a
 * public/guessable URL for private media, or the gate cannot resolve it.
 */
export function classroomMediaRef(assetId: string): string {
  return `/api/classroom/media/${assetId}`;
}

/** Minimal MediaAsset shape returned by the media confirm/upload routes. */
export interface ClassroomMediaAsset {
  id: string;
  kind: string;
  mimeType: string;
  sizeBytes: number;
  originalName: string | null;
}

async function readError(res: Response): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof (data as { error: unknown }).error === "string"
    ) {
      return (data as { error: string }).error;
    }
  } catch {
    /* non-JSON body — fall through to the generic message */
  }
  return "";
}

async function apiFetch<T>(resource: string, url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: "same-origin", ...init });
  if (!res.ok) {
    throw new ClassroomAdminApiError(resource, res.status, await readError(res));
  }
  return (await res.json()) as T;
}

function jsonInit(method: "POST" | "PATCH" | "PUT", body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

/* ── Reads (reuse the existing catalog/course endpoints) ─────────────────── */

export async function fetchAdminCatalog(signal?: AbortSignal): Promise<AdminCatalogCourse[]> {
  return apiFetch<AdminCatalogCourse[]>("catalog", CLASSROOM_API.catalog, {
    signal,
    credentials: "same-origin",
  });
}

export async function fetchAdminCourse(slug: string, signal?: AbortSignal): Promise<AdminCourse> {
  return apiFetch<AdminCourse>("course", CLASSROOM_API.course(slug), {
    signal,
    credentials: "same-origin",
  });
}

/* ── Course mutations ────────────────────────────────────────────────────── */

export interface CreateCourseInput {
  title: string;
  slug: string;
  description?: string;
  coverImage?: string;
  category?: string;
  level?: string;
  permissionLevel?: number;
  kind?: CourseKind;
  durationSeconds?: number;
  /** Free-form catalog tags (<=12, each <=40 chars); persisted as a JSON string. */
  tags?: string[];
}

export async function createCourse(input: CreateCourseInput): Promise<AdminCourseRecord> {
  return apiFetch<AdminCourseRecord>("course.create", ADMIN_API.courses, jsonInit("POST", input));
}

export interface UpdateCourseInput {
  courseId: string;
  title?: string;
  description?: string;
  coverImage?: string | null;
  category?: string;
  level?: string;
  permissionLevel?: number;
  kind?: CourseKind;
  durationSeconds?: number;
  /** Free-form catalog tags (<=12, each <=40 chars); persisted as a JSON string. */
  tags?: string[];
  /** Catalog ribbon text (e.g. "NEW"); <=40 chars. */
  badge?: string;
}

export async function updateCourse(input: UpdateCourseInput): Promise<AdminCourseRecord> {
  return apiFetch<AdminCourseRecord>("course.update", ADMIN_API.courses, jsonInit("PATCH", input));
}

export async function publishCourse(courseId: string, published: boolean): Promise<AdminCourseRecord> {
  return apiFetch<AdminCourseRecord>(
    "course.publish",
    ADMIN_API.coursesPublish,
    jsonInit("POST", { courseId, published }),
  );
}

export async function archiveCourse(courseId: string, archived: boolean): Promise<AdminCourseRecord> {
  return apiFetch<AdminCourseRecord>(
    "course.archive",
    ADMIN_API.coursesArchive,
    jsonInit("POST", { courseId, archived }),
  );
}

export async function reorderCourses(orderedIds: string[]): Promise<void> {
  await apiFetch<{ success: boolean }>(
    "course.reorder",
    ADMIN_API.coursesReorder,
    jsonInit("POST", { orderedIds }),
  );
}

/* ── Module mutations ────────────────────────────────────────────────────── */

export async function createModule(courseId: string, title: string): Promise<AdminModuleRecord> {
  return apiFetch<AdminModuleRecord>(
    "module.create",
    ADMIN_API.modules,
    jsonInit("POST", { courseId, title }),
  );
}

export async function updateModule(id: string, title: string): Promise<AdminModuleRecord> {
  return apiFetch<AdminModuleRecord>(
    "module.update",
    ADMIN_API.modules,
    jsonInit("PATCH", { id, title }),
  );
}

export async function deleteModule(id: string): Promise<void> {
  await apiFetch<{ success: boolean }>("module.delete", `${ADMIN_API.modules}?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function reorderModules(orderedIds: string[]): Promise<void> {
  await apiFetch<{ success: boolean }>(
    "module.reorder",
    ADMIN_API.modulesReorder,
    jsonInit("POST", { orderedIds }),
  );
}

/* ── Lesson mutations ────────────────────────────────────────────────────── */

/** Editable lesson fields shared by create + update (matches the route schema). */
export interface LessonFieldsInput {
  title?: string;
  published?: boolean;
  richText?: string;
  kind?: LessonKind;
  contentType?: LessonContentType;
  videoUrl?: string | null;
  embedUrl?: string | null;
  pdfUrl?: string | null;
  codeLanguage?: string;
  codeContent?: string;
  /** R2-backed MediaAsset id set by the video MediaPicker; null clears it. */
  videoAssetId?: string | null;
  thumbnail?: string | null;
  attachmentsJson?: string;
  blocksJson?: string;
  transcript?: string;
  transcriptsJson?: string;
  durationSeconds?: number | null;
}

export type CreateLessonInput = { moduleId: string; title: string } & LessonFieldsInput;
export type UpdateLessonInput = { id: string } & LessonFieldsInput;

export async function createLesson(input: CreateLessonInput): Promise<AdminLessonRecord> {
  return apiFetch<AdminLessonRecord>("lesson.create", ADMIN_API.lessons, jsonInit("POST", input));
}

export async function updateLesson(input: UpdateLessonInput): Promise<AdminLessonRecord> {
  return apiFetch<AdminLessonRecord>("lesson.update", ADMIN_API.lessons, jsonInit("PATCH", input));
}

export async function deleteLesson(id: string): Promise<void> {
  await apiFetch<{ success: boolean }>("lesson.delete", `${ADMIN_API.lessons}?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function deleteCoursePermanently(courseId: string): Promise<void> {
  await apiFetch<{ success: boolean }>(
    "course.delete",
    `${ADMIN_API.courses}?courseId=${encodeURIComponent(courseId)}&hard=true`,
    { method: "DELETE" },
  );
}

export async function duplicateLesson(id: string): Promise<AdminLessonRecord> {
  return apiFetch<AdminLessonRecord>("lesson.duplicate", ADMIN_API.lessons, jsonInit("POST", { duplicateId: id }));
}

export async function reorderLessons(orderedIds: string[]): Promise<void> {
  await apiFetch<{ success: boolean }>(
    "lesson.reorder",
    ADMIN_API.lessonsReorder,
    jsonInit("POST", { orderedIds }),
  );
}

/* ── Quiz (the only writer of the answer key) ────────────────────────────── */

/** One quiz question, INCLUDING the `correct` answer key (admin-only). */
export interface QuizQuestionInput {
  id: string;
  q: string;
  choices: string[];
  correct: number;
  explanation?: string;
}

/** Full quiz payload written to `Lesson.quizJson` by the admin builder. */
export interface QuizInput {
  passPercentage: number;
  questions: QuizQuestionInput[];
}

/**
 * Load a lesson's FULL quiz (incl. the `correct` key + explanations) for editing.
 * Kishi-gated server-side; returns null when the lesson has no authored quiz.
 * NEVER call this on a student path — the answer key must not reach learners.
 */
export async function fetchLessonQuiz(
  lessonId: string,
  signal?: AbortSignal,
): Promise<QuizInput | null> {
  const data = await apiFetch<{ quiz: QuizInput | null }>(
    "lesson.quiz.get",
    `${ADMIN_API.lessonsQuiz}?lessonId=${encodeURIComponent(lessonId)}`,
    { signal, credentials: "same-origin" },
  );
  return data.quiz;
}

/** Persist the full quiz for a lesson. This is the ONLY writer of `correct`. */
export async function saveLessonQuiz(lessonId: string, quiz: QuizInput): Promise<void> {
  await apiFetch<{ success: boolean }>(
    "lesson.quiz.save",
    ADMIN_API.lessonsQuiz,
    jsonInit("PUT", { lessonId, quiz }),
  );
}

