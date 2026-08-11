/**
 * Event utilities — slug generation, calendar URLs, formatting, and SEO
 */

import { generateMetaDescription } from "./seo";

// ---------------------------------------------------------------------------
// Slug generation
// ---------------------------------------------------------------------------

/**
 * Generate a URL-safe slug from an event title.
 * Matches the pattern used across the codebase (lowercase, hyphens, trimmed).
 */
export function generateEventSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// ---------------------------------------------------------------------------
// Calendar URL builders
// ---------------------------------------------------------------------------

/** Format a Date to the compact UTC string Google Calendar expects: 20260315T140000Z */
function toCalendarUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * Build a Google Calendar "add event" URL.
 */
export function buildGoogleCalendarUrl(event: {
  title: string;
  start: Date;
  end: Date;
  description?: string;
  location?: string;
  timezone?: string;
  rrule?: string;
}): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${toCalendarUtc(event.start)}/${toCalendarUtc(event.end)}`,
  });

  if (event.description) params.set("details", event.description);
  if (event.location) params.set("location", event.location);
  if (event.timezone) params.set("ctz", event.timezone);
  if (event.rrule) params.set("recur", `RRULE:${event.rrule}`);

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Build an Outlook.com "add event" URL.
 */
export function buildOutlookCalendarUrl(event: {
  title: string;
  start: Date;
  end: Date;
  description?: string;
  location?: string;
}): string {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: event.title,
    startdt: event.start.toISOString(),
    enddt: event.end.toISOString(),
  });

  if (event.description) params.set("body", event.description);
  if (event.location) params.set("location", event.location);

  return `https://outlook.live.com/calendar/0/action/compose?${params.toString()}`;
}

/**
 * Build a Yahoo Calendar "add event" URL.
 */
export function buildYahooCalendarUrl(event: {
  title: string;
  start: Date;
  end: Date;
  description?: string;
  location?: string;
}): string {
  // Yahoo uses its own compact date format: 20260315T140000Z
  const params = new URLSearchParams({
    v: "60",
    title: event.title,
    st: toCalendarUtc(event.start),
    et: toCalendarUtc(event.end),
  });

  if (event.description) params.set("desc", event.description);
  if (event.location) params.set("in_loc", event.location);

  return `https://calendar.yahoo.com/?${params.toString()}`;
}

// ---------------------------------------------------------------------------
// Time formatting
// ---------------------------------------------------------------------------

/**
 * Format a UTC Date for display in the given timezone.
 */
export function formatEventTime(
  utcDate: Date,
  timezone: string,
  options?: {
    dateStyle?: "short" | "medium" | "long";
    timeStyle?: "short" | "medium";
  },
): string {
  const { dateStyle = "medium", timeStyle = "short" } = options ?? {};

  return new Intl.DateTimeFormat("en-US", {
    dateStyle,
    timeStyle,
    timeZone: timezone,
  }).format(utcDate);
}

/**
 * Format a duration in minutes to a human-friendly string.
 * Examples: 45 → "45m", 60 → "1h", 90 → "1h 30m", 120 → "2h"
 */
export function formatDuration(minutes: number): string {
  if (minutes <= 0) return "0m";

  const h = Math.floor(minutes / 60);
  const m = minutes % 60;

  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

// ---------------------------------------------------------------------------
// Recurrence helpers (no external library)
// ---------------------------------------------------------------------------

/** Day-of-week abbreviations used in RRULE BYDAY */
const RRULE_DAYS: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
};

/**
 * Get the next occurrence of a recurring event.
 *
 * Supports common RRULE patterns without pulling in a full RRULE library:
 * - FREQ=DAILY
 * - FREQ=WEEKLY (with optional BYDAY)
 * - FREQ=MONTHLY (with optional BYMONTHDAY)
 *
 * Returns `null` for non-recurring events or unsupported rules.
 */
export function getNextOccurrence(startTime: Date, rrule: string | null): Date | null {
  if (!rrule) return null;

  const now = new Date();

  // If the original start is still in the future, it IS the next occurrence
  if (startTime > now) return startTime;

  // Parse rule parts
  const parts = new Map<string, string>();
  for (const segment of rrule.replace(/^RRULE:/i, "").split(";")) {
    const [key, value] = segment.split("=");
    if (key && value) parts.set(key.toUpperCase(), value.toUpperCase());
  }

  const freq = parts.get("FREQ");
  const interval = parseInt(parts.get("INTERVAL") || "1", 10);

  if (freq === "DAILY") {
    const candidate = new Date(startTime);
    while (candidate <= now) {
      candidate.setUTCDate(candidate.getUTCDate() + interval);
    }
    return candidate;
  }

  if (freq === "WEEKLY") {
    const byDay = parts.get("BYDAY")?.split(",") ?? [];
    const targetDays =
      byDay.length > 0
        ? byDay.map((d) => RRULE_DAYS[d]).filter((d) => d !== undefined)
        : [startTime.getUTCDay()];

    // Walk forward from now until we hit a matching day
    const candidate = new Date(now);
    candidate.setUTCHours(
      startTime.getUTCHours(),
      startTime.getUTCMinutes(),
      startTime.getUTCSeconds(),
      0,
    );

    // Check up to 8 days (guarantees we find the next matching day)
    for (let i = 0; i < 8; i++) {
      if (targetDays.includes(candidate.getUTCDay()) && candidate > now) {
        return candidate;
      }
      candidate.setUTCDate(candidate.getUTCDate() + 1);
    }
    return null;
  }

  if (freq === "MONTHLY") {
    const byMonthDay = parseInt(parts.get("BYMONTHDAY") || String(startTime.getUTCDate()), 10);
    const candidate = new Date(now);
    candidate.setUTCDate(byMonthDay);
    candidate.setUTCHours(
      startTime.getUTCHours(),
      startTime.getUTCMinutes(),
      startTime.getUTCSeconds(),
      0,
    );

    if (candidate <= now) {
      candidate.setUTCMonth(candidate.getUTCMonth() + interval);
    }
    return candidate;
  }

  // Unsupported FREQ — return null rather than guessing
  return null;
}

// ---------------------------------------------------------------------------
// Status helpers
// ---------------------------------------------------------------------------

/**
 * Check whether an event is currently live (started but not yet ended).
 * @param duration Duration in minutes
 */
export function isEventLive(startTime: Date, duration: number): boolean {
  const now = Date.now();
  const start = startTime.getTime();
  const end = start + duration * 60_000;
  return now >= start && now < end;
}

/**
 * Check whether an event is upcoming (starts within the next N hours).
 * Returns `false` if the event has already started.
 */
export function isEventUpcoming(startTime: Date, hoursAhead = 24): boolean {
  const now = Date.now();
  const start = startTime.getTime();
  return start > now && start <= now + hoursAhead * 3_600_000;
}

// ---------------------------------------------------------------------------
// Platform display info
// ---------------------------------------------------------------------------

const PLATFORM_MAP: Record<string, { label: string; icon: string }> = {
  zoom: { label: "Zoom", icon: "video" },
  google_meet: { label: "Google Meet", icon: "video" },
  discord: { label: "Discord", icon: "headphones" },
  youtube: { label: "YouTube Live", icon: "play-circle" },
  twitch: { label: "Twitch", icon: "tv" },
  teams: { label: "Microsoft Teams", icon: "video" },
  custom: { label: "Custom Link", icon: "external-link" },
};

/**
 * Get human-friendly label and icon name for an event platform.
 */
export function getPlatformInfo(
  platform: string | null,
): { label: string; icon: string } {
  if (!platform) return { label: "Online", icon: "globe" };
  return PLATFORM_MAP[platform] ?? { label: platform, icon: "external-link" };
}

// ---------------------------------------------------------------------------
// SEO auto-generation
// ---------------------------------------------------------------------------

/**
 * Auto-generate SEO fields for a calendar event.
 * Follows the same pattern as `autoGenerateCourseSeo` in seo.ts.
 */
export function autoGenerateEventSeo(event: {
  title: string;
  slug: string;
  description?: string;
  coverImage?: string | null;
}): { metaTitle: string; metaDescription: string; ogImage: string | null } {
  return {
    metaTitle: `${event.title} | FiveM Coach`,
    metaDescription: generateMetaDescription(
      event.description ||
        `Join ${event.title} at FiveM Coach, the #1 community for game server owners and Tebex developers.`,
    ),
    ogImage: event.coverImage || null,
  };
}

