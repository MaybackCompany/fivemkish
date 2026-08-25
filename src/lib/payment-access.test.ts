import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb } = vi.hoisted(() => ({
  mockDb: {
    user: { findUnique: vi.fn() },
    subscription: { findMany: vi.fn() },
    purchase: { findMany: vi.fn() },
  },
}));

vi.mock("@/lib/db", () => ({ db: mockDb }));

import { resolveOwnedPaymentAccess } from "@/lib/payment-access";

describe("owned payment access resolver", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDb.user.findUnique.mockResolvedValue({
      isLifetime: false,
      permissionLevel: 0,
    });
    mockDb.subscription.findMany.mockResolvedValue([]);
    mockDb.purchase.findMany.mockResolvedValue([]);
  });

  it("keeps the highest level across subscriptions and completed purchases", async () => {
    mockDb.subscription.findMany.mockResolvedValue([
      { tier: { permissionLevel: 2 } },
      { tier: { permissionLevel: 3 } },
    ]);
    mockDb.purchase.findMany.mockResolvedValue([
      {
        grantedAccessJson: JSON.stringify([{ type: "lifetime" }]),
        tier: { permissionLevel: 4 },
      },
      {
        grantedAccessJson: JSON.stringify([
          { type: "permissionLevel", value: 5 },
        ]),
        tier: null,
      },
    ]);

    await expect(resolveOwnedPaymentAccess("user-1")).resolves.toEqual({
      permissionLevel: 5,
      isLifetime: true,
    });
    expect(mockDb.purchase.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "user-1", status: "completed" } }),
    );
  });

  it("preserves enterprise access while another completed hours pack remains", async () => {
    mockDb.purchase.findMany.mockResolvedValue([
      {
        grantedAccessJson: JSON.stringify([
          { type: "enterprise_hours", hours: 10 },
        ]),
        tier: null,
      },
    ]);

    await expect(resolveOwnedPaymentAccess("user-1")).resolves.toEqual({
      permissionLevel: 5,
      isLifetime: false,
    });
  });

  it("preserves a legacy lifetime floor that predates purchase rows", async () => {
    mockDb.user.findUnique.mockResolvedValue({
      isLifetime: true,
      permissionLevel: 4,
    });

    await expect(resolveOwnedPaymentAccess("legacy-user")).resolves.toEqual({
      permissionLevel: 4,
      isLifetime: true,
    });
  });

  it("fails closed for malformed grants and caps stored levels", async () => {
    mockDb.purchase.findMany.mockResolvedValue([
      { grantedAccessJson: "not-json", tier: null },
      {
        grantedAccessJson: JSON.stringify([
          { type: "permissionLevel", value: "5" },
          { type: "permissionLevel", value: 999 },
        ]),
        tier: null,
      },
    ]);

    await expect(resolveOwnedPaymentAccess("user-1")).resolves.toEqual({
      permissionLevel: 5,
      isLifetime: false,
    });
  });
});
