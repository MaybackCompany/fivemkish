"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import { localizedHref } from "../helpers";
import type { NextEvent } from "../types";
import { CARD_STYLE } from "./cardStyles";

/** "20" + "JUN" day tile parts from the event's own timezone (local fallback). */
function eventDateParts(iso: string, timezone: string): { day: string; mon: string } {
  const date = new Date(iso);
  try {
    return {
      day: new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: timezone }).format(date),
      mon: new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: timezone })
        .format(date)
        .toUpperCase(),
    };
  } catch {
    return {
      day: new Intl.DateTimeFormat("en-GB", { day: "numeric" }).format(date),
      mon: new Intl.DateTimeFormat("en-GB", { month: "short" }).format(date).toUpperCase(),
    };
  }
}

function eventTime(iso: string, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: timezone,
    }).format(new Date(iso));
  } catch {
    return new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));
  }
}

export function NextEventCard({
  locale,
  event,
}: {
  locale: string;
  event: NextEvent | null;
}): ReactElement {
  return (
    <div style={CARD_STYLE}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 14,
        }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, fontWeight: 600 }}>
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--muted)"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4.5" width="18" height="16.5" rx="2" />
            <path d="M3 9.5h18M8 2.5v4M16 2.5v4" />
          </svg>
          Next event
        </span>
        <Link
          href={localizedHref(locale, "/calendar")}
          style={{ fontSize: 12, fontWeight: 600, color: "var(--accent)" }}
        >
          Calendar
        </Link>
      </div>
      {event ? (
        <NextEventRow locale={locale} event={event} />
      ) : (
        <p style={{ margin: 0, fontSize: 13, color: "var(--muted)", lineHeight: 1.5 }}>
          No live sessions on the calendar right now. New events drop most weeks.
        </p>
      )}
    </div>
  );
}

function NextEventRow({ locale, event }: { locale: string; event: NextEvent }): ReactElement {
  const { day, mon } = eventDateParts(event.startTime, event.timezone);
  const start = eventTime(event.startTime, event.timezone);
  const end = event.endTime ? eventTime(event.endTime, event.timezone) : null;
  const timeRange = end ? `${start} - ${end}` : start;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
      <div
        style={{
          width: 46,
          height: 46,
          borderRadius: 12,
          background: "var(--surface-2)",
          border: "1px solid var(--border)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <span className="dc-mono" style={{ fontSize: 17, fontWeight: 700, lineHeight: 1 }}>
          {day}
        </span>
        <span
          className="dc-mono"
          style={{ fontSize: 9, color: "var(--muted)", letterSpacing: "0" }}
        >
          {mon}
        </span>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 14,
            fontWeight: 600,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {event.title}
        </div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 3 }}>
          {timeRange} {event.timezone} · {event.goingCount} going
        </div>
      </div>
      {event.viewerGoing ? (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            height: 26,
            padding: "0 10px",
            borderRadius: 8,
            background: "var(--ok-soft)",
            color: "var(--ok)",
            fontSize: 12,
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
          Going
        </span>
      ) : (
        <Link
          href={localizedHref(locale, "/calendar")}
          className="dc-btn-soft"
          style={{
            display: "inline-flex",
            alignItems: "center",
            height: 28,
            padding: "0 11px",
            borderRadius: 8,
            background: "var(--surface-2)",
            border: "1px solid var(--border)",
            color: "var(--text)",
            fontSize: 12,
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          RSVP
        </Link>
      )}
    </div>
  );
}

