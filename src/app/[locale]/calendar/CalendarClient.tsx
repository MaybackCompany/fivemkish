"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Link from "next/link";
import { MemberShell } from "@/components/account/MemberShell";
import { VipCallBookButton } from "@/components/CalEmbed";
import { DcSurface } from "@/components/dc/DcSurface";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useUser } from "@/providers/UserProvider";
import {
  isEventLive,
  formatEventTime,
  formatDuration,
  getPlatformInfo,
} from "@/lib/events";
import type { CalendarEventData } from "@/lib/calendar-events";
import type { VipCallQuota } from "@/lib/vip-call-quota";

interface CalendarClientProps {
  initialEvents: CalendarEventData[];
  initialUpcoming: CalendarEventData[];
  initialMonth: number;
  initialYear: number;
  initialError: string | null;
  initialVipCallQuota: VipCallQuota;
}

interface RsvpReminders {
  reminderEmail?: boolean;
  reminderDiscord?: boolean;
}

// ---------------------------------------------------------------------------
// Category model — maps a real event onto the design's four color buckets.
//   live    -> accent      (real-time calls / streams)
//   work    -> accent-2    (workshops, clinics, deep-dives)
//   office  -> ok          (office hours, Q&A, drop-ins)
//   past    -> muted       (anything already finished)
// ---------------------------------------------------------------------------

type CategoryKey = "live" | "work" | "office" | "past";

interface CategoryStyle {
  /** Solid color token for dots + chip text. */
  color: string;
  /** Soft background token for chip fill. */
  soft: string;
  label: string;
}

const CATEGORY_STYLES: Record<CategoryKey, CategoryStyle> = {
  live: { color: "var(--accent)", soft: "var(--accent-soft)", label: "Live calls" },
  work: { color: "var(--accent-2)", soft: "oklch(.74 .14 222 / .15)", label: "Workshops" },
  office: { color: "var(--ok)", soft: "var(--ok-soft)", label: "Office hours" },
  past: { color: "var(--muted)", soft: "var(--surface-3)", label: "Past" },
};

// Calendars list order (Past is derived, not a user-facing filter row).
const FILTERABLE_CATEGORIES: CategoryKey[] = ["live", "work", "office"];

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const MONTH_ABBR = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

type ViewMode = "Month" | "Agenda";

/**
 * Derive the design category for a real event.
 * Past events (already ended) always read as "past"; otherwise platform and
 * title keywords pick between live / workshop / office hours.
 */
function categoryOf(event: CalendarEventData, nowMs: number): CategoryKey {
  const start = new Date(event.startTime).getTime();
  const end = start + event.duration * 60_000;
  if (end < nowMs) return "past";

  const haystack = `${event.title} ${event.description ?? ""}`.toLowerCase();
  if (/office hour|q&a|q and a|drop[- ]?in|ama/.test(haystack)) return "office";
  if (/workshop|clinic|deep[- ]?dive|review|masterclass|bootcamp/.test(haystack)) return "work";
  return "live";
}

/** Local YYYY-MM-DD key in the viewer's timezone for grid bucketing. */
function localDateKey(iso: string, timezone: string): string {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: timezone });
}

function eventOccurrenceKey(event: CalendarEventData): string {
  return event.occurrenceId ?? event.id;
}

interface MonthCell {
  day: number;
  inMonth: boolean;
  isToday: boolean;
  dateKey: string;
  events: CalendarEventData[];
}

export default function CalendarClient({
  initialEvents,
  initialUpcoming,
  initialMonth,
  initialYear,
  initialError,
  initialVipCallQuota,
}: CalendarClientProps): React.JSX.Element {
  const { user: me } = useUser();
  const canCreateEvents = me?.isAdmin ?? false;

  const now = useMemo(() => new Date(), []);
  const [view, setView] = useState<ViewMode>("Month");
  const [month, setMonth] = useState(initialMonth); // 0-based
  const [year, setYear] = useState(initialYear);

  const [events, setEvents] = useState(initialEvents);
  const [upcoming, setUpcoming] = useState(initialUpcoming);
  const [error, setError] = useState<string | null>(initialError);
  const [loading, setLoading] = useState(false);
  const shouldFetchMonth = useRef(false);

  // Category filter — toggling a calendar hides its chips and upcoming rows.
  const [hidden, setHidden] = useState<Set<CategoryKey>>(() => new Set());

  // Detail dialog — opening a chip or upcoming row shows the event.
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const timezone = useMemo(
    () =>
      typeof window !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : "UTC",
    [],
  );

  const nowMs = now.getTime();

  // Fetch the displayed month (API month is 1-based).
  const fetchMonth = useCallback(async (m: number, y: number) => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/events?month=${m + 1}&year=${y}`);
      if (!res.ok) throw new Error("Failed to load events");
      const data: CalendarEventData[] = await res.json();
      setEvents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUpcoming = useCallback(async () => {
    try {
      const res = await fetch("/api/events?upcoming=true");
      if (!res.ok) throw new Error("Failed to load upcoming events");
      const data: CalendarEventData[] = await res.json();
      setUpcoming(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load upcoming events");
      setUpcoming([]);
    }
  }, []);

  useEffect(() => {
    if (!shouldFetchMonth.current) return;
    void fetchMonth(month, year);
  }, [month, year, fetchMonth]);

  const retry = useCallback(async () => {
    await Promise.all([fetchMonth(month, year), fetchUpcoming()]);
  }, [fetchMonth, fetchUpcoming, month, year]);

  // RSVP toggle for the detail dialog. Optimistically updates both lists.
  const handleRsvp = useCallback(
    async (
      eventId: string,
      status: "going" | "interested",
      reminders: RsvpReminders = {},
    ) => {
      try {
        const res = await fetch(`/api/events/${eventId}/rsvp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status, ...reminders }),
        });
        if (!res.ok) throw new Error("Failed to update RSVP");
        const apply = (list: CalendarEventData[]) =>
          list.map((e) => {
            if (e.id !== eventId) return e;
            const wasGoing = e.userRsvp?.status === "going";
            const isGoing = status === "going";
            const delta = isGoing === wasGoing ? 0 : isGoing ? 1 : -1;
            return {
              ...e,
              userRsvp: {
                status,
                reminderEmail:
                  reminders.reminderEmail ?? e.userRsvp?.reminderEmail ?? true,
                reminderDiscord:
                  reminders.reminderDiscord ?? e.userRsvp?.reminderDiscord ?? false,
              },
              rsvpCount: Math.max(0, e.rsvpCount + delta),
            };
          });
        setEvents(apply);
        setUpcoming(apply);
      } catch {
        setError("RSVP failed, please try again");
      }
    },
    [],
  );

  const goPrev = useCallback(() => {
    shouldFetchMonth.current = true;
    setMonth((m) => (m === 0 ? 11 : m - 1));
    setYear((y) => (month === 0 ? y - 1 : y));
  }, [month]);

  const goNext = useCallback(() => {
    shouldFetchMonth.current = true;
    setMonth((m) => (m === 11 ? 0 : m + 1));
    setYear((y) => (month === 11 ? y + 1 : y));
  }, [month]);

  const goToday = useCallback(() => {
    shouldFetchMonth.current = true;
    setMonth(now.getMonth());
    setYear(now.getFullYear());
  }, [now]);

  const toggleCategory = useCallback((key: CategoryKey) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  // Events bucketed by local date, filtered by the active calendar toggles.
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventData[]>();
    for (const ev of events) {
      const cat = categoryOf(ev, nowMs);
      // "past" is derived from "live" gating, so a hidden live filter also
      // hides past live calls; keep past visible unless its base cat is hidden.
      if (cat !== "past" && hidden.has(cat)) continue;
      const key = localDateKey(ev.startTime, timezone);
      const arr = map.get(key) ?? [];
      arr.push(ev);
      map.set(key, arr);
    }
    return map;
  }, [events, timezone, hidden, nowMs]);

  // 42-cell (6-week) grid for the displayed month.
  const cells = useMemo<MonthCell[]>(() => {
    const first = new Date(year, month, 1);
    const startDow = first.getDay(); // 0=Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    const out: MonthCell[] = [];
    for (let i = 0; i < 42; i++) {
      const dnum = i - startDow + 1;
      const inMonth = dnum >= 1 && dnum <= daysInMonth;
      const cellDate = new Date(year, month, dnum);
      const dateKey = `${cellDate.getFullYear()}-${String(cellDate.getMonth() + 1).padStart(2, "0")}-${String(cellDate.getDate()).padStart(2, "0")}`;
      out.push({
        day: cellDate.getDate(),
        inMonth,
        isToday: inMonth && dateKey === todayKey,
        dateKey,
        events: inMonth ? eventsByDate.get(dateKey) ?? [] : [],
      });
    }
    return out;
  }, [year, month, now, eventsByDate]);

  // Upcoming rail rows (filtered the same way as the grid).
  const upcomingRows = useMemo(() => {
    return upcoming
      .filter((ev) => {
        const cat = categoryOf(ev, nowMs);
        return cat === "past" ? true : !hidden.has(cat);
      })
      .slice(0, 6)
      .map((ev) => {
        const start = new Date(ev.startTime);
        const cat = categoryOf(ev, nowMs);
        const dayNum = Number(start.toLocaleDateString("en-US", { day: "numeric", timeZone: timezone }));
        const monthIdx = Number(start.toLocaleDateString("en-US", { month: "numeric", timeZone: timezone })) - 1;
        const time = start.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          timeZone: timezone,
        });
        const tzShort = timezone.split("/").pop()?.replace(/_/g, " ") ?? timezone;
        return {
          id: eventOccurrenceKey(ev),
          day: String(dayNum),
          mon: MONTH_ABBR[monthIdx] ?? "",
          title: ev.title,
          meta: `${time} · ${tzShort}`,
          color: CATEGORY_STYLES[cat].color,
          live: isEventLive(start, ev.duration),
        };
      });
  }, [upcoming, timezone, hidden, nowMs]);

  // Per-category counts for the Calendars filter list (this month).
  const counts = useMemo(() => {
    const c: Record<CategoryKey, number> = { live: 0, work: 0, office: 0, past: 0 };
    for (const ev of events) c[categoryOf(ev, nowMs)] += 1;
    return c;
  }, [events, nowMs]);

  const monthLabel = `${MONTH_NAMES[month]} ${year}`;

  const selectedEvent = useMemo(() => {
    if (!selectedId) return null;
    return (
      events.find((event) => eventOccurrenceKey(event) === selectedId) ??
      upcoming.find((event) => eventOccurrenceKey(event) === selectedId) ??
      null
    );
  }, [selectedId, events, upcoming]);

  return (
    <MemberShell>
      <DcSurface>
        <main
          id="main-content"
          style={{ maxWidth: 1320, margin: "0 auto", padding: "18px 22px" }}
        >
          {/* TOOLBAR */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
              flexWrap: "wrap",
              margin: "14px 2px 22px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Previous month"
                  style={arrowBtn}
                >
                  <ChevronLeft />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Next month"
                  style={arrowBtn}
                >
                  <ChevronRight />
                </button>
              </div>
              <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-.03em", margin: 0 }}>
                {monthLabel}
              </h1>
              <button type="button" onClick={goToday} style={todayBtn}>
                Today
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                role="group"
                aria-label="Calendar view"
                style={{
                  display: "flex",
                  gap: 3,
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  padding: 3,
                }}
              >
                {(["Month", "Agenda"] as ViewMode[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setView(v)}
                    aria-pressed={view === v}
                    style={segStyle(view === v)}
                  >
                    {v}
                  </button>
                ))}
              </div>
              {initialVipCallQuota.eligible ? (
                <VipCallBookButton
                  className="dc-private-booking"
                  disabled={initialVipCallQuota.remaining === 0}
                >
                  {initialVipCallQuota.remaining > 0
                    ? `Request private call · ${initialVipCallQuota.remaining} left this month`
                    : "Two private calls requested this month"}
                </VipCallBookButton>
              ) : null}
              {canCreateEvents && (
                <Link href="/admin/events" style={newEventBtn}>
                  <Plus />
                  New event
                </Link>
              )}
            </div>
          </div>

          {error && (
            <div role="alert" style={errorBar}>
              <span>{error}</span>
              <button type="button" onClick={() => void retry()} style={retryBtn}>
                Retry
              </button>
            </div>
          )}

          <div className="dc-cal-cols">
            {/* MONTH GRID */}
            <div style={gridCard}>
              {view === "Month" && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(7,1fr)",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  {WEEKDAYS.map((d) => (
                    <div key={d} className="dc-mono" style={weekdayCell}>
                      {d.toUpperCase()}
                    </div>
                  ))}
                </div>
              )}

              {loading ? (
                <div role="status" aria-live="polite" style={statePanel}>
                  Loading {monthLabel} events…
                </div>
              ) : view === "Month" ? (
                <>
                  {!error && events.length === 0 && (
                    <div style={emptyState}>
                      No events scheduled for {monthLabel}. New sessions will appear here.
                    </div>
                  )}
                <div
                  role="grid"
                  aria-label={`${monthLabel} calendar`}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(7,1fr)",
                    gridAutoRows: "1fr",
                  }}
                >
                  {cells.map((cell, i) => {
                    const shown = cell.events.slice(0, 2);
                    const moreCount = cell.events.length - shown.length;
                    return (
                      <div key={`${cell.dateKey}-${i}`} role="gridcell" style={cellStyle(cell, i)}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "flex-end",
                            marginBottom: 6,
                          }}
                        >
                          <span className="dc-mono" style={numStyle(cell)}>
                            {cell.day}
                          </span>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                          {shown.map((ev) => {
                            const occurrenceKey = eventOccurrenceKey(ev);
                            const cat = categoryOf(ev, nowMs);
                            const sty = CATEGORY_STYLES[cat];
                            return (
                              <button
                                key={occurrenceKey}
                                type="button"
                                onClick={() => setSelectedId(occurrenceKey)}
                                title={ev.title}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 6,
                                  padding: "3px 7px",
                                  borderRadius: 6,
                                  border: 0,
                                  width: "100%",
                                  textAlign: "left",
                                  cursor: "pointer",
                                  font: "inherit",
                                  fontSize: 11,
                                  fontWeight: 600,
                                  background: sty.soft,
                                  color: sty.color,
                                  lineHeight: 1.3,
                                }}
                              >
                                <span style={chipDot} />
                                <span
                                  style={{
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {ev.title}
                                </span>
                              </button>
                            );
                          })}
                          {moreCount > 0 && (
                            <span className="dc-mono" style={moreStyle}>
                              {`+${moreCount} more`}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                </>
              ) : (
                <CompactAgenda
                  events={events}
                  timezone={timezone}
                  nowMs={nowMs}
                  hidden={hidden}
                  onSelect={setSelectedId}
                />
              )}
            </div>

            {/* RAIL */}
            <div className="dc-cal-rail" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div style={railCard}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Upcoming</div>
                {upcomingRows.length === 0 ? (
                  <p style={{ fontSize: 12.5, color: "var(--muted)", padding: "12px 0" }}>
                    No upcoming events
                  </p>
                ) : (
                  upcomingRows.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => setSelectedId(row.id)}
                      style={upcomingRow}
                    >
                      <div style={dateTile}>
                        <span
                          className="dc-mono"
                          style={{ fontSize: 16, fontWeight: 700, lineHeight: 1 }}
                        >
                          {row.day}
                        </span>
                        <span
                          className="dc-mono"
                          style={{ fontSize: 9, color: "var(--muted)", letterSpacing: "0" }}
                        >
                          {row.mon}
                        </span>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 13.5,
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {row.title}
                        </div>
                        <div
                          style={{
                            fontSize: 11.5,
                            color: "var(--muted)",
                            marginTop: 3,
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: 999,
                              background: row.live ? "var(--crit)" : row.color,
                            }}
                          />
                          {row.meta}
                        </div>
                      </div>
                    </button>
                  ))
                )}
                {canCreateEvents && (
                  <Link href="/admin/events" style={viewAllLink}>
                    View all events
                    <ArrowRight />
                  </Link>
                )}
              </div>

              <div style={railCard}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Calendars</div>
                {FILTERABLE_CATEGORIES.map((key) => {
                  const sty = CATEGORY_STYLES[key];
                  const active = !hidden.has(key);
                  return (
                    <label key={key} style={calendarRow}>
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleCategory(key)}
                        style={{ position: "absolute", opacity: 0, width: 0, height: 0 }}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 6,
                          background: active ? sty.color : "transparent",
                          border: active ? "0" : "1px solid var(--border-2)",
                          display: "grid",
                          placeItems: "center",
                          flexShrink: 0,
                        }}
                      >
                        {active && <Check />}
                      </span>
                      <span style={{ flex: 1, fontSize: 13, color: "var(--text-2)" }}>
                        {sty.label}
                      </span>
                      <span className="dc-mono" style={{ fontSize: 11, color: "var(--faint)" }}>
                        {counts[key]}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
      </DcSurface>

      {selectedEvent && (
        <EventDialog
          event={selectedEvent}
          timezone={timezone}
          nowMs={nowMs}
          onClose={() => setSelectedId(null)}
          onRsvp={handleRsvp}
        />
      )}

      <style>{`
        .dc-cal-cols {
          display: grid;
          grid-template-columns: 1fr 320px;
          gap: 22px;
          align-items: start;
        }
        .dc-private-booking {
          height: 38px;
          padding: 0 14px;
          border-radius: 10px;
          border: 1px solid var(--border-2);
          background: var(--surface);
          color: var(--text);
          font: inherit;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
        }
        @media (max-width: 1080px) {
          .dc-cal-cols { grid-template-columns: 1fr; }
          .dc-cal-rail { display: none; }
        }
      `}</style>
    </MemberShell>
  );
}

// ---------------------------------------------------------------------------
// Chronological agenda for the displayed month.
// ---------------------------------------------------------------------------

function CompactAgenda({
  events,
  timezone,
  nowMs,
  hidden,
  onSelect,
}: {
  events: CalendarEventData[];
  timezone: string;
  nowMs: number;
  hidden: Set<CategoryKey>;
  onSelect: (id: string) => void;
}): React.JSX.Element {
  const rows = useMemo(() => {
    return [...events]
      .filter((ev) => {
        const cat = categoryOf(ev, nowMs);
        return cat === "past" ? true : !hidden.has(cat);
      })
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }, [events, hidden, nowMs]);

  if (rows.length === 0) {
    return (
      <div style={{ padding: "48px 20px", textAlign: "center", color: "var(--muted)", fontSize: 13 }}>
        No events this month
      </div>
    );
  }

  return (
    <div>
      {rows.map((ev) => {
        const occurrenceKey = eventOccurrenceKey(ev);
        const cat = categoryOf(ev, nowMs);
        const sty = CATEGORY_STYLES[cat];
        const start = new Date(ev.startTime);
        const label = start.toLocaleString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZone: timezone,
        });
        return (
          <button
            key={occurrenceKey}
            type="button"
            onClick={() => onSelect(occurrenceKey)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "14px 18px",
              borderBottom: "1px solid var(--border)",
              width: "100%",
              background: "transparent",
              border: 0,
              borderBottomWidth: 1,
              borderBottomStyle: "solid",
              borderBottomColor: "var(--border)",
              textAlign: "left",
              cursor: "pointer",
              font: "inherit",
              color: "inherit",
            }}
          >
            <span
              style={{ width: 8, height: 8, borderRadius: 999, background: sty.color, flexShrink: 0 }}
            />
            <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 600 }}>
              {ev.title}
            </span>
            <span className="dc-mono" style={{ fontSize: 11.5, color: "var(--muted)", whiteSpace: "nowrap" }}>
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Event detail dialog — design-token styled, wired to the real RSVP route.
// ---------------------------------------------------------------------------

function EventDialog({
  event,
  timezone,
  nowMs,
  onClose,
  onRsvp,
}: {
  event: CalendarEventData;
  timezone: string;
  nowMs: number;
  onClose: () => void;
  onRsvp: (
    id: string,
    status: "going" | "interested",
    reminders?: RsvpReminders,
  ) => Promise<void>;
}): React.JSX.Element {
  const [busy, setBusy] = useState(false);
  const start = new Date(event.startTime);
  const live = isEventLive(start, event.duration);
  const cat = categoryOf(event, nowMs);
  const sty = CATEGORY_STYLES[cat];
  const platform = getPlatformInfo(event.platform ?? null);
  const going = event.userRsvp?.status === "going";
  const interested = event.userRsvp?.status === "interested";

  const rsvp = async (
    status: "going" | "interested",
    reminders?: RsvpReminders,
  ) => {
    setBusy(true);
    try {
      await onRsvp(event.id, status, reminders);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent
        className="dc-surface"
        style={{
          maxWidth: 380,
          background: "var(--surface)",
          border: "1px solid var(--border)",
          borderRadius: 18,
          padding: 20,
          boxShadow: "var(--shadow)",
          color: "var(--text)",
        }}
      >
        <span
          className="dc-mono"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 10.5,
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0",
            color: sty.color,
          }}
        >
          <span style={{ width: 7, height: 7, borderRadius: 999, background: sty.color }} />
          {sty.label}
        </span>
        <DialogTitle
          style={{ marginTop: 8, fontSize: 17, fontWeight: 700, letterSpacing: "-.02em", lineHeight: 1.25 }}
        >
          {event.title}
        </DialogTitle>
        {event.isRecurring && (
          <p style={{ marginTop: 4, fontSize: 11.5, color: "var(--muted)" }}>
            Recurring event
          </p>
        )}

        {live && (
          <div
            style={{
              marginTop: 10,
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              padding: "4px 10px",
              borderRadius: 8,
              background: "var(--crit-soft)",
              color: "var(--crit)",
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            <span style={{ width: 7, height: 7, borderRadius: 999, background: "var(--crit)" }} />
            Live now
          </div>
        )}

        <DialogDescription
          style={{ marginTop: 12, fontSize: 13, color: "var(--text-2)", lineHeight: 1.5 }}
        >
          {formatEventTime(start, timezone)} · {formatDuration(event.duration)} · {platform.label}
        </DialogDescription>

        {event.description && (
          <p style={{ marginTop: 10, fontSize: 12.5, color: "var(--muted)", lineHeight: 1.55 }}>
            {event.description}
          </p>
        )}

        <div style={{ marginTop: 16, display: "flex", gap: 8 }}>
          <button
            type="button"
            disabled={busy}
            onClick={() => rsvp("going")}
            aria-pressed={going}
            style={{
              flex: 1,
              height: 38,
              borderRadius: 10,
              border: going ? "1px solid var(--border-2)" : 0,
              background: going ? "transparent" : "var(--accent)",
              color: going ? "var(--text)" : "#fff",
              font: "inherit",
              fontSize: 13,
              fontWeight: 600,
              cursor: busy ? "default" : "pointer",
              opacity: busy ? 0.6 : 1,
            }}
          >
            {going ? "You're going" : "RSVP: I'm going"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => rsvp("interested")}
            aria-pressed={interested}
            style={{
              height: 38,
              padding: "0 16px",
              borderRadius: 10,
              border: "1px solid var(--border-2)",
              background: interested ? "var(--accent-soft)" : "transparent",
              color: interested ? "var(--accent)" : "var(--text)",
              font: "inherit",
              fontSize: 13,
              fontWeight: 600,
              cursor: busy ? "default" : "pointer",
              opacity: busy ? 0.6 : 1,
            }}
          >
            Interested
          </button>
        </div>

        {going && (
          <div
            role="group"
            aria-label="Reminder channels"
            style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}
          >
            <button
              type="button"
              disabled={busy}
              aria-pressed={event.userRsvp?.reminderEmail ?? true}
              onClick={() =>
                rsvp("going", {
                  reminderEmail: !(event.userRsvp?.reminderEmail ?? true),
                })
              }
              style={reminderBtn(event.userRsvp?.reminderEmail ?? true)}
            >
              Email reminder
            </button>
            <button
              type="button"
              disabled={busy}
              aria-pressed={event.userRsvp?.reminderDiscord ?? false}
              onClick={() =>
                rsvp("going", {
                  reminderDiscord: !(event.userRsvp?.reminderDiscord ?? false),
                })
              }
              style={reminderBtn(event.userRsvp?.reminderDiscord ?? false)}
            >
              Discord reminder
            </button>
          </div>
        )}

        {event.locationUrl && (
          <a
            href={event.locationUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              marginTop: 10,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              height: 38,
              borderRadius: 10,
              background: live ? "var(--accent)" : "var(--surface-2)",
              border: live ? 0 : "1px solid var(--border)",
              color: live ? "#fff" : "var(--text)",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            {live ? `Join now on ${platform.label}` : `Open ${platform.label} link`}
          </a>
        )}
        <a href={`/api/events/${event.id}/ical`} download style={icalLink}>
          Export iCal (.ics)
        </a>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Inline icon set (stroke icons matching the design export)
// ---------------------------------------------------------------------------

function ChevronLeft(): React.JSX.Element {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

function ChevronRight(): React.JSX.Element {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

function Plus(): React.JSX.Element {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function ArrowRight(): React.JSX.Element {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function Check(): React.JSX.Element {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Static style objects (design-faithful)
// ---------------------------------------------------------------------------

const arrowBtn: React.CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: 10,
  background: "var(--surface)",
  border: "1px solid var(--border)",
  color: "var(--text-2)",
  display: "grid",
  placeItems: "center",
  cursor: "pointer",
};

const todayBtn: React.CSSProperties = {
  height: 32,
  padding: "0 13px",
  borderRadius: 9,
  background: "var(--surface)",
  border: "1px solid var(--border)",
  color: "var(--text)",
  font: "inherit",
  fontSize: 12.5,
  fontWeight: 600,
  cursor: "pointer",
};

const newEventBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 7,
  height: 38,
  padding: "0 16px",
  borderRadius: 10,
  background: "var(--accent)",
  color: "#fff",
  border: 0,
  font: "inherit",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
  boxShadow: "0 8px 20px -10px var(--accent-line)",
};

function segStyle(active: boolean): React.CSSProperties {
  return {
    height: 30,
    padding: "0 14px",
    borderRadius: 8,
    border: 0,
    cursor: "pointer",
    font: "inherit",
    fontSize: 12.5,
    fontWeight: 600,
    background: active ? "var(--accent)" : "transparent",
    color: active ? "#fff" : "var(--muted)",
    transition: "color 150ms ease",
  };
}

const gridCard: React.CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 18,
  overflow: "hidden",
  boxShadow: "var(--shadow)",
};

const railCard: React.CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 16,
  padding: 18,
  boxShadow: "var(--shadow)",
};

const weekdayCell: React.CSSProperties = {
  padding: "12px 0",
  textAlign: "center",
  fontSize: 10.5,
  letterSpacing: "0",
  textTransform: "uppercase",
  color: "var(--faint)",
};

const chipDot: React.CSSProperties = {
  width: 5,
  height: 5,
  borderRadius: 999,
  background: "currentColor",
  flexShrink: 0,
};

const moreStyle: React.CSSProperties = {
  fontSize: 10.5,
  color: "var(--muted)",
  paddingLeft: 2,
};

const upcomingRow: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 13,
  padding: "12px 0",
  borderBottom: "1px solid var(--border)",
  width: "100%",
  background: "transparent",
  border: 0,
  borderBottomWidth: 1,
  borderBottomStyle: "solid",
  borderBottomColor: "var(--border)",
  textAlign: "left",
  cursor: "pointer",
  font: "inherit",
  color: "inherit",
};

const dateTile: React.CSSProperties = {
  width: 44,
  height: 44,
  borderRadius: 12,
  background: "var(--surface-2)",
  border: "1px solid var(--border)",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
};

const viewAllLink: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  fontSize: 12.5,
  fontWeight: 600,
  color: "var(--accent)",
  marginTop: 12,
};

const calendarRow: React.CSSProperties = {
  position: "relative",
  display: "flex",
  alignItems: "center",
  gap: 11,
  padding: "9px 0",
  cursor: "pointer",
};

const errorBar: React.CSSProperties = {
  marginBottom: 16,
  borderRadius: 10,
  border: "1px solid var(--crit)",
  background: "var(--crit-soft)",
  color: "var(--crit)",
  padding: "10px 14px",
  fontSize: 13,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
};

const retryBtn: React.CSSProperties = {
  border: "1px solid currentColor",
  borderRadius: 8,
  background: "transparent",
  color: "inherit",
  padding: "4px 10px",
  font: "inherit",
  fontWeight: 700,
  cursor: "pointer",
};

const statePanel: React.CSSProperties = {
  minHeight: 300,
  display: "grid",
  placeItems: "center",
  padding: 24,
  color: "var(--muted)",
  fontSize: 13,
};

const emptyState: React.CSSProperties = {
  padding: "10px 14px",
  borderBottom: "1px solid var(--border)",
  background: "var(--surface-2)",
  color: "var(--muted)",
  fontSize: 12.5,
};

function reminderBtn(active: boolean): React.CSSProperties {
  return {
    height: 32,
    padding: "0 11px",
    borderRadius: 9,
    border: `1px solid ${active ? "var(--accent)" : "var(--border-2)"}`,
    background: active ? "var(--accent-soft)" : "var(--surface-2)",
    color: active ? "var(--accent)" : "var(--text-2)",
    font: "inherit",
    fontSize: 11.5,
    fontWeight: 600,
    cursor: "pointer",
  };
}

const icalLink: React.CSSProperties = {
  marginTop: 10,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  height: 34,
  borderRadius: 9,
  border: "1px solid var(--border)",
  background: "var(--surface-2)",
  color: "var(--text-2)",
  fontSize: 12,
  fontWeight: 600,
};

function cellStyle(cell: MonthCell, i: number): React.CSSProperties {
  return {
    minHeight: 104,
    padding: "8px 9px",
    borderRight: i % 7 !== 6 ? "1px solid var(--border)" : "0",
    borderBottom: i < 35 ? "1px solid var(--border)" : "0",
    background: cell.isToday
      ? "var(--accent-soft)"
      : cell.inMonth
        ? "transparent"
        : "var(--bg-deep)",
  };
}

function numStyle(cell: MonthCell): React.CSSProperties {
  if (cell.isToday) {
    return {
      width: 24,
      height: 24,
      borderRadius: 999,
      background: "var(--accent)",
      color: "#fff",
      display: "grid",
      placeItems: "center",
      fontSize: 12.5,
      fontWeight: 700,
    };
  }
  return {
    fontSize: 12.5,
    fontWeight: 600,
    color: cell.inMonth ? "var(--text-2)" : "var(--faint)",
    padding: "0 4px",
  };
}
