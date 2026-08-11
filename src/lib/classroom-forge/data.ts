import type { Course } from "@/app/[locale]/classroom/[slug]/course-viewer/types";

/**
 * Typed read client for the reskinned classroom. Reuses the EXISTING course APIs
 * (no new endpoints, no data migration) — `GET /api/courses` (catalog with per-
 * course progress + lock flags) and `GET /api/courses/[slug]` (full course, quiz
 * answers already stripped server-side to `hasQuiz`). Endpoint paths live here as
 * the single source of truth so components never hardcode them.
 *
 * Progress/quiz MUTATION wrappers are added in Phase 3 (student progress wiring),
 * grounded against `/api/progress`, `/api/user/lesson-view`, `/api/lessons/[id]/quiz`.
 */

export const CLASSROOM_API = {
  catalog: "/api/courses",
  course: (slug: string): string => `/api/courses/${encodeURIComponent(slug)}`,
  resume: "/api/user/resume",
} as const;

/** The learner's most recently viewed lesson, for the "Continue learning" card. */
export interface ResumeTarget {
  courseSlug: string;
  courseTitle: string;
  coverImage: string | null;
  lessonSlug: string | null;
  lessonTitle: string;
}

/** Reuse the canonical, API-aligned, quiz-safe course view model. */
export type { Course } from "@/app/[locale]/classroom/[slug]/course-viewer/types";

/** Slim lesson shape the catalog endpoint selects (no content payload). */
export interface CatalogLesson {
  id: string;
  title: string;
  /** Optional stable source slug for `?lesson=<slug>` deep links; id works too. */
  slug: string | null;
  position: number;
  published: boolean;
  contentType: string;
  durationSeconds: number | null;
  videoUrl: string | null;
  videoAssetId: string | null;
  embedUrl: string | null;
  pdfUrl: string | null;
  attachmentsJson: string;
  /** Custom or backfilled thumbnail URL; null = derive from videoUrl. */
  thumbnail: string | null;
}

export interface CatalogModule {
  id: string;
  title: string;
  position: number;
  lessons: CatalogLesson[];
}

/**
 * A course row from `GET /api/courses` — the DB course fields the library UI
 * reads, plus the server-computed progress/lock meta.
 */
export interface CatalogCourse {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  kind: string;
  category: string | null;
  level: string | null;
  /** Primary instructor byline, e.g. "Cruze"; empty/absent = no byline. */
  instructor?: string | null;
  /** Ribbon label on the card, e.g. "NEW" | "POPULAR"; empty/absent = no ribbon. */
  badge?: string | null;
  permissionLevel: number;
  published: boolean;
  hidden: boolean;
  position: number;
  modules: CatalogModule[];
  totalLessons: number;
  completedLessons: number;
  moduleCount: number;
  /** Sum of authored lesson runtimes in seconds; 0 when none carry a duration. */
  totalDurationSeconds?: number;
  /** 1-based reading-order position of the next incomplete lesson; null when done. */
  nextLessonNumber: number | null;
  progressPercent: number;
  locked: boolean;
  /** Free-form catalog tags (parsed from the DB's JSON string; [] when absent/invalid). */
  tags: string[];
}

/** Format a runtime in seconds as a compact label: "42m", "1h 06m". "" when 0/absent. */
export function formatDuration(totalSeconds: number | null | undefined): string {
  const secs = Math.max(0, Math.round(totalSeconds ?? 0));
  if (secs === 0) return "";
  const minutes = Math.round(secs / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hours}h` : `${hours}h ${String(rem).padStart(2, "0")}m`;
}

/**
 * Best thumbnail for a catalog lesson: the stored/backfilled `thumbnail`,
 * else a YouTube-derived frame from `videoUrl`, else null (caller shows a
 * neutral placeholder).
 */
export function lessonThumbnail(lesson: Pick<CatalogLesson, "thumbnail" | "videoUrl">): string | null {
  if (lesson.thumbnail) return lesson.thumbnail;
  const yt = lesson.videoUrl?.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
  return yt ? `https://img.youtube.com/vi/${yt[1]}/hqdefault.jpg` : null;
}

/** Cap + per-tag length must match the admin route validation (source of truth server-side). */
const MAX_TAGS = 12;
const MAX_TAG_LENGTH = 40;

/**
 * Defensively parse the DB `Course.tags` value (a JSON string like
 * `["Lua","Beginner"]`) into a clean string[]. Tolerates a missing field, a
 * non-string, malformed JSON, a non-array payload, and non-string/blank/over-long
 * entries — any of which yields a trimmed, deduped, capped list (or []).
 */
export function parseTags(raw: unknown): string[] {
  const source = Array.isArray(raw) ? raw : typeof raw === "string" ? safeJsonArray(raw) : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of source) {
    if (typeof entry !== "string") continue;
    const tag = entry.trim();
    if (!tag || tag.length > MAX_TAG_LENGTH) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= MAX_TAGS) break;
  }
  return out;
}

function safeJsonArray(raw: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Thrown on a non-2xx classroom API response; carries the HTTP status. */
export class ClassroomApiError extends Error {
  readonly status: number;
  readonly resource: string;
  constructor(resource: string, status: number) {
    super(`classroom ${resource} request failed (${status})`);
    this.name = "ClassroomApiError";
    this.resource = resource;
    this.status = status;
  }
}

export async function fetchCatalog(signal?: AbortSignal): Promise<CatalogCourse[]> {
  const res = await fetch(CLASSROOM_API.catalog, { signal, credentials: "same-origin" });
  if (!res.ok) throw new ClassroomApiError("catalog", res.status);
  // The API returns `tags` as the DB's JSON string; normalize it to string[] here
  // so every consumer reads a clean array (bad/missing payload -> []).
  const rows = (await res.json()) as Array<Omit<CatalogCourse, "tags"> & { tags?: unknown }>;
  return rows.map((row) => ({ ...row, tags: parseTags(row.tags) }));
}

/**
 * The lesson to resume, or null when there's nothing to continue. The endpoint
 * already re-checks access (a downgraded user gets null), so a failure here is
 * non-fatal: the catalog simply renders without a continue card.
 */
export async function fetchResume(signal?: AbortSignal): Promise<ResumeTarget | null> {
  try {
    const res = await fetch(CLASSROOM_API.resume, { signal, credentials: "same-origin" });
    if (!res.ok) return null;
    const data = (await res.json()) as { resume: ResumeTarget | null };
    return data?.resume ?? null;
  } catch {
    return null;
  }
}

export async function fetchCourse(slug: string, signal?: AbortSignal): Promise<Course> {
  const res = await fetch(`${CLASSROOM_API.course(slug)}?view=student`, { signal, credentials: "same-origin" });
  if (!res.ok) throw new ClassroomApiError("course", res.status);
  return (await res.json()) as Course;
}

