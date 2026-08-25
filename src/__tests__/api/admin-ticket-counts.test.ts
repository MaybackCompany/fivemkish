import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb, mockRequireAdmin } = vi.hoisted(() => ({
  mockDb: {
    serviceTicket: {
      findMany: vi.fn(),
      groupBy: vi.fn(),
    },
  },
  mockRequireAdmin: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/permissions", () => ({ requireAdmin: mockRequireAdmin }));

describe("admin ticket list counts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdmin.mockResolvedValue({ user: { id: "admin-1" } });
    mockDb.serviceTicket.findMany.mockResolvedValue([
      { id: "ticket-pending", status: "pending" },
    ]);
    mockDb.serviceTicket.groupBy.mockResolvedValue([
      { status: "pending", _count: { _all: 1 } },
      { status: "in_progress", _count: { _all: 2 } },
      { status: "completed", _count: { _all: 7 } },
    ]);
  });

  it("returns global status counts even when the ticket list is filtered", async () => {
    const { GET } = await import("@/app/api/admin/tickets/route");
    const response = await GET(
      new Request("http://localhost/api/admin/tickets?status=pending"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      tickets: [{ id: "ticket-pending", status: "pending" }],
      counts: {
        pending: 1,
        in_progress: 2,
        completed: 7,
        cancelled: 0,
      },
      total: 10,
    });
    expect(mockDb.serviceTicket.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: "pending" } }),
    );
    expect(mockDb.serviceTicket.groupBy).toHaveBeenCalledWith({
      by: ["status"],
      _count: { _all: true },
    });
  });
});
