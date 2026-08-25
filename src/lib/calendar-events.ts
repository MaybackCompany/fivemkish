import "server-only";

import { db } from "@/lib/db";
import { expandEventOccurrences } from "@/lib/events";

const UPCOMING_RECURRENCE_HORIZON_MS = 32 * 366 * 24 * 60 * 60 * 1000;

export interface CalendarEventData {
  id: string;
  occurrenceId?: string;
  originalStartTime?: string;
  title: string;
  slug: string;
  description?: string | null;
  startTime: string;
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
  goingAvatars?: Array<{ id: string; avatar: string | null; name: string | null }>;
  host?: { id: string; name: string; avatar?: string | null } | null;
  userRsvp?: {
    status: string;
    reminderEmail?: boolean;
    reminderDiscord?: boolean;
  } | null;
}

interface CalendarEventQuery {
  userId: string;
  month?: number;
  year?: number;
  now?: Date;
}

export async function listCalendarEvents({
  userId,
  month,
  year,
  now = new Date(),
}: CalendarEventQuery): Promise<CalendarEventData[]> {
  const isMonthView = month !== undefined || year !== undefined;
  if (
    isMonthView &&
    (!Number.isInteger(month) ||
      month! < 1 ||
      month! > 12 ||
      !Number.isInteger(year) ||
      year! < 1970 ||
      year! > 9999)
  ) {
    throw new RangeError("Valid month and year are required");
  }

  const rangeStart = isMonthView ? new Date(Date.UTC(year!, month! - 1, 1)) : now;
  const rangeEnd = isMonthView
    ? new Date(Date.UTC(year!, month!, 1))
    : new Date(now.getTime() + UPCOMING_RECURRENCE_HORIZON_MS);

  const events = await db.event.findMany({
    where: {
      published: true,
      OR: [
        { exceptions: { some: { startTime: { gte: rangeStart, lt: rangeEnd } } } },
        { isRecurring: true, startTime: { lt: rangeEnd } },
        {
          isRecurring: false,
          startTime: isMonthView
            ? { gte: rangeStart, lt: rangeEnd }
            : { gte: rangeStart },
        },
      ],
    },
    orderBy: { startTime: "asc" },
    select: {
      id: true,
      title: true,
      slug: true,
      description: true,
      startTime: true,
      endTime: true,
      duration: true,
      timezone: true,
      isRecurring: true,
      rrule: true,
      locationType: true,
      locationUrl: true,
      locationAddress: true,
      platform: true,
      color: true,
      createdBy: {
        select: { id: true, avatar: true, image: true, displayName: true, name: true },
      },
      _count: { select: { rsvps: { where: { status: "going" } } } },
      rsvps: {
        where: { status: "going" },
        orderBy: { createdAt: "asc" },
        take: 4,
        select: {
          user: {
            select: {
              id: true,
              avatar: true,
              image: true,
              displayName: true,
              name: true,
            },
          },
        },
      },
      exceptions: true,
    },
  });

  const ownRsvps = events.length
    ? await db.eventRsvp.findMany({
        where: { userId, eventId: { in: events.map((event) => event.id) } },
        select: {
          eventId: true,
          status: true,
          reminderEmail: true,
          reminderDiscord: true,
        },
      })
    : [];
  const userRsvpByEvent = new Map(ownRsvps.map((rsvp) => [rsvp.eventId, rsvp]));

  const result = events.flatMap((event): CalendarEventData[] => {
    const { rsvps, _count, createdBy, exceptions, ...rest } = event;
    const userRsvp = userRsvpByEvent.get(event.id);
    const hostName = createdBy?.displayName || createdBy?.name || null;
    const occurrenceRangeEnd = event.isRecurring
      ? rangeEnd
      : new Date(Math.max(rangeEnd.getTime(), event.startTime.getTime() + 1));

    return expandEventOccurrences(
      event,
      exceptions,
      rangeStart,
      occurrenceRangeEnd,
      isMonthView ? undefined : 5,
    ).map((occurrence) => ({
      ...rest,
      ...occurrence,
      id: event.id,
      originalStartTime: occurrence.originalStartTime.toISOString(),
      startTime: occurrence.startTime.toISOString(),
      endTime: occurrence.endTime.toISOString(),
      rsvpCount: _count.rsvps,
      goingAvatars: rsvps.map((rsvp) => ({
        id: rsvp.user.id,
        avatar: rsvp.user.avatar ?? rsvp.user.image ?? null,
        name: rsvp.user.displayName || rsvp.user.name || null,
      })),
      host: hostName
        ? {
            id: createdBy.id,
            name: hostName,
            avatar: createdBy.avatar ?? createdBy.image ?? null,
          }
        : null,
      ...(userRsvp
        ? {
            userRsvp: {
              status: userRsvp.status,
              reminderEmail: userRsvp.reminderEmail,
              reminderDiscord: userRsvp.reminderDiscord,
            },
          }
        : {}),
    }));
  });

  result.sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  return isMonthView ? result : result.slice(0, 5);
}
