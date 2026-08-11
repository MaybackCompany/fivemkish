"use client";

/* eslint-disable @next/next/no-img-element */

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import {
  formatEventTime,
  formatDuration,
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  buildYahooCalendarUrl,
  getPlatformInfo,
  isEventLive,
} from "@/lib/events";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DiscordIcon } from "@/components/icons/DiscordIcon";
import { HandNote } from "@/components/HandNote";
import { LoadingState } from "@/components/ui/LoadingState";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RsvpAvatar {
  id: string;
  avatar: string | null;
  name: string | null;
}

export interface CalendarEventData {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  startTime: string; // ISO string from API
  endTime?: string | null;
  duration: number;
  timezone: string;
  isRecurring: boolean;
  rrule?: string | null;
  locationType: string;
  locationUrl?: string | null;
  locationAddress?: string | null;
  platform?: string | null;
  color?: string | null;
  rsvpCount: number;
  goingAvatars?: RsvpAvatar[];
  host?: { id: string; name: string; avatar?: string | null } | null;
  userRsvp?: { status: string; reminderEmail?: boolean; reminderDiscord?: boolean } | null;
}

export type RsvpStatus = "going" | "interested" | "declined";

export interface RsvpReminders {
  reminderEmail?: boolean;
  reminderDiscord?: boolean;
}

export type RsvpHandler = (
  eventId: string,
  status: RsvpStatus,
  reminders?: RsvpReminders,
) => Promise<void>;

interface CalendarGridProps {
  events: CalendarEventData[];
  loading?: boolean;
  onRsvp?: RsvpHandler;
  onMonthChange?: (month: number, year: number) => void;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DAYS_OF_WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// Default to the agenda list: with a handful of weekly sessions a month grid
// reads as mostly-empty cells. Persisted so a deliberate grid choice sticks.
const VIEW_MODE_STORAGE_KEY = "qu_calendar_view";

const JOIN_SOON_WINDOW_MS = 15 * 60_000;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  const day = new Date(year, month, 1).getDay();
  return day === 0 ? 6 : day - 1; // Monday=0
}

// Accent marks the member's own commitments; everything else stays neutral so
// "what I'm going to" is the only color signal on the calendar.
function isGoing(event: CalendarEventData): boolean {
  return event.userRsvp?.status === "going";
}

function getUserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

/** Live now, or starting inside the join window. */
function isJoinable(event: CalendarEventData): boolean {
  const start = new Date(event.startTime).getTime();
  if (isEventLive(new Date(event.startTime), event.duration)) return true;
  const untilStart = start - Date.now();
  return untilStart > 0 && untilStart <= JOIN_SOON_WINDOW_MS;
}

// ---------------------------------------------------------------------------
// Shared sub-components
// ---------------------------------------------------------------------------

/**
 * Overlapping going-RSVP avatars + count. Renders nothing when no one has
 * RSVP'd — an empty stack would be a dead-room signal.
 */
export function AvatarStack({
  avatars,
  count,
}: {
  avatars?: RsvpAvatar[];
  count: number;
}) {
  if (!avatars || avatars.length === 0 || count === 0) return null;
  const extra = Math.max(0, count - avatars.length);

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="flex -space-x-1.5" aria-hidden="true">
        {avatars.map((person) =>
          person.avatar ? (
            <img
              key={person.id}
              src={person.avatar}
              alt=""
              className="h-5 w-5 rounded-full border border-card object-cover"
            />
          ) : (
            <span
              key={person.id}
              className="flex h-5 w-5 items-center justify-center rounded-full border border-card bg-accent/15 text-2xs font-semibold text-accent"
            >
              {(person.name ?? "?").charAt(0).toUpperCase()}
            </span>
          ),
        )}
      </span>
      <span className="text-xs text-muted-foreground">
        {extra > 0 ? `+${extra} going` : "going"}
      </span>
    </span>
  );
}

/** Inline Going / Interested pair used on list rows and in the dialog. */
function RsvpButtons({
  event,
  disabled,
  onRsvp,
  size = "sm",
}: {
  event: CalendarEventData;
  disabled: boolean;
  onRsvp: (status: "going" | "interested") => void;
  size?: "sm" | "md";
}) {
  const pad = size === "sm" ? "px-2.5 py-1" : "flex-1 px-3 py-2";
  const going = event.userRsvp?.status === "going";
  // Dialog variant follows the prototype: unset -> accent "RSVP: I'm going",
  // confirmed -> ghost "You're going" with a check. List rows keep the compact
  // accent-when-active toggle.
  const goingClass =
    size === "md"
      ? going
        ? "border border-[var(--border-strong)] bg-transparent text-foreground hover:bg-[var(--surface-3)]"
        : "bg-accent text-accent-foreground hover:bg-accent-hover"
      : going
        ? "bg-accent text-accent-foreground"
        : "border border-border bg-card text-foreground hover:bg-muted";
  const goingLabel =
    size === "md"
      ? going
        ? "You're going"
        : "RSVP: I'm going"
      : going
        ? "Going ✓"
        : "Going";

  return (
    <>
      <button
        type="button"
        onClick={() => onRsvp("going")}
        disabled={disabled}
        aria-pressed={going}
        className={`inline-flex items-center justify-center gap-1.5 rounded-[var(--r-ctl)] text-xs font-semibold transition-colors disabled:opacity-60 ${pad} ${goingClass}`}
      >
        {size === "md" && going && (
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        )}
        {goingLabel}
      </button>
      <button
        type="button"
        onClick={() => onRsvp("interested")}
        disabled={disabled}
        aria-pressed={event.userRsvp?.status === "interested"}
        className={`rounded-[var(--r-ctl)] text-xs font-semibold transition-colors disabled:opacity-60 ${pad} ${
          event.userRsvp?.status === "interested"
            ? "bg-accent text-accent-foreground"
            : "border border-[var(--border-strong)] bg-transparent text-foreground hover:bg-[var(--surface-3)]"
        }`}
      >
        Interested
      </button>
    </>
  );
}

function AddToCalendarMenu({ event }: { event: CalendarEventData }) {
  const [open, setOpen] = useState(false);

  const start = new Date(event.startTime);
  const end = event.endTime
    ? new Date(event.endTime)
    : new Date(start.getTime() + event.duration * 60000);

  const calEvent = {
    title: event.title,
    start,
    end,
    description: event.description ?? undefined,
    location: event.locationUrl ?? event.locationAddress ?? undefined,
    timezone: event.timezone,
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
      >
        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
        </svg>
        Add to Calendar
        <svg className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-10 mt-1 overflow-hidden rounded-lg border border-border bg-card shadow-lg">
          <a
            href={buildGoogleCalendarUrl(calEvent)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3 py-2 text-xs text-foreground transition-colors hover:bg-muted"
          >
            Google Calendar
          </a>
          <a
            href={`/api/events/${event.id}/ical`}
            download
            className="flex items-center gap-2 px-3 py-2 text-xs text-foreground transition-colors hover:bg-muted"
          >
            Apple / iCal (.ics)
          </a>
          <a
            href={buildOutlookCalendarUrl(calEvent)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3 py-2 text-xs text-foreground transition-colors hover:bg-muted"
          >
            Outlook
          </a>
          <a
            href={buildYahooCalendarUrl(calEvent)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3 py-2 text-xs text-foreground transition-colors hover:bg-muted"
          >
            Yahoo Calendar
          </a>
        </div>
      )}
    </div>
  );
}

/**
 * Post-RSVP confirmation: tells the member what happens next (reminders),
 * promotes Add-to-Calendar, and surfaces a Join link when the event is
 * live or about to start. Fades/slides in under 200ms, transform/opacity only.
 */
function RsvpConfirmation({
  event,
  disabled,
  onReminderChange,
}: {
  event: CalendarEventData;
  disabled: boolean;
  onReminderChange: (reminders: RsvpReminders) => void;
}) {
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const platformInfo = getPlatformInfo(event.platform ?? null);
  const showJoin = isJoinable(event) && !!event.locationUrl;
  const reminderEmail = event.userRsvp?.reminderEmail ?? true;
  const reminderDiscord = event.userRsvp?.reminderDiscord ?? false;

  const toggleClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-60 ${
      active
        ? "border-accent/40 bg-accent/10 text-accent"
        : "border-border bg-card text-muted-foreground hover:text-foreground"
    }`;

  return (
    <div
      className={`space-y-3 rounded-lg border border-accent/25 bg-accent/5 p-3 motion-safe:transition-[opacity,transform] motion-safe:duration-150 motion-safe:ease-out ${
        entered ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1"
      }`}
    >
      <p className="text-xs font-medium text-foreground">
        You&apos;re in. We&apos;ll remind you before it starts.
      </p>

      {/* Reminder channel toggles persist straight onto the RSVP */}
      <div className="flex items-center gap-2" role="group" aria-label="Reminder channels">
        <button
          type="button"
          disabled={disabled}
          aria-pressed={reminderEmail}
          onClick={() => onReminderChange({ reminderEmail: !reminderEmail })}
          className={toggleClass(reminderEmail)}
        >
          <span aria-hidden="true">{reminderEmail ? "✓" : "+"}</span>
          Email reminder
        </button>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={reminderDiscord}
          onClick={() => onReminderChange({ reminderDiscord: !reminderDiscord })}
          className={toggleClass(reminderDiscord)}
        >
          <span aria-hidden="true">{reminderDiscord ? "✓" : "+"}</span>
          Discord reminder
        </button>
      </div>

      {showJoin && event.locationUrl && (
        <a
          href={event.locationUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
        >
          {event.platform === "discord" && <DiscordIcon className="h-4 w-4" />}
          Join on {platformInfo.label}
        </a>
      )}

      <AddToCalendarMenu event={event} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Event detail dialog
// ---------------------------------------------------------------------------

function EventDetail({
  event,
  timezone,
  onClose,
  onRsvp,
}: {
  event: CalendarEventData;
  timezone: string;
  onClose: () => void;
  onRsvp?: RsvpHandler;
}) {
  const [rsvpLoading, setRsvpLoading] = useState(false);

  const start = new Date(event.startTime);
  const platformInfo = getPlatformInfo(event.platform ?? null);
  const live = isEventLive(start, event.duration);
  const going = isGoing(event);

  const handleRsvp = async (status: "going" | "interested", reminders?: RsvpReminders) => {
    if (!onRsvp) return;
    setRsvpLoading(true);
    try {
      await onRsvp(event.id, status, reminders);
    } finally {
      setRsvpLoading(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-sm rounded-[var(--r-card)] border border-[var(--border-strong)] bg-[var(--surface-2)] p-5">
      {/* Header: kind badge + display-font title */}
      <div className="mb-2 min-w-0 pr-6">
        <span className="mb-2 inline-flex items-center rounded-[5px] bg-[var(--accent-tint)] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-accent">
          {getPlatformInfo(event.platform ?? null).label}
        </span>
        <DialogTitle className="font-display text-base font-semibold leading-snug text-foreground">
          {event.title}
        </DialogTitle>
        {event.isRecurring ? (
          <DialogDescription className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
            <span aria-hidden="true">&#8635;</span> Recurring event
          </DialogDescription>
        ) : (
          <DialogDescription className="sr-only">
            Event details and RSVP options.
          </DialogDescription>
        )}
      </div>

      {/* Live indicator */}
      {live && (
        <div className="mb-3 flex items-center gap-1.5 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs font-semibold text-destructive">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-destructive opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-destructive" />
          </span>
          Live now
        </div>
      )}

      {/* Time & Duration */}
      <div className="mb-2 space-y-1 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <svg className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>
            {formatEventTime(start, timezone)} &middot; {formatDuration(event.duration)}
          </span>
        </div>

        {/* Platform / Location */}
        <div className="flex items-center gap-2">
          <svg className="h-3.5 w-3.5 flex-shrink-0 text-muted-foreground/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 0115 0z" />
          </svg>
          <span>{platformInfo.label}</span>
        </div>

        {/* Who's going */}
        {event.rsvpCount > 0 && (
          <div className="flex items-center gap-2">
            {event.goingAvatars && event.goingAvatars.length > 0 ? (
              <AvatarStack avatars={event.goingAvatars} count={event.rsvpCount} />
            ) : (
              <span>{event.rsvpCount} {event.rsvpCount === 1 ? "person" : "people"} going</span>
            )}
          </div>
        )}
      </div>

      {/* Description */}
      {event.description && (
        <p className="mb-3 text-xs leading-relaxed text-muted-foreground line-clamp-3">
          {event.description}
        </p>
      )}

      {/* Host row (omitted when the creator has no display name) */}
      {event.host && (
        <div className="mb-3 flex items-center gap-3 rounded-[var(--r-ctl)] border border-border bg-[var(--surface-3)] px-3.5 py-3">
          {event.host.avatar ? (
            <img
              src={event.host.avatar}
              alt=""
              className="h-8 w-8 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-semibold text-accent">
              {event.host.name.charAt(0).toUpperCase()}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-semibold text-foreground">
              {event.host.name}
            </span>
            <span className="block text-[11.5px] text-muted-foreground">Hosting this session</span>
          </span>
          <span className="ml-auto inline-flex shrink-0 items-center rounded-full border border-border bg-[var(--accent-tint)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
            Host
          </span>
        </div>
      )}

      {/* RSVP buttons */}
      {onRsvp && (
        <div className="mb-3 flex gap-2">
          <RsvpButtons
            event={event}
            disabled={rsvpLoading}
            onRsvp={(status) => handleRsvp(status)}
            size="md"
          />
        </div>
      )}

      {/* Going: confirmation block owns reminders + join + add-to-calendar.
          Otherwise Add-to-Calendar stands alone. */}
      {going && onRsvp ? (
        <RsvpConfirmation
          event={event}
          disabled={rsvpLoading}
          onReminderChange={(reminders) => handleRsvp("going", reminders)}
        />
      ) : (
        <AddToCalendarMenu event={event} />
      )}
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Grid event pill
// ---------------------------------------------------------------------------

// Six --event-* token slots. We pick one deterministically from the event's
// platform (falling back to its id) so the same session always reads the same
// color across renders, and the month grid gains a real visual rhythm.
const EVENT_COLOR_COUNT = 6;

function getEventColorIndex(event: CalendarEventData): number {
  const seed = event.platform ?? event.id;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % EVENT_COLOR_COUNT) + 1;
}

function EventPill({
  event,
  timezone,
  onClick,
}: {
  event: CalendarEventData;
  timezone: string;
  onClick: () => void;
}) {
  const start = new Date(event.startTime);
  const timeStr = start.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  }).toLowerCase();

  const live = isEventLive(start, event.duration);
  const going = isGoing(event);
  const colorIndex = getEventColorIndex(event);
  // Going stays accent (the member's own commitment). Everything else gets a
  // per-event --event-* color instead of the old monochrome card chrome.
  const pillStyle = going
    ? undefined
    : {
        background: `var(--event-${colorIndex}-bg)`,
        borderColor: `var(--event-${colorIndex}-border)`,
        color: `var(--event-${colorIndex}-text)`,
      };

  return (
    <button
      onClick={onClick}
      style={pillStyle}
      className={`group flex w-full items-center gap-1 truncate rounded-md border px-1.5 py-0.5 text-left text-xs font-medium leading-tight transition-colors duration-150 hover:shadow-sm ${
        going
          ? "border-accent bg-accent text-accent-foreground"
          : "hover:brightness-110"
      }`}
      title={`${event.title} at ${timeStr}`}
    >
      {live && (
        <span className="relative flex h-1.5 w-1.5 flex-shrink-0">
          <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-destructive opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-destructive" />
        </span>
      )}
      {!live && !going && (
        <span
          className="h-1.5 w-1.5 flex-shrink-0 rounded-full"
          style={{ background: `var(--event-${colorIndex}-text)` }}
          aria-hidden="true"
        />
      )}
      {event.isRecurring && (
        <span className="flex-shrink-0 text-2xs opacity-60" aria-label="Recurring event">&#8635;</span>
      )}
      <span className="truncate">
        {timeStr} {event.title}
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// List view
// ---------------------------------------------------------------------------

function ListView({
  events,
  timezone,
  onRsvp,
}: {
  events: CalendarEventData[];
  timezone: string;
  onRsvp?: RsvpHandler;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rsvpLoadingId, setRsvpLoadingId] = useState<string | null>(null);

  const sorted = useMemo(
    () => [...events].sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()),
    [events],
  );

  const handleInlineRsvp = useCallback(
    async (eventId: string, status: "going" | "interested") => {
      if (!onRsvp) return;
      setRsvpLoadingId(eventId);
      try {
        await onRsvp(eventId, status);
      } finally {
        setRsvpLoadingId(null);
      }
    },
    [onRsvp],
  );

  if (sorted.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <svg className="mb-3 h-10 w-10 text-muted-foreground/40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
        </svg>
        <p className="text-sm font-medium text-muted-foreground">No events this month</p>
        <p className="mt-0.5 text-xs text-muted-foreground/70">Try navigating to a different month</p>
      </div>
    );
  }

  // Group by date
  const groups = new Map<string, CalendarEventData[]>();
  for (const ev of sorted) {
    const dateKey = new Date(ev.startTime).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      timeZone: timezone,
    });
    const arr = groups.get(dateKey) || [];
    arr.push(ev);
    groups.set(dateKey, arr);
  }

  const firstEventId = sorted[0]?.id;

  return (
    <div className="divide-y divide-border">
      {Array.from(groups.entries()).map(([dateLabel, evts]) => (
        <div key={dateLabel} className="px-5 py-3">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {dateLabel}
          </h3>
          <div className="space-y-2">
            {evts.map((event) => {
              const start = new Date(event.startTime);
              const timeStr = start.toLocaleTimeString("en-US", {
                hour: "numeric",
                minute: "2-digit",
                timeZone: timezone,
              }).toLowerCase();
              const live = isEventLive(start, event.duration);
              const isExpanded = expandedId === event.id;
              const going = isGoing(event);
              const isFirst = event.id === firstEventId;

              return (
                <div key={event.id} className="relative">
                  {/* Points at the one action that matters - only until the
                      member has actually RSVP'd to that first event */}
                  {isFirst && onRsvp && !event.userRsvp && (
                    <HandNote
                      direction="down-right"
                      className="absolute -top-9 right-24 z-10"
                    >
                      tap Going
                    </HandNote>
                  )}
                  <div
                    className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors duration-150 ${
                      going
                        ? "border-accent/50 bg-accent/10"
                        : "border-border bg-card"
                    }`}
                  >
                    {live && (
                      <span className="relative flex h-2 w-2 flex-shrink-0">
                        <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-destructive opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-destructive" />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : event.id)}
                      className="min-w-0 flex-1 text-left"
                      aria-expanded={isExpanded}
                      aria-label={`${event.title}, ${timeStr}, view details`}
                    >
                      <div className="flex items-center gap-1.5">
                        {event.isRecurring && (
                          <span className="text-xs opacity-60" aria-hidden="true">&#8635;</span>
                        )}
                        <span className={`truncate text-sm font-semibold ${going ? "text-accent" : "text-foreground"}`}>
                          {event.title}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{timeStr}</span>
                        <span>&middot;</span>
                        <span>{formatDuration(event.duration)}</span>
                        {event.goingAvatars && event.goingAvatars.length > 0 ? (
                          <>
                            <span>&middot;</span>
                            <AvatarStack avatars={event.goingAvatars} count={event.rsvpCount} />
                          </>
                        ) : event.rsvpCount > 0 ? (
                          <>
                            <span>&middot;</span>
                            <span>{event.rsvpCount} going</span>
                          </>
                        ) : null}
                      </div>
                    </button>
                    {/* Inline RSVP: no dialog needed for the core action */}
                    {onRsvp && (
                      <div className="flex flex-shrink-0 items-center gap-1.5">
                        <RsvpButtons
                          event={event}
                          disabled={rsvpLoadingId === event.id}
                          onRsvp={(status) => handleInlineRsvp(event.id, status)}
                        />
                      </div>
                    )}
                  </div>
                  {isExpanded && (
                    <EventDetail
                      event={event}
                      timezone={timezone}
                      onClose={() => setExpandedId(null)}
                      onRsvp={onRsvp}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function CalendarGrid({ events, loading, onRsvp, onMonthChange }: CalendarGridProps) {
  // Stable across renders so the hooks depending on it do not re-fire.
  const today = useMemo(() => new Date(), []);
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [viewMode, setViewMode] = useState<"grid" | "list">("list");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [focusedDayIndex, setFocusedDayIndex] = useState<number | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  const timezone = useMemo(getUserTimezone, []);

  // Restore a previously chosen view after mount (list is the SSR-safe default).
  useEffect(() => {
    try {
      const stored = localStorage.getItem(VIEW_MODE_STORAGE_KEY);
      if (stored === "grid" || stored === "list") setViewMode(stored);
    } catch {
      // Storage unavailable: keep the list default
    }
  }, []);

  const handleViewModeChange = useCallback((value: string) => {
    const mode = value as "grid" | "list";
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // Storage unavailable: the choice just won't persist
    }
  }, []);

  const goToPrevMonth = useCallback(() => {
    const newMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const newYear = currentMonth === 0 ? currentYear - 1 : currentYear;
    setCurrentMonth(newMonth);
    setCurrentYear(newYear);
    setSelectedEventId(null);
    onMonthChange?.(newMonth + 1, newYear);
  }, [currentMonth, currentYear, onMonthChange]);

  const goToNextMonth = useCallback(() => {
    const newMonth = currentMonth === 11 ? 0 : currentMonth + 1;
    const newYear = currentMonth === 11 ? currentYear + 1 : currentYear;
    setCurrentMonth(newMonth);
    setCurrentYear(newYear);
    setSelectedEventId(null);
    onMonthChange?.(newMonth + 1, newYear);
  }, [currentMonth, currentYear, onMonthChange]);

  const goToToday = useCallback(() => {
    setCurrentYear(today.getFullYear());
    setCurrentMonth(today.getMonth());
    setSelectedEventId(null);
    onMonthChange?.(today.getMonth() + 1, today.getFullYear());
  }, [today, onMonthChange]);

  // Build calendar days
  const calendarDays = useMemo(() => {
    const daysInMonth = getDaysInMonth(currentYear, currentMonth);
    const firstDay = getFirstDayOfMonth(currentYear, currentMonth);
    const daysInPrevMonth = getDaysInMonth(
      currentMonth === 0 ? currentYear - 1 : currentYear,
      currentMonth === 0 ? 11 : currentMonth - 1,
    );

    const days: Array<{
      day: number;
      month: number;
      year: number;
      isCurrentMonth: boolean;
      isToday: boolean;
      dateStr: string;
    }> = [];

    // Previous month trailing days
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const m = currentMonth === 0 ? 11 : currentMonth - 1;
      const y = currentMonth === 0 ? currentYear - 1 : currentYear;
      days.push({
        day: d,
        month: m,
        year: y,
        isCurrentMonth: false,
        isToday: false,
        dateStr: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const isToday =
        d === today.getDate() &&
        currentMonth === today.getMonth() &&
        currentYear === today.getFullYear();
      days.push({
        day: d,
        month: currentMonth,
        year: currentYear,
        isCurrentMonth: true,
        isToday,
        dateStr: `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      });
    }

    // Fill remaining
    const remaining = 7 - (days.length % 7);
    if (remaining < 7) {
      for (let d = 1; d <= remaining; d++) {
        const m = currentMonth === 11 ? 0 : currentMonth + 1;
        const y = currentMonth === 11 ? currentYear + 1 : currentYear;
        days.push({
          day: d,
          month: m,
          year: y,
          isCurrentMonth: false,
          isToday: false,
          dateStr: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
        });
      }
    }

    return days;
  }, [currentYear, currentMonth, today]);

  // Map events to date strings (using user timezone)
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventData[]>();
    for (const event of events) {
      const start = new Date(event.startTime);
      // Format in user's timezone to get the correct local date
      const localDate = start.toLocaleDateString("en-CA", { timeZone: timezone }); // en-CA gives YYYY-MM-DD
      const existing = map.get(localDate) || [];
      existing.push(event);
      map.set(localDate, existing);
    }
    return map;
  }, [events, timezone]);

  // Timezone display
  const timeZoneStr = useMemo(() => {
    try {
      const now = new Date();
      const hours = now.getHours();
      const mins = now.getMinutes();
      const ampm = hours >= 12 ? "pm" : "am";
      const h = hours % 12 || 12;
      const m = String(mins).padStart(2, "0");
      const tzName = timezone.replace(/_/g, " ").split("/").pop();
      return `${h}:${m}${ampm} ${tzName} time`;
    } catch {
      return "";
    }
  }, [timezone]);

  // Keyboard navigation
  useEffect(() => {
    if (viewMode !== "grid") return;

    function handleKeyDown(e: KeyboardEvent) {
      if (focusedDayIndex === null) return;
      const totalDays = calendarDays.length;

      let next = focusedDayIndex;
      switch (e.key) {
        case "ArrowRight":
          next = Math.min(focusedDayIndex + 1, totalDays - 1);
          e.preventDefault();
          break;
        case "ArrowLeft":
          next = Math.max(focusedDayIndex - 1, 0);
          e.preventDefault();
          break;
        case "ArrowDown":
          next = Math.min(focusedDayIndex + 7, totalDays - 1);
          e.preventDefault();
          break;
        case "ArrowUp":
          next = Math.max(focusedDayIndex - 7, 0);
          e.preventDefault();
          break;
        default:
          return;
      }
      setFocusedDayIndex(next);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [focusedDayIndex, calendarDays.length, viewMode]);

  // Focus the cell when focusedDayIndex changes
  useEffect(() => {
    if (focusedDayIndex !== null && gridRef.current) {
      const cell = gridRef.current.querySelector(`[data-day-index="${focusedDayIndex}"]`) as HTMLElement | null;
      cell?.focus();
    }
  }, [focusedDayIndex]);

  const selectedEvent = selectedEventId ? events.find((e) => e.id === selectedEventId) ?? null : null;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-border bg-[var(--surface-2)]/40 px-5 py-4">
        {/* Today button */}
        <button
          onClick={goToToday}
          className="rounded-lg border border-border bg-card px-3.5 py-1.5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
        >
          Today
        </button>

        {/* Month navigation */}
        <div className="flex items-center gap-4">
          <button
            onClick={goToPrevMonth}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Previous month"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="text-center">
            <h2 className="text-base font-bold font-display text-foreground">
              {MONTH_NAMES[currentMonth]} {currentYear}
            </h2>
            <p className="text-xs text-muted-foreground">{timeZoneStr}</p>
          </div>
          <button
            onClick={goToNextMonth}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Next month"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* View mode toggle */}
        <Tabs value={viewMode} onValueChange={handleViewModeChange}>
          <TabsList aria-label="Calendar view">
            <TabsTrigger value="list" className="w-9 flex-none px-0" aria-label="List view">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </TabsTrigger>
            <TabsTrigger value="grid" className="w-9 flex-none px-0" aria-label="Grid view">
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
              </svg>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Loading state */}
      {loading && (
        <div>
          <LoadingState label="Loading events..." />
        </div>
      )}

      {/* List view */}
      {!loading && viewMode === "list" && (
        <div>
          <ListView events={events} timezone={timezone} onRsvp={onRsvp} />
        </div>
      )}

      {/* Grid view */}
      {!loading && viewMode === "grid" && (
        <>
          {/* Day-of-week headers */}
          <div className="grid grid-cols-7">
            {DAYS_OF_WEEK.map((day) => (
              <div
                key={day}
                className="border-b border-r border-border bg-[var(--surface-2)]/40 px-3 py-2 text-center text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground last:border-r-0"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7" ref={gridRef} role="grid" aria-label="Calendar">
            {calendarDays.map((cell, index) => {
              const dayEvents = eventsByDate.get(cell.dateStr) || [];
              const isLastInRow = (index + 1) % 7 === 0;
              const isInLastRow = index >= calendarDays.length - 7;
              const isFocused = focusedDayIndex === index;

              return (
                <div
                  key={`${cell.dateStr}-${index}`}
                  data-day-index={index}
                  tabIndex={cell.isCurrentMonth ? 0 : -1}
                  role="gridcell"
                  aria-label={`${MONTH_NAMES[cell.month]} ${cell.day}, ${cell.year}${dayEvents.length ? `, ${dayEvents.length} event${dayEvents.length > 1 ? "s" : ""}` : ""}`}
                  onFocus={() => setFocusedDayIndex(index)}
                  className={`relative min-h-[116px] px-2.5 py-2 outline-none transition-colors lg:min-h-[132px] ${
                    !isLastInRow ? "border-r border-border" : ""
                  } ${!isInLastRow ? "border-b border-border" : ""} ${
                    isFocused ? "ring-2 ring-inset ring-accent/50" : ""
                  } ${cell.isToday ? "bg-accent/10 ring-1 ring-inset ring-accent/30" : ""} ${
                    dayEvents.length > 0
                      ? "before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-accent/40"
                      : ""
                  }`}
                >
                  {/* Day number */}
                  <div className="flex items-start">
                    {cell.isToday ? (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
                        {cell.day}
                      </span>
                    ) : (
                      <span
                        className={`text-sm ${
                          cell.isCurrentMonth
                            ? "font-medium text-foreground"
                            : "text-muted-foreground/50"
                        }`}
                      >
                        {cell.day}
                      </span>
                    )}
                  </div>

                  {/* Event pills */}
                  {dayEvents.length > 0 && (
                    <div className="mt-1 space-y-0.5">
                      {dayEvents.slice(0, 2).map((event) => (
                        <EventPill
                          key={event.id}
                          event={event}
                          timezone={timezone}
                          onClick={() =>
                            setSelectedEventId(
                              selectedEventId === event.id ? null : event.id,
                            )
                          }
                        />
                      ))}
                      {dayEvents.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setSelectedEventId(dayEvents[2].id)}
                          className="block w-full rounded text-2xs font-medium text-accent transition-colors hover:bg-accent/10"
                        >
                          +{dayEvents.length - 2} more
                        </button>
                      )}
                    </div>
                  )}

                  {/* Event detail popover */}
                  {selectedEvent && dayEvents.some((e) => e.id === selectedEventId) && (
                    <EventDetail
                      event={selectedEvent}
                      timezone={timezone}
                      onClose={() => setSelectedEventId(null)}
                      onRsvp={onRsvp}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
