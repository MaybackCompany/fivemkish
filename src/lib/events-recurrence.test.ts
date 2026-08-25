import { describe, expect, it } from "vitest";
import {
  expandEventOccurrences,
  validateEventRecurrence,
  type ExpandableEventData,
} from "@/lib/events";

function event(overrides: Partial<ExpandableEventData> = {}): ExpandableEventData {
  return {
    id: "event_1",
    title: "Office hours",
    description: "Bring questions",
    startTime: new Date("2026-08-03T14:00:00.000Z"),
    endTime: new Date("2026-08-03T15:00:00.000Z"),
    duration: 60,
    isRecurring: true,
    rrule: "FREQ=WEEKLY;BYDAY=MO,WE;COUNT=5",
    locationUrl: "https://example.com/base",
    locationAddress: null,
    ...overrides,
  };
}

describe("event recurrence integrity", () => {
  it("expands weekly BYDAY rules with COUNT including DTSTART", () => {
    const occurrences = expandEventOccurrences(
      event(),
      [],
      new Date("2026-08-01T00:00:00.000Z"),
      new Date("2026-09-01T00:00:00.000Z"),
    );

    expect(occurrences.map((occurrence) => occurrence.startTime.toISOString())).toEqual([
      "2026-08-03T14:00:00.000Z",
      "2026-08-05T14:00:00.000Z",
      "2026-08-10T14:00:00.000Z",
      "2026-08-12T14:00:00.000Z",
      "2026-08-17T14:00:00.000Z",
    ]);
    expect(new Set(occurrences.map((occurrence) => occurrence.occurrenceId)).size).toBe(5);
  });

  it("supports the seeded monthly ordinal weekday rule", () => {
    const occurrences = expandEventOccurrences(
      event({
        startTime: new Date("2026-01-24T16:00:00.000Z"),
        rrule: "FREQ=MONTHLY;BYDAY=4SA;COUNT=3",
      }),
      [],
      new Date("2026-01-01T00:00:00.000Z"),
      new Date("2026-04-01T00:00:00.000Z"),
    );

    expect(occurrences.map((occurrence) => occurrence.startTime.toISOString())).toEqual([
      "2026-01-24T16:00:00.000Z",
      "2026-02-28T16:00:00.000Z",
      "2026-03-28T16:00:00.000Z",
    ]);
  });

  it("cancels and overrides concrete occurrences before final range filtering", () => {
    const occurrences = expandEventOccurrences(
      event({ rrule: "FREQ=WEEKLY;COUNT=3" }),
      [
        {
          originalDate: new Date("2026-08-10T14:00:00.000Z"),
          isCancelled: true,
        },
        {
          originalDate: new Date("2026-08-17T14:00:00.000Z"),
          isCancelled: false,
          title: "Rescheduled office hours",
          startTime: new Date("2026-08-18T17:30:00.000Z"),
          duration: 90,
          locationUrl: "https://example.com/rescheduled",
        },
      ],
      new Date("2026-08-01T00:00:00.000Z"),
      new Date("2026-09-01T00:00:00.000Z"),
    );

    expect(occurrences).toHaveLength(2);
    expect(occurrences[1]).toMatchObject({
      title: "Rescheduled office hours",
      duration: 90,
      locationUrl: "https://example.com/rescheduled",
    });
    expect(occurrences[1].originalStartTime.toISOString()).toBe("2026-08-17T14:00:00.000Z");
    expect(occurrences[1].startTime.toISOString()).toBe("2026-08-18T17:30:00.000Z");
    expect(occurrences[1].endTime.toISOString()).toBe("2026-08-18T19:00:00.000Z");
  });

  it("rejects unsupported RRULE fields and fails closed for legacy rows", () => {
    expect(validateEventRecurrence(true, "FREQ=WEEKLY;UNTIL=20270101T000000Z")).toEqual({
      ok: false,
      error: "Unsupported recurrence field: UNTIL",
    });

    const occurrences = expandEventOccurrences(
      event({ rrule: "FREQ=YEARLY" }),
      [],
      new Date("2026-08-01T00:00:00.000Z"),
      new Date("2027-09-01T00:00:00.000Z"),
    );
    expect(occurrences.map((occurrence) => occurrence.startTime.toISOString())).toEqual([
      "2026-08-03T14:00:00.000Z",
    ]);
  });
});
