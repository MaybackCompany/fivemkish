// Curated, persona-aware quick-search registry for the member Cmd+K palette.
//
// This is the *static* half of member search: hand-picked jumps and canned
// queries that should always surface, ranked above the live index. The palette
// UI (phase 2) renders these at the top of an empty/short query and filters
// them by the active persona (User.selectedPath) + the typed text.
//
// Backend persona keys stay `server_owner` | `developer` (see lib/user-path).
// `persona: null` means "show for everyone".
//
// Three kinds of entry, mirroring how the palette should act on a selection:
//   - "query":  seed the live search box with `value` (a search term).
//   - "route":  navigate to an in-app, locale-relative path `value`
//               (the palette wraps it with the active locale).
//   - "external": open `value` in a new tab (absolute URL).

import type { UserPath } from "@/lib/user-path";

/** Persona filter for a curated entry. `null` = shown to every member. */
export type CuratedPersona = UserPath | null;

/** How the palette should act when an entry is chosen. */
export type CuratedKind = "query" | "route" | "external";

export interface CuratedSearch {
  /** Stable id (used as React key + analytics slug). Unique across the list. */
  id: string;
  /** User-facing label shown in the palette row. */
  label: string;
  /** Optional one-line hint rendered under the label. */
  hint?: string;
  /**
   * Persona gate. `server_owner` / `developer` only show for that path;
   * `null` (or omitted) shows for everyone.
   */
  persona?: CuratedPersona;
  /** Action kind — decides how `value` is interpreted. */
  kind: CuratedKind;
  /**
   * The payload, interpreted per `kind`:
   *  - query    -> search term to run against /api/search
   *  - route    -> locale-relative in-app path (leading slash, no locale)
   *  - external -> absolute URL (opens in a new tab)
   */
  value: string;
  /** Lucide icon name (string so server + client agree). */
  iconKey?: string;
  /** Extra match terms so typing a synonym still surfaces the entry. */
  keywords?: readonly string[];
}

/**
 * The curated registry. Order is the default display order within a persona
 * group; the palette may re-rank by typed-text relevance on top of this.
 *
 * Covers the agreed set: lua lessons, server-owner lessons, toolboxes, CRM,
 * calls (-> /calendar), discord (external), and "next class".
 */
export const CURATED_SEARCHES: readonly CuratedSearch[] = [
  // ── Everyone ─────────────────────────────────────────────────────────────
  {
    id: "next-class",
    label: "Next live class",
    hint: "Jump to the calendar and your next session",
    persona: null,
    kind: "route",
    value: "/calendar",
    iconKey: "CalendarClock",
    keywords: ["next class", "schedule", "upcoming", "session"],
  },
  {
    id: "calls",
    label: "Calls & live sessions",
    hint: "Group coaching calls and events",
    persona: null,
    kind: "route",
    value: "/calendar",
    iconKey: "Video",
    keywords: ["calls", "live", "coaching", "events", "calendar"],
  },
  {
    id: "toolboxes",
    label: "Toolkit",
    hint: "The curated builder toolkit",
    persona: null,
    kind: "route",
    value: "/toolkit",
    iconKey: "Wrench",
    keywords: ["toolbox", "toolboxes", "tools", "templates", "downloads"],
  },
  {
    id: "discord",
    label: "Open Discord",
    hint: "Community support, staff ops, events",
    persona: null,
    kind: "external",
    value: "https://discord.com/download",
    iconKey: "MessageCircle",
    keywords: ["discord", "community", "chat", "support"],
  },
  {
    id: "guides",
    label: "FiveM School guides",
    hint: "Written tracks and lessons",
    persona: null,
    kind: "route",
    value: "/school",
    iconKey: "GraduationCap",
    keywords: ["guides", "school", "lessons", "library", "written"],
  },

  // ── Server owner ─────────────────────────────────────────────────────────
  {
    id: "server-owner-lessons",
    label: "Server owner lessons",
    hint: "Run, host, and operate a FiveM server (Track A)",
    persona: "server_owner",
    kind: "route",
    value: "/school/track/server",
    iconKey: "Server",
    keywords: ["server owner", "server", "hosting", "txadmin", "track a"],
  },
  {
    id: "server-owner-toolkit",
    label: "Server owner toolkit",
    hint: "Hosting, panels, and database tools",
    persona: "server_owner",
    kind: "query",
    value: "server",
    iconKey: "Wrench",
    keywords: ["hosting", "txadmin", "database", "mariadb"],
  },
  {
    id: "crm",
    label: "CRM",
    hint: "Clients, retention, and pipeline",
    persona: "server_owner",
    kind: "route",
    value: "/admin/clients",
    iconKey: "Users",
    keywords: ["crm", "clients", "customers", "retention", "pipeline"],
  },

  // ── Developer ────────────────────────────────────────────────────────────
  {
    id: "lua-lessons",
    label: "Lua lessons",
    hint: "Learn Lua from the first line (Track B)",
    persona: "developer",
    kind: "route",
    value: "/school/track/scripts",
    iconKey: "Code2",
    keywords: ["lua", "scripting", "scripts", "track b", "developer"],
  },
  {
    id: "developer-toolkit",
    label: "Developer toolkit",
    hint: "Editor, libraries, and debug tooling",
    persona: "developer",
    kind: "query",
    value: "ox_lib",
    iconKey: "Wrench",
    keywords: ["vscode", "ox_lib", "oxmysql", "natives", "libraries"],
  },
] as const;

/**
 * Filter the curated registry for a given persona. Entries with no persona
 * (or `persona: null`) are always included. Pass `null`/undefined to get the
 * persona-agnostic set only plus globals.
 */
export function curatedForPersona(
  persona: CuratedPersona,
): readonly CuratedSearch[] {
  return CURATED_SEARCHES.filter(
    (entry) => !entry.persona || entry.persona === persona,
  );
}

/** Lowercased haystack (label + hint + keywords) for client-side filtering. */
export function curatedHaystack(entry: CuratedSearch): string {
  return [entry.label, entry.hint ?? "", ...(entry.keywords ?? [])]
    .join(" ")
    .toLowerCase();
}

