/**
 * T1.9 — the delivery clocks actually get stamped.
 *
 * Elite sells two timed promises ("roadmap within 48h", "priority answers")
 * and neither had a number behind it: generatedAt records when the quiz
 * auto-built a draft, and openedAt records when money moved. Neither is the
 * thing that was sold, so compliance was unmeasurable rather than merely
 * unqueried.
 *
 * These tests simulate the flow end to end and pin the properties that decide
 * whether the resulting numbers can be trusted:
 *   - the clock starts when the client actually asks, not at checkout
 *   - only real engagement stops it (internal notes and routing do not)
 *   - no stamp is ever overwritten, so numbers cannot be flattered by a re-edit
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { NextRequest } from "next/server";

const mockDb = {
  serviceTicket: { findUnique: vi.fn(), update: vi.fn() },
  personalizedRoadmap: { findUnique: vi.fn(), update: vi.fn() },
};
vi.mock("@/lib/db", () => ({ db: mockDb }));

const requireAdmin = vi.fn();
const getSession = vi.fn();
vi.mock("@/lib/permissions", () => ({
  requireAdmin: () => requireAdmin(),
  getSession: () => getSession(),
}));

const ADMIN = { user: { id: "admin_1" } };
const MEMBER = { user: { id: "user_1" } };

function req(body: unknown): NextRequest {
  return new Request("http://localhost:3000/x", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }) as unknown as NextRequest;
}

const params = (id: string) => ({ params: Promise.resolve({ id }) });

/** Baseline ticket: created by checkout, untouched by anyone. */
function ticket(over: Record<string, unknown> = {}) {
  return {
    id: "tkt_1",
    userId: "user_1",
    status: "pending",
    discordThread: null,
    completedAt: null,
    clientMessageAt: null,
    firstResponseAt: null,
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  requireAdmin.mockResolvedValue(ADMIN);
  getSession.mockResolvedValue(MEMBER);
  mockDb.serviceTicket.update.mockImplementation(async (a: { data: unknown }) => a.data);
  mockDb.personalizedRoadmap.update.mockImplementation(async (a: { data: unknown }) => a.data);
});

async function adminTicketPatch(body: unknown, existing = ticket()) {
  mockDb.serviceTicket.findUnique.mockResolvedValue(existing);
  const { PATCH } = await import("@/app/api/admin/tickets/[id]/route");
  const res = await PATCH(req(body), params("tkt_1"));
  return { res, data: mockDb.serviceTicket.update.mock.calls[0]?.[0]?.data };
}

async function clientTicketPatch(body: unknown, existing = ticket()) {
  mockDb.serviceTicket.findUnique.mockResolvedValue(existing);
  const { PATCH } = await import("@/app/api/services/tickets/[id]/route");
  const res = await PATCH(req(body), params("tkt_1"));
  return { res, data: mockDb.serviceTicket.update.mock.calls[0]?.[0]?.data };
}

describe("T1.9: ticket response clock", () => {
  it("starts when the client submits their brief, not at checkout", async () => {
    const { res, data } = await clientTicketPatch({ clientMessage: "ESX, 40 players, need a scoping call" });

    expect(res.status).toBe(200);
    expect(data.clientMessageAt).toBeInstanceOf(Date);
  });

  it("does not restart when the client edits the brief later", async () => {
    const earlier = new Date("2026-08-01T09:00:00Z");
    const { data } = await clientTicketPatch(
      { clientMessage: "updated details" },
      ticket({ clientMessageAt: earlier }),
    );

    // Re-editing must not push the start forward: that would shrink every
    // response time it is subtracted from.
    expect(data.clientMessageAt).toBeUndefined();
    expect(data.clientMessage).toBe("updated details");
  });

  it("an empty brief does not start the clock", async () => {
    const { data } = await clientTicketPatch({ clientMessage: "   " });
    expect(data.clientMessageAt).toBeUndefined();
  });

  it("stops when an admin moves the ticket off pending", async () => {
    const { data } = await adminTicketPatch({ status: "in_progress" });

    expect(data.firstResponseAt).toBeInstanceOf(Date);
    expect(data.firstResponseBy).toBe("admin_1");
  });

  it("stops when an admin links the Discord thread the work happens in", async () => {
    const { data } = await adminTicketPatch({ discordThread: "https://discord.com/channels/1/2" });
    expect(data.firstResponseAt).toBeInstanceOf(Date);
  });

  it("internal notes alone do NOT count as responding", async () => {
    // Otherwise the clock could be stopped without the client hearing anything,
    // which is precisely how an SLA number becomes a lie.
    const { data } = await adminTicketPatch({ teamNotes: "looks like a qbcore migration" });
    expect(data.firstResponseAt).toBeUndefined();
  });

  it("assigning the ticket alone does NOT count as responding", async () => {
    const { data } = await adminTicketPatch({ assignedTo: "kishi" });
    expect(data.firstResponseAt).toBeUndefined();
  });

  it("never re-stamps, so reopening a ticket keeps the real first response", async () => {
    const original = new Date("2026-08-02T10:00:00Z");
    const { data } = await adminTicketPatch(
      { status: "in_progress" },
      ticket({ status: "pending", firstResponseAt: original }),
    );
    expect(data.firstResponseAt).toBeUndefined();
  });
});

describe("T1.9: kickoff roadmap delivery", () => {
  async function roadmapPatch(body: unknown, existing: Record<string, unknown> | null = { id: "rm_1", deliveredAt: null }) {
    mockDb.personalizedRoadmap.findUnique.mockResolvedValue(existing);
    const { PATCH } = await import("@/app/api/admin/roadmaps/[id]/route");
    const res = await PATCH(req(body), params("rm_1"));
    return { res, data: mockDb.personalizedRoadmap.update.mock.calls[0]?.[0]?.data };
  }

  it("marking delivered stamps who and when", async () => {
    const { res, data } = await roadmapPatch({ delivered: true });

    expect(res.status).toBe(200);
    expect(data.deliveredAt).toBeInstanceOf(Date);
    expect(data.deliveredBy).toBe("admin_1");
  });

  it("re-marking keeps the original delivery time", async () => {
    const original = new Date("2026-08-03T12:00:00Z");
    const { res } = await roadmapPatch({ delivered: true }, { id: "rm_1", deliveredAt: original });

    expect(res.status).toBe(200);
    // The first delivery is the one the 48h SLA was measured against.
    expect(mockDb.personalizedRoadmap.update).not.toHaveBeenCalled();
  });

  it("a mis-click can be undone", async () => {
    const { data } = await roadmapPatch({ delivered: false }, { id: "rm_1", deliveredAt: new Date() });
    expect(data.deliveredAt).toBeNull();
    expect(data.deliveredBy).toBeNull();
  });

  it("rejects a non-boolean instead of silently recording nothing", async () => {
    const { res } = await roadmapPatch({ delivered: "yes" });
    expect(res.status).toBe(400);
    expect(mockDb.personalizedRoadmap.update).not.toHaveBeenCalled();
  });

  it("is admin-only", async () => {
    requireAdmin.mockResolvedValue(null);
    const { res } = await roadmapPatch({ delivered: true });
    expect(res.status).toBe(403);
    expect(mockDb.personalizedRoadmap.update).not.toHaveBeenCalled();
  });
});

