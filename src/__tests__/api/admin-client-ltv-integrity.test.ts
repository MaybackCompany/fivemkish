import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

const { mockDb, mockRequireAdmin } = vi.hoisted(() => ({
  mockDb: {
    user: {
      count: vi.fn(),
      findMany: vi.fn(),
    },
    purchase: {
      groupBy: vi.fn(),
    },
  },
  mockRequireAdmin: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/permissions", () => ({ requireAdmin: mockRequireAdmin }));

function clientRecord(id: string) {
  return {
    id,
    displayName: id,
    username: id,
    email: `${id}@example.com`,
    avatar: null,
    selectedPath: "server_owner",
    lastActiveAt: null,
    healthScore: 50,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    subscriptions: [],
  };
}

describe("admin client LTV pagination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdmin.mockResolvedValue({ user: { id: "admin-1" } });
    mockDb.user.count.mockResolvedValue(4);
    mockDb.purchase.groupBy.mockResolvedValue([
      { userId: "top", _sum: { amount: 30_000 } },
      { userId: "middle", _sum: { amount: 20_000 } },
      { userId: "low", _sum: { amount: 10_000 } },
    ]);
  });

  it("paginates the complete aggregate and fills zero-LTV users last", async () => {
    mockDb.user.findMany
      .mockResolvedValueOnce([{ id: "zero" }])
      // Database result order is deliberately reversed; the API must preserve
      // aggregate ranking order in its response.
      .mockResolvedValueOnce([clientRecord("zero"), clientRecord("low")]);

    const { GET } = await import("@/app/api/admin/clients/route");
    const response = await GET(
      new Request(
        "http://localhost/api/admin/clients?sort=ltv&page=2&limit=2",
      ) as unknown as NextRequest,
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ total: 4, page: 2, totalPages: 2 });
    expect(body.clients.map((client: { id: string; ltv: number }) => ({
      id: client.id,
      ltv: client.ltv,
    }))).toEqual([
      { id: "low", ltv: 10_000 },
      { id: "zero", ltv: 0 },
    ]);
    expect(mockDb.purchase.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ["userId"],
        where: { status: "completed", user: {} },
        _sum: { amount: true },
      }),
    );
    expect(mockDb.user.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          AND: [{}, { purchases: { none: { status: "completed" } } }],
        },
        skip: 0,
        take: 1,
      }),
    );
  });
});
