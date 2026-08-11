/**
 * Canonical two-path system.
 *
 * Why: legacy "entrepreneur" path was dropped 2026-05-09 — Tebex monetization
 * is now a module inside the Developer path, not a standalone path. Existing DB
 * rows with `selectedPath: "entrepreneur"` are silently normalized to
 * `"developer"`. Backend never emits "entrepreneur".
 *
 * Backend keys stay `server_owner` / `developer`. The canonical user-facing
 * labels are "Server owner" / "Developer" — see PATH_LABELS, which is the
 * single source of truth every label-consumer should route through.
 */

import { localizedPath } from "@/lib/member-navigation";
import type { ToolAudience } from "@/lib/tools-config";

export type UserPath = "server_owner" | "developer";

/** Accepts any input (legacy, null, unknown), returns canonical path. */
export function normalizePath(path: string | null | undefined): UserPath {
  if (path === "server_owner") return "server_owner";
  return "developer";
}

/** True if value is one of the two canonical paths. Use for narrowing. */
export function isUserPath(value: unknown): value is UserPath {
  return value === "server_owner" || value === "developer";
}

/**
 * Canonical user-facing labels. Backend keeps `server_owner` / `developer`;
 * the UI shows "Server owner" / "Developer". Route every rendered label
 * through this map so the rename stays global.
 */
export const PATH_LABELS: Record<UserPath, string> = {
  server_owner: "Server owner",
  developer: "Developer",
};

/** Convenience: label for any (possibly legacy/unknown) path value. */
export function pathLabel(path: string | null | undefined): string {
  return PATH_LABELS[normalizePath(path)];
}

export interface PathOption {
  value: UserPath;
  label: string;
  description: string;
}

export const PATH_OPTIONS: readonly PathOption[] = [
  {
    value: "server_owner",
    label: PATH_LABELS.server_owner,
    description: "Build, fix, launch, and grow your FiveM server.",
  },
  {
    value: "developer",
    label: PATH_LABELS.developer,
    description: "Build FiveM scripts, package them, and sell through Tebex.",
  },
] as const;

/**
 * Map a persona to its Tools audience. The Tool taxonomy
 * (server_owner | tebex | developer | ai) is broader than the two personas,
 * so this narrows a persona to the single audience that anchors its toolkit
 * view. `tebex` lives inside the Developer path, so developers resolve to
 * `developer` (the Tebex audience is surfaced as a sub-tab there).
 */
export function pathToToolAudience(path: string | null | undefined): ToolAudience {
  return normalizePath(path) === "server_owner" ? "server_owner" : "developer";
}

/**
 * The classroom course slug that anchors each persona's track. These MUST match
 * real published course slugs (see prisma/content/courses.ts and the live DB) or
 * the dashboard "Start course" CTA 404s with "Course not found". Server owners
 * anchor on the free Fundamentals course; developers on Scripting Foundations.
 */
export const PATH_CLASSROOM_SLUG: Record<UserPath, string> = {
  server_owner: "fivem-fundamentals",
  developer: "fivem-scripting",
};

/**
 * Locale-aware href to the persona's anchor classroom course.
 * e.g. pathClassroomHref("developer", "en") -> "/classroom/fivem-scripting".
 */
export function pathClassroomHref(
  path: string | null | undefined,
  locale: string,
): string {
  const slug = PATH_CLASSROOM_SLUG[normalizePath(path)];
  return localizedPath(locale, `/classroom/${slug}`);
}

export interface PersonaOption {
  value: UserPath;
  /** Short label for a segmented toggle. */
  label: string;
}

/** Options for a compact segmented persona toggle (Server owner / Developer). */
export const PERSONA_OPTIONS: readonly PersonaOption[] = [
  { value: "server_owner", label: PATH_LABELS.server_owner },
  { value: "developer", label: PATH_LABELS.developer },
] as const;

