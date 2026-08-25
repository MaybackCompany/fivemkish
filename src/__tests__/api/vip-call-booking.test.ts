import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type BookingRow = {
  id: string;
  uid: string;
  eventType: string;
  status: string;
  startTime: Date;
  attendeeEmail: string;
  attendeeName: string;
  userId: string;
  responsesJson: string;
  cancelledAt: Date | null;
};

const rows = new Map<string, BookingRow>();
let nextId = 1;

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  resolveBillingTier: vi.fn(),
  resolveEntitlementForSession: vi.fn(),
  notifyOwner: vi.fn(),
  count: vi.fn(),
  findUnique: vi.fn(),
  findFirst: vi.fn(),
  create: vi.fn(),
  updateMany: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/billing-tier", () => ({ resolveBillingTier: mocks.resolveBillingTier }));
vi.mock("@/lib/access-control", () => ({
  resolveEntitlementForSession: mocks.resolveEntitlementForSession,
}));
vi.mock("@/lib/owner-alert", () => ({ notifyOwner: mocks.notifyOwner }));
vi.mock("@/lib/db", () => ({
  db: {
    calBooking: {
      count: mocks.count,
      findUnique: mocks.findUnique,
      findFirst: mocks.findFirst,
      create: mocks.create,
      updateMany: mocks.updateMany,
    },
  },
}));

async function requestBooking(
  requestId = "11111111-1111-4111-8111-111111111111",
  extra: Record<string, unknown> = {},
): Promise<Response> {
  const { POST } = await import("@/app/api/booking/vip-call/route");
  return POST(
    new Request("https://www.fivemcoach.com/api/booking/vip-call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ requestId, ...extra }),
    }),
  );
}

async function changeBooking(
  reservationId: string,
  action: "cancel" | "reschedule",
): Promise<Response> {
  const { PATCH } = await import("@/app/api/booking/vip-call/route");
  return PATCH(
    new Request("https://www.fivemcoach.com/api/booking/vip-call", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reservationId, action }),
    }),
  );
}

function entitlement(tier: "builder" | "elite", cadence: "monthly" | "yearly") {
  return {
    tier,
    cadence,
    isAdmin: false,
    isMember: true,
    is1to1: false,
    planLabel: `${tier} · ${cadence}`,
    modules: { booking: tier === "elite" ? "unlocked" : "locked" },
  };
}

function isActive(row: BookingRow): boolean {
  return ["requested", "scheduled", "rescheduled"].includes(row.status);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-08-20T12:00:00.000Z"));
  rows.clear();
  nextId = 1;
  mocks.getSession.mockResolvedValue({
    user: { id: "user_vip", email: "vip@example.com", name: "VIP Member" },
  });
  mocks.resolveBillingTier.mockResolvedValue({ cadence: "monthly" });
  mocks.resolveEntitlementForSession.mockResolvedValue(entitlement("elite", "monthly"));
  mocks.notifyOwner.mockResolvedValue({ delivered: true });
  mocks.count.mockImplementation(async () => [...rows.values()].filter(isActive).length);
  mocks.findUnique.mockImplementation(async ({ where }: { where: { uid: string } }) =>
    rows.get(where.uid) ?? null,
  );
  mocks.findFirst.mockImplementation(
    async ({ where }: { where: { id: string; userId: string; eventType: string } }) =>
      [...rows.values()].find(
        (row) =>
          row.id === where.id &&
          row.userId === where.userId &&
          row.eventType === where.eventType,
      ) ?? null,
  );
  mocks.create.mockImplementation(async ({ data }: { data: Omit<BookingRow, "id"> }) => {
    await Promise.resolve();
    if (rows.has(data.uid)) throw Object.assign(new Error("unique"), { code: "P2002" });
    const row = { ...data, id: `reservation_${nextId++}` };
    rows.set(row.uid, row);
    return row;
  });
  mocks.updateMany.mockImplementation(
    async ({
      where,
      data,
    }: {
      where: { id: string; userId: string; status?: string | { in: string[] } };
      data: Partial<BookingRow>;
    }) => {
      const row = [...rows.values()].find((candidate) => candidate.id === where.id);
      const allowedStatus =
        typeof where.status === "string"
          ? row?.status === where.status
          : where.status?.in.includes(row?.status ?? "") ?? true;
      if (!row || row.userId !== where.userId || !allowedStatus) return { count: 0 };
      Object.assign(row, data);
      return { count: 1 };
    },
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("POST /api/booking/vip-call", () => {
  it.each(["monthly", "yearly"] as const)(
    "creates an internal request for an entitled %s VIP without exposing a reusable scheduler",
    async (cadence) => {
      mocks.resolveBillingTier.mockResolvedValue({ cadence });
      mocks.resolveEntitlementForSession.mockResolvedValue(entitlement("elite", cadence));

      const response = await requestBooking(undefined, { email: "attacker@example.com" });
      const body = await response.json();

      expect(response.status).toBe(202);
      expect(body).toMatchObject({
        eligible: true,
        limit: 2,
        used: 1,
        remaining: 1,
        status: "requested",
        reservationId: "reservation_1",
      });
      expect(body).not.toHaveProperty("calLink");
      expect(body).not.toHaveProperty("config");
      expect([...rows.values()][0]).toMatchObject({
        userId: "user_vip",
        attendeeEmail: "vip@example.com",
        attendeeName: "VIP Member",
        eventType: "vip-mentorship-request",
        status: "requested",
      });
      expect(mocks.notifyOwner).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: "cal_booking",
          source: "vip_call_request",
          email: "vip@example.com",
        }),
      );
    },
  );

  it("atomically caps concurrent distinct requests at two", async () => {
    const responses = await Promise.all([
      requestBooking("11111111-1111-4111-8111-111111111111"),
      requestBooking("22222222-2222-4222-8222-222222222222"),
      requestBooking("33333333-3333-4333-8333-333333333333"),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([202, 202, 429]);
    expect([...rows.values()].filter(isActive)).toHaveLength(2);
  });

  it("makes a repeated request id idempotent instead of consuming both calls", async () => {
    const requestId = "11111111-1111-4111-8111-111111111111";
    const first = await requestBooking(requestId);
    const second = await requestBooking(requestId);

    expect(first.status).toBe(202);
    expect(second.status).toBe(200);
    expect((await first.json()).reservationId).toBe((await second.json()).reservationId);
    expect([...rows.values()].filter(isActive)).toHaveLength(1);
  });

  it("fails closed before writing a request for Membership", async () => {
    mocks.resolveEntitlementForSession.mockResolvedValue(entitlement("builder", "monthly"));
    const response = await requestBooking();
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ eligible: false, remaining: 0 });
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated callers without reading billing or requests", async () => {
    mocks.getSession.mockResolvedValue(null);
    const response = await requestBooking();
    expect(response.status).toBe(401);
    expect(mocks.resolveBillingTier).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("rejects invalid idempotency input before creating a request", async () => {
    const response = await requestBooking("not-a-uuid");
    expect(response.status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/booking/vip-call", () => {
  it("cancels and reschedules the same immutable user-bound reservation", async () => {
    const created = await requestBooking();
    const reservationId = (await created.json()).reservationId as string;

    const cancelled = await changeBooking(reservationId, "cancel");
    expect(cancelled.status).toBe(200);
    expect((await cancelled.json()).status).toBe("cancelled");

    const rescheduled = await changeBooking(reservationId, "reschedule");
    expect(rescheduled.status).toBe(200);
    expect((await rescheduled.json()).status).toBe("requested");
    expect([...rows.values()][0]).toMatchObject({
      id: reservationId,
      userId: "user_vip",
      attendeeEmail: "vip@example.com",
    });
  });

  it("cannot mutate another user's reservation", async () => {
    const created = await requestBooking();
    const reservationId = (await created.json()).reservationId as string;
    mocks.getSession.mockResolvedValue({
      user: { id: "other_user", email: "other@example.com", name: "Other" },
    });

    const response = await changeBooking(reservationId, "cancel");
    expect(response.status).toBe(404);
    expect([...rows.values()][0].status).toBe("requested");
  });

  it("does not roll a cancelled reservation from an earlier UTC month into the current quota", async () => {
    const created = await requestBooking();
    const reservationId = (await created.json()).reservationId as string;
    await changeBooking(reservationId, "cancel");
    [...rows.values()][0].startTime = new Date("2026-07-01T00:00:00.000Z");

    const response = await changeBooking(reservationId, "reschedule");

    expect(response.status).toBe(409);
    expect([...rows.values()][0].status).toBe("cancelled");
  });
});
