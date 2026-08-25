import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDb, recompute, syncTeam, reconcile, stripeUpdate } = vi.hoisted(() => ({
  mockDb: {
    subscription: { findUnique: vi.fn(), update: vi.fn() },
    subscriptionTier: { findUnique: vi.fn() },
  },
  recompute: vi.fn(),
  syncTeam: vi.fn(),
  reconcile: vi.fn(),
  stripeUpdate: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mockDb }));
vi.mock("@/lib/team", () => ({
  recomputeTeammateAccess: recompute,
  syncTeamAccess: syncTeam,
}));
vi.mock("@/lib/discord-roles", () => ({ reconcileUserRoles: reconcile }));
vi.mock("@/lib/activity-log", () => ({ logActivity: vi.fn() }));

import {
  finalizePaidPendingTierChange,
  getStripeInstance,
} from "@/lib/stripe";

describe("paid pending tier finalization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_SECRET_KEY = "sk_test_pending_tier";
    const stripe = getStripeInstance();
    vi.spyOn(stripe.subscriptions, "update").mockImplementation(stripeUpdate);
    stripeUpdate.mockResolvedValue({});
    mockDb.subscription.findUnique.mockResolvedValue({
      id: "local-sub",
      userId: "user-1",
      tierId: "builder",
      interval: "monthly",
      tier: { permissionLevel: 2 },
    });
    mockDb.subscriptionTier.findUnique.mockResolvedValue({
      id: "elite",
      isActive: true,
      permissionLevel: 3,
    });
    mockDb.subscription.update.mockResolvedValue({});
    recompute.mockResolvedValue(undefined);
    syncTeam.mockResolvedValue(undefined);
    reconcile.mockResolvedValue({ ok: true, roleIds: [] });
  });

  const subscription = (overrides: Record<string, unknown> = {}) =>
    ({
      id: "sub_1",
      status: "active",
      pending_update: null,
      metadata: {
        userId: "user-1",
        pendingTierId: "elite",
        pendingTierPriceId: "price_elite",
        pendingTierInterval: "monthly",
      },
      items: { data: [{ price: { id: "price_elite" } }] },
      ...overrides,
    }) as never;

  it("refuses to grant while Stripe still reports a pending update", async () => {
    const result = await finalizePaidPendingTierChange(
      subscription({ pending_update: { expires_at: 1_900_000_000 } }),
    );

    expect(result).toEqual({ finalized: false });
    expect(mockDb.subscription.findUnique).not.toHaveBeenCalled();
    expect(mockDb.subscription.update).not.toHaveBeenCalled();
    expect(recompute).not.toHaveBeenCalled();
  });

  it("refuses metadata that does not match the committed live price", async () => {
    const result = await finalizePaidPendingTierChange(
      subscription({ items: { data: [{ price: { id: "price_builder" } }] } }),
    );

    expect(result).toEqual({ finalized: false });
    expect(mockDb.subscription.findUnique).not.toHaveBeenCalled();
    expect(recompute).not.toHaveBeenCalled();
  });

  it("finalizes a paid exact-price upgrade and recomputes all entitlement sources", async () => {
    const result = await finalizePaidPendingTierChange(subscription());

    expect(result).toEqual({
      finalized: true,
      userId: "user-1",
      tierId: "elite",
      direction: "upgrade",
    });
    expect(mockDb.subscription.update).toHaveBeenCalledWith({
      where: { id: "local-sub" },
      data: { tierId: "elite", interval: "monthly" },
    });
    expect(recompute).toHaveBeenCalledWith("user-1");
    expect(syncTeam).toHaveBeenCalledWith("user-1");
    expect(reconcile).toHaveBeenCalledWith("user-1");
  });

  it("heals access on retry when the tier row changed before reconciliation", async () => {
    mockDb.subscription.findUnique.mockResolvedValue({
      id: "local-sub",
      userId: "user-1",
      tierId: "elite",
      interval: "monthly",
      tier: { permissionLevel: 3 },
    });

    const result = await finalizePaidPendingTierChange(subscription());

    expect(result.finalized).toBe(true);
    expect(mockDb.subscription.update).not.toHaveBeenCalled();
    expect(recompute).toHaveBeenCalledWith("user-1");
    expect(reconcile).toHaveBeenCalledWith("user-1");
  });
});
