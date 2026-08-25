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

/** Day-of-week abbreviations used in RRULE BYDAY. */
const RRULE_DAYS: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
};

const RRULE_DAY_NAMES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;
const MAX_RECURRENCE_COUNT = 365;
const MAX_GENERATED_OCCURRENCES = 50_000;

export interface ParsedEventRecurrence {
  frequency: "DAILY" | "WEEKLY" | "MONTHLY";
  interval: number;
  count: number | null;
  byDays: number[];
  monthlyOrdinalDay: { ordinal: number; weekday: number } | null;
  byMonthDay: number | null;
}

export type EventRecurrenceValidation =
  | { ok: true; normalizedRrule: string | null; rule: ParsedEventRecurrence | null }
  | { ok: false; error: string };

export interface EventRecurrenceExceptionData {
  originalDate: Date;
  isCancelled: boolean;
  title?: string | null;
  description?: string | null;
  startTime?: Date | null;
  endTime?: Date | null;
  duration?: number | null;
  locationUrl?: string | null;
  locationAddress?: string | null;
}

export interface ExpandableEventData {
  id: string;
  title: string;
  description?: string | null;
  startTime: Date;
  endTime?: Date | null;
  duration: number;
  isRecurring: boolean;
  rrule?: string | null;
  locationUrl?: string | null;
  locationAddress?: string | null;
}

export interface EventOccurrenceData {
  occurrenceId: string;
  originalStartTime: Date;
  title: string;
  description: string | null;
  startTime: Date;
  endTime: Date;
  duration: number;
  locationUrl: string | null;
  locationAddress: string | null;
}

function positiveInteger(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Validate the deliberately small RRULE subset the application can expand.
 * Unsupported rules are rejected at admin write boundaries instead of being
 * persisted and interpreted approximately later.
 */
export function validateEventRecurrence(
  isRecurring: boolean,
  rawRrule: unknown,
): EventRecurrenceValidation {
  if (!isRecurring) {
    return { ok: true, normalizedRrule: null, rule: null };
  }
  if (typeof rawRrule !== "string" || rawRrule.trim() === "") {
    return { ok: false, error: "A recurrence rule is required" };
  }

  const source = rawRrule.trim().replace(/^RRULE:/i, "").toUpperCase();
  const parts = new Map<string, string>();
  for (const segment of source.split(";")) {
    const separator = segment.indexOf("=");
    if (separator <= 0 || separator === segment.length - 1) {
      return { ok: false, error: "Invalid recurrence rule" };
    }
    const key = segment.slice(0, separator);
    const value = segment.slice(separator + 1);
    if (parts.has(key)) {
      return { ok: false, error: `Duplicate recurrence field: ${key}` };
    }
    if (!["FREQ", "INTERVAL", "COUNT", "BYDAY", "BYMONTHDAY"].includes(key)) {
      return { ok: false, error: `Unsupported recurrence field: ${key}` };
    }
    parts.set(key, value);
  }

  const frequency = parts.get("FREQ");
  if (frequency !== "DAILY" && frequency !== "WEEKLY" && frequency !== "MONTHLY") {
    return { ok: false, error: "Recurrence frequency must be daily, weekly, or monthly" };
  }

  const interval = parts.has("INTERVAL") ? positiveInteger(parts.get("INTERVAL")) : 1;
  if (!interval || interval > MAX_RECURRENCE_COUNT) {
    return { ok: false, error: `Recurrence interval must be between 1 and ${MAX_RECURRENCE_COUNT}` };
  }

  const count = parts.has("COUNT") ? positiveInteger(parts.get("COUNT")) : null;
  if (parts.has("COUNT") && (!count || count > MAX_RECURRENCE_COUNT)) {
    return { ok: false, error: `Recurrence count must be between 1 and ${MAX_RECURRENCE_COUNT}` };
  }

  const byDayTokens = parts.get("BYDAY")?.split(",") ?? [];
  const byMonthDayRaw = parts.get("BYMONTHDAY");
  let byDays: number[] = [];
  let monthlyOrdinalDay: ParsedEventRecurrence["monthlyOrdinalDay"] = null;
  let byMonthDay: number | null = null;

  if (frequency === "DAILY" && (byDayTokens.length > 0 || byMonthDayRaw)) {
    return { ok: false, error: "Daily recurrence does not support BYDAY or BYMONTHDAY" };
  }

  if (frequency === "WEEKLY") {
    if (byMonthDayRaw) {
      return { ok: false, error: "Weekly recurrence does not support BYMONTHDAY" };
    }
    for (const token of byDayTokens) {
      if (!(token in RRULE_DAYS)) {
        return { ok: false, error: `Invalid weekly BYDAY value: ${token}` };
      }
      byDays.push(RRULE_DAYS[token]);
    }
    byDays = [...new Set(byDays)].sort((a, b) => a - b);
  }

  if (frequency === "MONTHLY") {
    if (byMonthDayRaw && byDayTokens.length > 0) {
      return { ok: false, error: "Monthly recurrence cannot combine BYDAY and BYMONTHDAY" };
    }
    if (byMonthDayRaw) {
      const parsed = /^\d+$/.test(byMonthDayRaw) ? Number(byMonthDayRaw) : NaN;
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 31) {
        return { ok: false, error: "Monthly BYMONTHDAY must be between 1 and 31" };
      }
      byMonthDay = parsed;
    }
    if (byDayTokens.length > 0) {
      if (byDayTokens.length !== 1) {
        return { ok: false, error: "Monthly recurrence supports one ordinal BYDAY value" };
      }
      const match = /^(-?[1-4])?(SU|MO|TU|WE|TH|FR|SA)$/.exec(byDayTokens[0]);
      if (!match?.[1]) {
        return { ok: false, error: "Monthly BYDAY must include an ordinal, such as 4SA" };
      }
      monthlyOrdinalDay = {
        ordinal: Number(match[1]),
        weekday: RRULE_DAYS[match[2]],
      };
    }
  }

  const normalized: string[] = [`FREQ=${frequency}`];
  if (interval !== 1) normalized.push(`INTERVAL=${interval}`);
  if (frequency === "WEEKLY" && byDays.length > 0) {
    normalized.push(`BYDAY=${byDays.map((day) => RRULE_DAY_NAMES[day]).join(",")}`);
  }
  if (frequency === "MONTHLY" && monthlyOrdinalDay) {
    normalized.push(
      `BYDAY=${monthlyOrdinalDay.ordinal}${RRULE_DAY_NAMES[monthlyOrdinalDay.weekday]}`,
    );
  }
  if (frequency === "MONTHLY" && byMonthDay) normalized.push(`BYMONTHDAY=${byMonthDay}`);
  if (count) normalized.push(`COUNT=${count}`);

  return {
    ok: true,
    normalizedRrule: normalized.join(";"),
    rule: { frequency, interval, count, byDays, monthlyOrdinalDay, byMonthDay },
  };
}

function atEventUtcTime(date: Date, eventStart: Date): Date {
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      eventStart.getUTCHours(),
      eventStart.getUTCMinutes(),
      eventStart.getUTCSeconds(),
      eventStart.getUTCMilliseconds(),
    ),
  );
}

function utcMonthOccurrence(
  year: number,
  month: number,
  eventStart: Date,
  rule: ParsedEventRecurrence,
): Date | null {
  let day = rule.byMonthDay ?? eventStart.getUTCDate();
  if (rule.monthlyOrdinalDay) {
    const { ordinal, weekday } = rule.monthlyOrdinalDay;
    if (ordinal > 0) {
      const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
      day = 1 + ((weekday - firstWeekday + 7) % 7) + (ordinal - 1) * 7;
    } else {
      const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      const lastWeekday = new Date(Date.UTC(year, month, lastDay)).getUTCDay();
      day = lastDay - ((lastWeekday - weekday + 7) % 7);
    }
  }

  const candidate = new Date(
    Date.UTC(
      year,
      month,
      day,
      eventStart.getUTCHours(),
      eventStart.getUTCMinutes(),
      eventStart.getUTCSeconds(),
      eventStart.getUTCMilliseconds(),
    ),
  );
  return candidate.getUTCMonth() === ((month % 12) + 12) % 12 ? candidate : null;
}

function recurrenceStarts(
  startTime: Date,
  rule: ParsedEventRecurrence,
  through: Date,
): Date[] {
  const starts = [new Date(startTime)];
  if (rule.count === 1 || startTime >= through) return starts;

  const canAdd = (candidate: Date) => {
    if (candidate <= startTime || candidate >= through) return false;
    if (rule.count && starts.length >= rule.count) return false;
    starts.push(candidate);
    return starts.length < MAX_GENERATED_OCCURRENCES;
  };

  if (rule.frequency === "DAILY") {
    const cursor = new Date(startTime);
    while (starts.length < MAX_GENERATED_OCCURRENCES) {
      cursor.setUTCDate(cursor.getUTCDate() + rule.interval);
      if (cursor >= through || (rule.count && starts.length >= rule.count)) break;
      canAdd(new Date(cursor));
    }
    return starts;
  }

  if (rule.frequency === "WEEKLY") {
    const targetDays = rule.byDays.length > 0 ? rule.byDays : [startTime.getUTCDay()];
    const startDay = new Date(Date.UTC(
      startTime.getUTCFullYear(),
      startTime.getUTCMonth(),
      startTime.getUTCDate(),
    ));
    const weekAnchor = new Date(startDay);
    weekAnchor.setUTCDate(weekAnchor.getUTCDate() - ((weekAnchor.getUTCDay() + 6) % 7));
    const cursor = new Date(startDay);
    cursor.setUTCDate(cursor.getUTCDate() + 1);

    while (cursor < through && starts.length < MAX_GENERATED_OCCURRENCES) {
      const daysSinceAnchor = Math.floor((cursor.getTime() - weekAnchor.getTime()) / 86_400_000);
      const weekIndex = Math.floor(daysSinceAnchor / 7);
      if (weekIndex % rule.interval === 0 && targetDays.includes(cursor.getUTCDay())) {
        canAdd(atEventUtcTime(cursor, startTime));
      }
      if (rule.count && starts.length >= rule.count) break;
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return starts;
  }

  let monthOffset = 0;
  let iterations = 0;
  while (
    starts.length < MAX_GENERATED_OCCURRENCES &&
    iterations < MAX_GENERATED_OCCURRENCES
  ) {
    const monthIndex = startTime.getUTCMonth() + monthOffset;
    const year = startTime.getUTCFullYear() + Math.floor(monthIndex / 12);
    const month = ((monthIndex % 12) + 12) % 12;
    const candidate = utcMonthOccurrence(year, month, startTime, rule);
    if (candidate && candidate >= through) break;
    if (candidate) canAdd(candidate);
    if (rule.count && starts.length >= rule.count) break;
    monthOffset += rule.interval;
    iterations += 1;
  }
  return starts;
}

/**
 * Expand an event into concrete occurrences in [rangeStart, rangeEnd).
 * Invalid legacy RRULEs fail closed: only the known DTSTART can be returned.
 */
export function expandEventOccurrences(
  event: ExpandableEventData,
  exceptions: EventRecurrenceExceptionData[],
  rangeStart: Date,
  rangeEnd: Date,
  maxOccurrences?: number,
): EventOccurrenceData[] {
  if (!(rangeStart < rangeEnd)) return [];

  const validation = validateEventRecurrence(event.isRecurring, event.rrule);
  let starts = [new Date(event.startTime)];
  if (validation.ok && validation.rule) {
    const lastException = exceptions.reduce(
      (latest, exception) => Math.max(latest, exception.originalDate.getTime() + 1),
      rangeEnd.getTime(),
    );
    starts = recurrenceStarts(event.startTime, validation.rule, new Date(lastException));
  }

  const exceptionByOriginal = new Map(
    exceptions.map((exception) => [exception.originalDate.getTime(), exception]),
  );

  const occurrences = starts
    .flatMap((originalStartTime): EventOccurrenceData[] => {
      const exception = exceptionByOriginal.get(originalStartTime.getTime());
      if (exception?.isCancelled) return [];

      const startTime = new Date(exception?.startTime ?? originalStartTime);
      if (startTime < rangeStart || startTime >= rangeEnd) return [];

      const duration = exception?.duration ?? event.duration;
      const endTime = exception?.endTime
        ? new Date(exception.endTime)
        : new Date(startTime.getTime() + duration * 60_000);

      return [{
        occurrenceId: `${event.id}:${originalStartTime.toISOString()}`,
        originalStartTime: new Date(originalStartTime),
        title: exception?.title ?? event.title,
        description: exception?.description ?? event.description ?? null,
        startTime,
        endTime,
        duration,
        locationUrl: exception?.locationUrl ?? event.locationUrl ?? null,
        locationAddress: exception?.locationAddress ?? event.locationAddress ?? null,
      }];
    })
    .sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

  return maxOccurrences === undefined
    ? occurrences
    : occurrences.slice(0, Math.max(0, maxOccurrences));
}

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
  const occurrences = expandEventOccurrences(
    {
      id: "next",
      title: "",
      startTime,
      duration: 0,
      isRecurring: true,
      rrule,
    },
    [],
    new Date(now.getTime() + 1),
    new Date(now.getTime() + 32 * 366 * 86_400_000),
  );
  return occurrences[0]?.startTime ?? null;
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
