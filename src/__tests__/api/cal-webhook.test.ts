/**
 * T1.8 — POST /api/webhooks/cal persists every booking it accepts.
 *
 * Before this the webhook verified the signature and DM'd the owner, and that
 * was all: a booked call left no queryable trace anywhere. Show rate, cancel
 * rate and call-to-sale conversion were unmeasurable, only recallable.
 *
 * These tests pin the three properties that make the row trustworthy:
 *   1. an authentic BOOKING_CREATED writes a row (the acceptance criterion)
 *   2. an unsigned/forged body writes nothing (the signature still gates the DB)
 *   3. retries and reschedules upsert on Cal's uid instead of duplicating
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "node:crypto";
import type { NextRequest } from "next/server";

const SECRET = "test-cal-secret";

const mockDb = {
  calBooking: { upsert: vi.fn() },
  user: { findUnique: vi.fn() },
};
vi.mock("@/lib/db", () => ({ db: mockDb }));

const notifyOwner = vi.fn();
vi.mock("@/lib/owner-alert", () => ({ notifyOwner: (...a: unknown[]) => notifyOwner(...a) }));

// Imported lazily inside each test: a static import is hoisted above the mock
// consts and would evaluate the route (and the vi.mock factory) too early.
async function POST(req: NextRequest): Promise<Response> {
  const mod = await import("@/app/api/webhooks/cal/route");
  return mod.POST(req);
}

function sign(body: string): string {
  return crypto.createHmac("sha256", SECRET).update(body).digest("hex");
}

/** Builds the request; `signature` defaults to a correct one for this body. */
function makeRequest(body: string, signature = sign(body)): NextRequest {
  return new Request("http://localhost:3000/api/webhooks/cal", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-cal-signature-256": signature },
    body,
  }) as unknown as NextRequest;
}

function bookingEvent(triggerEvent: string, overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    triggerEvent,
    payload: {
      uid: "bk_abc123",
      type: "fivemaudit",
      title: "Server X-Ray call between Kishi and Alex",
      startTime: "2026-09-01T14:00:00.000Z",
      endTime: "2026-09-01T14:30:00.000Z",
      bookerUrl: "https://app.cal.com/booking/bk_abc123",
      attendees: [{ email: "alex@example.com", name: "Alex", timeZone: "Europe/Madrid" }],
      responses: { notes: { value: "ESX server, 40 players" } },
      ...overrides,
    },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.CAL_WEBHOOK_SECRET = SECRET;
  mockDb.user.findUnique.mockResolvedValue(null);
  mockDb.calBooking.upsert.mockResolvedValue({ id: "cb_1" });
});

describe("T1.8: cal.com webhook persistence", () => {
  it("a signed BOOKING_CREATED writes a row", async () => {
    const res = await POST(makeRequest(bookingEvent("BOOKING_CREATED")));

    expect(res.status).toBe(200);
    expect(mockDb.calBooking.upsert).toHaveBeenCalledTimes(1);

    const arg = mockDb.calBooking.upsert.mock.calls[0][0];
    expect(arg.where).toEqual({ uid: "bk_abc123" });
    expect(arg.create).toMatchObject({
      uid: "bk_abc123",
      eventType: "fivemaudit",
      status: "created",
      attendeeEmail: "alex@example.com",
      attendeeName: "Alex",
      timeZone: "Europe/Madrid",
    });
    expect(arg.create.startTime).toEqual(new Date("2026-09-01T14:00:00.000Z"));
    // The intake answers are what make the row worth reading before the call.
    expect(JSON.parse(arg.create.responsesJson)).toEqual({
      notes: { value: "ESX server, 40 players" },
    });
  });

  it("links the booking to an existing account when the email matches", async () => {
    mockDb.user.findUnique.mockResolvedValue({ id: "user_42" });

    await POST(makeRequest(bookingEvent("BOOKING_CREATED")));

    expect(mockDb.user.findUnique).toHaveBeenCalledWith({
      where: { email: "alex@example.com" },
      select: { id: true },
    });
    expect(mockDb.calBooking.upsert.mock.calls[0][0].create.userId).toBe("user_42");
  });

  it("a forged signature writes nothing and does not notify", async () => {
    const body = bookingEvent("BOOKING_CREATED");
    const res = await POST(makeRequest(body, sign(body + "tampered")));

    expect(res.status).toBe(401);
    expect(mockDb.calBooking.upsert).not.toHaveBeenCalled();
    expect(notifyOwner).not.toHaveBeenCalled();
  });

  it("cancellations are recorded, and quietly (no owner DM)", async () => {
    const res = await POST(makeRequest(bookingEvent("BOOKING_CANCELLED")));

    expect(res.status).toBe(200);
    const arg = mockDb.calBooking.upsert.mock.calls[0][0];
    expect(arg.update.status).toBe("cancelled");
    expect(arg.update.cancelledAt).toBeInstanceOf(Date);
    expect(notifyOwner).not.toHaveBeenCalled();
  });

  it("upserts on uid, so a Cal retry cannot duplicate the booking", async () => {
    await POST(makeRequest(bookingEvent("BOOKING_CREATED")));
    await POST(makeRequest(bookingEvent("BOOKING_CREATED")));

    // Two deliveries, two upserts, one uid: the DB sees one booking.
    expect(mockDb.calBooking.upsert).toHaveBeenCalledTimes(2);
    const uids = mockDb.calBooking.upsert.mock.calls.map((c) => c[0].where.uid);
    expect(new Set(uids).size).toBe(1);
  });

  it("a payload with no uid is acked but not written (no idempotency key)", async () => {
    const res = await POST(makeRequest(bookingEvent("BOOKING_CREATED", { uid: undefined })));

    expect(res.status).toBe(200);
    expect(mockDb.calBooking.upsert).not.toHaveBeenCalled();
  });

  it("non-booking triggers (Cal's ping) are acked and ignored", async () => {
    const body = JSON.stringify({ triggerEvent: "PING", payload: {} });
    const res = await POST(makeRequest(body));

    expect(res.status).toBe(200);
    expect(mockDb.calBooking.upsert).not.toHaveBeenCalled();
  });

  it("a persistence failure still returns 200, so Cal does not retry-storm", async () => {
    mockDb.calBooking.upsert.mockRejectedValue(new Error("db down"));
    const err = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await POST(makeRequest(bookingEvent("BOOKING_CREATED")));

    expect(res.status).toBe(200);
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });
});

