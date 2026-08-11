// classroom-forge/progress.ts — typed progress mutation wrappers.
//
// The read client lives in `./data`; these are the WRITE counterparts promised
// by its header comment, grounded against the existing progress endpoints (no
// new routes). Both reuse the `ClassroomApiError` pattern so callers get the
// HTTP status on failure and can decide how loud to be (resume writes stay
// silent; a "mark complete" surfaces the error).

import { ClassroomApiError } from "./data";

/** Progress mutation endpoints — single source of truth so components never hardcode them. */
export const CLASSROOM_PROGRESS_API = {
  /** POST { lessonId, completed } — marks a lesson complete/incomplete. */
  complete: "/api/progress",
  /** POST { lessonId } — stamps lastViewedAt for "continue where you left off". */
  lessonView: "/api/user/lesson-view",
} as const;

/**
 * Marks a lesson complete for the current user. POSTs the exact
 * `{ lessonId, completed }` body `/api/progress` requires (both keys are
 * mandatory there — omitting `completed` is a 400). Throws `ClassroomApiError`
 * on a non-2xx response so the caller can recover its optimistic UI.
 */
export async function markLessonComplete(lessonId: string): Promise<void> {
  const res = await fetch(CLASSROOM_PROGRESS_API.complete, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ lessonId, completed: true }),
  });
  if (!res.ok) throw new ClassroomApiError("progress", res.status);
}

/**
 * Records that the user opened a lesson (stamps `lastViewedAt`) so the dashboard
 * can resume. POSTs the `{ lessonId }` body `/api/user/lesson-view` expects.
 * Throws `ClassroomApiError` on a non-2xx response; callers that must never
 * block navigation should catch and ignore it.
 */
export async function recordLessonView(lessonId: string): Promise<void> {
  const res = await fetch(CLASSROOM_PROGRESS_API.lessonView, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ lessonId }),
  });
  if (!res.ok) throw new ClassroomApiError("lesson-view", res.status);
}

