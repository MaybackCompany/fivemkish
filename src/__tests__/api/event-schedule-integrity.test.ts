import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  requireAdmin: vi.fn(),
  resolveEntitlement: vi.fn(),
  eventFindMany: vi.fn(),
  eventFindUnique: vi.fn(),
  eventCreate: vi.fn(),
  eventUpdate: vi.fn(),
  eventRsvpFindMany: vi.fn(),
  eventRsvpFindUnique: vi.fn(),
  eventRsvpDelete: vi.fn(),
  emailLogFindUnique: vi.fn(),
  emailLogCreate: vi.fn(),
  emailSend: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({
  getSession: mocks.getSession,
  requireAdmin: mocks.requireAdmin,
}));
vi.mock("@/lib/access-control", () => ({
  resolveEntitlementForSession: mocks.resolveEntitlement,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({
  db: {
    event: {
      findMany: mocks.eventFindMany,
      findUnique: mocks.eventFindUnique,
      create: mocks.eventCreate,
      update: mocks.eventUpdate,
    },
    eventRsvp: {
      findMany: mocks.eventRsvpFindMany,
      findUnique: mocks.eventRsvpFindUnique,
      delete: mocks.eventRsvpDelete,
    },
    emailLog: {
      findUnique: mocks.emailLogFindUnique,
      create: mocks.emailLogCreate,
    },
  },
}));
vi.mock("@/lib/email/sender", () => ({
  EmailSender: { send: mocks.emailSend },
}));

import { GET as listEvents } from "@/app/api/events/route";
import { GET as sendReminders } from "@/app/api/cron/event-reminders/route";
import { POST as createEvent } from "@/app/api/admin/events/route";
import { PUT as updateEvent } from "@/app/api/admin/events/[id]/route";
import { GET as downloadIcal } from "@/app/api/events/[id]/ical/route";
import { DELETE as deleteRsvp } from "@/app/api/events/[id]/rsvp/route";
import { loadNextEvent } from "@/app/[locale]/dashboard/_components/serverLoaders";

function recurringEvent(overrides: Record<string, unknown> = {}) {
  return {
    id: "event_1",
    title: "Office hours",
    slug: "office-hours",
    description: "Bring questions",
    startTime: new Date("2026-08-03T14:00:00.000Z"),
    endTime: new Date("2026-08-03T15:00:00.000Z"),
    duration: 60,
    timezone: "UTC",
    isRecurring: true,
    rrule: "FREQ=WEEKLY;COUNT=5",
    locationType: "online",
    locationUrl: "https://example.com/call",
    locationAddress: null,
    platform: "zoom",
    color: null,
    published: true,
    sendReminder: true,
    createdAt: new Date("2026-07-01T00:00:00.000Z"),
    updatedAt: new Date("2026-08-01T00:00:00.000Z"),
    createdBy: {
      id: "host_1",
      avatar: null,
      image: null,
      displayName: "Host",
      name: null,
    },
    _count: { rsvps: 1 },
    rsvps: [],
    exceptions: [],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  process.env.CRON_SECRET = "cron-secret";
  mocks.getSession.mockResolvedValue({ user: { id: "user_1" } });
  mocks.requireAdmin.mockResolvedValue({ user: { id: "admin_1" } });
  mocks.resolveEntitlement.mockResolvedValue({ modules: { events: "unlocked" } });
  mocks.eventRsvpFindMany.mockResolvedValue([]);
  mocks.emailLogFindUnique.mockResolvedValue(null);
  mocks.emailLogCreate.mockResolvedValue({ id: "log_1" });
  mocks.emailSend.mockResolvedValue({ success: true });
  mocks.eventUpdate.mockResolvedValue({ id: "event_1" });
});

describe("event schedule API integrity", () => {
  it("projects recurring parents into unique month occurrences and respects exceptions", async () => {
    mocks.eventFindMany.mockResolvedValue([
      recurringEvent({
        exceptions: [
          {
            originalDate: new Date("2026-08-10T14:00:00.000Z"),
            isCancelled: true,
          },
          {
            originalDate: new Date("2026-08-17T14:00:00.000Z"),
            isCancelled: false,
            title: "Rescheduled office hours",
            startTime: new Date("2026-08-18T17:00:00.000Z"),
          },
        ],
      }),
    ]);

    const response = await listEvents(
      new NextRequest("http://localhost/api/events?month=8&year=2026"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toHaveLength(4);
    expect(body.map((occurrence: { startTime: string }) => occurrence.startTime)).toEqual([
      "2026-08-03T14:00:00.000Z",
      "2026-08-18T17:00:00.000Z",
      "2026-08-24T14:00:00.000Z",
      "2026-08-31T14:00:00.000Z",
    ]);
    expect(new Set(body.map((occurrence: { occurrenceId: string }) => occurrence.occurrenceId)).size).toBe(4);
    expect(body.every((occurrence: { id: string }) => occurrence.id === "event_1")).toBe(true);
    expect(mocks.eventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          published: true,
          OR: expect.arrayContaining([
            expect.objectContaining({ isRecurring: true }),
          ]),
        }),
        select: expect.objectContaining({ exceptions: true }),
      }),
    );
  });

  it("rejects invalid or unsupported recurrence at the admin write boundary", async () => {
    const response = await createEvent(
      new NextRequest("http://localhost/api/admin/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Yearly event",
          startTime: "2026-08-20T14:00:00.000Z",
          timezone: "UTC",
          isRecurring: true,
          rrule: "FREQ=YEARLY",
        }),
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Recurrence frequency must be daily, weekly, or monthly",
    });
    expect(mocks.eventCreate).not.toHaveBeenCalled();
  });

  it("clears the recurrence rule when a series is converted to a one-off", async () => {
    mocks.eventFindUnique.mockResolvedValue(recurringEvent());

    const response = await updateEvent(
      new NextRequest("http://localhost/api/admin/events/event_1", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isRecurring: false }),
      }),
      { params: Promise.resolve({ id: "event_1" }) },
    );

    expect(response.status).toBe(200);
    expect(mocks.eventUpdate).toHaveBeenCalledWith({
      where: { id: "event_1" },
      data: { isRecurring: false, rrule: null },
    });
  });

  it("uses the next concrete occurrence in the dashboard event loader", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-12T12:00:00.000Z"));
    mocks.eventFindMany.mockResolvedValue([
      recurringEvent({
        startTime: new Date("2026-08-06T14:00:00.000Z"),
        endTime: new Date("2026-08-06T15:00:00.000Z"),
        rrule: "FREQ=WEEKLY;COUNT=4",
      }),
    ]);
    mocks.eventRsvpFindUnique.mockResolvedValue({ status: "going" });

    await expect(loadNextEvent("user_1")).resolves.toMatchObject({
      id: "event_1",
      title: "Office hours",
      startTime: "2026-08-13T14:00:00.000Z",
      endTime: "2026-08-13T15:00:00.000Z",
      viewerGoing: true,
    });
    expect(mocks.eventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            expect.objectContaining({ isRecurring: true }),
          ]),
        }),
      }),
    );
  });

  it("exports cancellations and reschedules in a recurring iCal feed", async () => {
    mocks.eventFindUnique.mockResolvedValue(
      recurringEvent({
        exceptions: [
          {
            originalDate: new Date("2026-08-10T14:00:00.000Z"),
            isCancelled: true,
            title: null,
            description: null,
            startTime: null,
            endTime: null,
            duration: null,
            locationUrl: null,
            locationAddress: null,
            updatedAt: new Date("2026-08-02T00:00:00.000Z"),
          },
          {
            originalDate: new Date("2026-08-17T14:00:00.000Z"),
            isCancelled: false,
            title: "Rescheduled office hours",
            description: null,
            startTime: new Date("2026-08-18T17:00:00.000Z"),
            endTime: null,
            duration: 90,
            locationUrl: null,
            locationAddress: null,
            updatedAt: new Date("2026-08-03T00:00:00.000Z"),
          },
        ],
      }),
    );

    const response = await downloadIcal(
      new NextRequest("http://localhost/api/events/event_1/ical"),
      { params: Promise.resolve({ id: "event_1" }) },
    );
    const calendar = await response.text();

    expect(response.status).toBe(200);
    expect(calendar).toContain("RRULE:FREQ=WEEKLY;COUNT=5");
    expect(calendar).toContain("EXDATE:20260810T140000Z");
    expect(calendar).toContain("RECURRENCE-ID:20260817T140000Z");
    expect(calendar).toContain("DTSTART:20260818T170000Z");
    expect(calendar).toContain("DTEND:20260818T183000Z");
    expect(calendar).toContain("SUMMARY:Rescheduled office hours");
    expect(calendar).not.toContain("https://example.com/call");
  });

  it("keeps iCal and RSVP deletion behind the events entitlement", async () => {
    mocks.getSession.mockResolvedValueOnce(null);
    const unauthenticatedIcal = await downloadIcal(
      new NextRequest("http://localhost/api/events/event_1/ical"),
      { params: Promise.resolve({ id: "event_1" }) },
    );
    expect(unauthenticatedIcal.status).toBe(401);

    mocks.resolveEntitlement.mockResolvedValueOnce({ modules: { events: "locked" } });
    const forbiddenIcal = await downloadIcal(
      new NextRequest("http://localhost/api/events/event_1/ical"),
      { params: Promise.resolve({ id: "event_1" }) },
    );
    expect(forbiddenIcal.status).toBe(403);

    mocks.resolveEntitlement.mockResolvedValueOnce({ modules: { events: "locked" } });
    const forbiddenDelete = await deleteRsvp(
      new NextRequest("http://localhost/api/events/event_1/rsvp", { method: "DELETE" }),
      { params: Promise.resolve({ id: "event_1" }) },
    );
    expect(forbiddenDelete.status).toBe(403);
    expect(mocks.eventRsvpDelete).not.toHaveBeenCalled();
  });
});

describe("event reminder occurrence integrity", () => {
  it("honors sendReminder and deduplicates each concrete recurring occurrence", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-12T12:00:00.000Z"));
    mocks.eventFindMany.mockResolvedValue([
      recurringEvent({
        startTime: new Date("2026-08-06T12:30:00.000Z"),
        endTime: new Date("2026-08-06T13:30:00.000Z"),
        rrule: "FREQ=WEEKLY;COUNT=4",
        rsvps: [
          {
            user: {
              id: "user_1",
              email: "member@example.com",
              displayName: "Member",
              emailOptOut: false,
            },
          },
        ],
        exceptions: [
          {
            originalDate: new Date("2026-08-13T12:30:00.000Z"),
            isCancelled: false,
            title: "Special office hours",
          },
        ],
      }),
    ]);

    const response = await sendReminders(
      new NextRequest("http://localhost/api/cron/event-reminders", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      eventsChecked: 1,
      occurrencesChecked: 1,
      remindersSent: 1,
    });
    expect(mocks.eventFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ published: true, sendReminder: true }),
        include: expect.objectContaining({ exceptions: true }),
      }),
    );
    expect(mocks.emailSend).toHaveBeenCalledWith(
      "email.sendEventReminderEmail",
      { userId: "user_1", email: "member@example.com" },
      expect.objectContaining({ eventTitle: "Special office hours" }),
    );
    expect(mocks.emailLogCreate).toHaveBeenCalledWith({
      data: {
        userId: "user_1",
        template: "event_reminder_event_1_2026-08-13T12:30:00.000Z",
      },
    });
  });

  it("does not record a reminder when the transport reports failure", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-12T12:00:00.000Z"));
    mocks.emailSend.mockResolvedValue({ success: false, error: "transport unavailable" });
    mocks.eventFindMany.mockResolvedValue([
      recurringEvent({
        startTime: new Date("2026-08-13T12:30:00.000Z"),
        isRecurring: false,
        rrule: null,
        rsvps: [
          {
            user: {
              id: "user_1",
              email: "member@example.com",
              displayName: "Member",
              emailOptOut: false,
            },
          },
        ],
      }),
    ]);

    const response = await sendReminders(
      new NextRequest("http://localhost/api/cron/event-reminders", {
        headers: { authorization: "Bearer cron-secret" },
      }),
    );

    await expect(response.json()).resolves.toMatchObject({ remindersSent: 0, skipped: 1 });
    expect(mocks.emailLogCreate).not.toHaveBeenCalled();
  });
});
