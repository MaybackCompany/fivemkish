import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  tierFindMany: vi.fn(),
  tierFindUnique: vi.fn(),
  subscriptionFindFirst: vi.fn(),
  milestoneCount: vi.fn(),
  activationCount: vi.fn(),
  userFindUnique: vi.fn(),
  productFindUnique: vi.fn(),
  purchaseFindFirst: vi.fn(),
  seatBilling: vi.fn(),
  seatSummary: vi.fn(),
  checkoutRetrieve: vi.fn(),
}));

vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/db", () => ({
  db: {
    subscriptionTier: {
      findMany: mocks.tierFindMany,
      findUnique: mocks.tierFindUnique,
    },
    subscription: { findFirst: mocks.subscriptionFindFirst },
    userMilestoneProgress: { count: mocks.milestoneCount },
    userActivationProgress: { count: mocks.activationCount },
    user: { findUnique: mocks.userFindUnique },
    product: { findUnique: mocks.productFindUnique },
    purchase: { findFirst: mocks.purchaseFindFirst },
  },
}));
vi.mock("@/lib/seats", () => ({
  MAX_SEATS: 10,
  seatBilling: mocks.seatBilling,
  addSeats: vi.fn(),
}));
vi.mock("@/lib/team", () => ({ seatSummary: mocks.seatSummary }));
vi.mock("@/lib/stripe", () => ({
  getAppUrl: () => "https://fivemcoach.com",
  getStripeInstance: () => ({
    checkout: { sessions: { retrieve: mocks.checkoutRetrieve } },
  }),
}));
vi.mock("@/lib/opinly-purchase", () => ({ minorToMajor: () => 399 }));

import { GET as getTiers } from "@/app/api/billing/tiers/route";
import { GET as getCancelData } from "@/app/api/billing/cancel-data/route";
import { GET as verifyGrant } from "@/app/api/billing/verify-grant/route";
import { GET as getSeatPricing } from "@/app/api/team/seats/route";
import { GET as getCheckoutReturn } from "@/app/api/billing/checkout/return/route";

const builderTier = {
  id: "tier_pro",
  name: "Builder",
  slug: "pro",
  description: "Legacy Membership row",
  price: 4900,
  yearlyPrice: 39900,
  quarterlyPrice: 14700,
  lifetimePrice: 39900,
  permissionLevel: 2,
  featuresJson: JSON.stringify(["Cohorts", "Quasar ecosystem benefits"]),
  trialDays: 0,
  isHighlighted: false,
  visible: true,
  position: 1,
};

const eliteTier = {
  ...builderTier,
  id: "tier_elite",
  name: "Elite",
  slug: "elite",
  description: "Legacy VIP row",
  price: 19900,
  yearlyPrice: 166900,
  permissionLevel: 3,
  position: 2,
  featuresJson: JSON.stringify(["Weekly project reviews", "Free production VPS"]),
};

describe("public offer presentation boundaries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ user: { id: "user_1" } });
    mocks.milestoneCount.mockResolvedValue(0);
    mocks.activationCount.mockResolvedValue(0);
    mocks.userFindUnique.mockResolvedValue({
      isLifetime: true,
      permissionLevel: 3,
      selectedPath: "server_owner",
    });
    mocks.seatSummary.mockResolvedValue({ purchased: 1, used: 1, pending: 0 });
  });

  it("publishes Membership/VIP names from legacy tier rows without changing their slugs", async () => {
    mocks.tierFindMany.mockResolvedValue([builderTier, eliteTier]);

    const response = await getTiers(
      new NextRequest("http://localhost/api/billing/tiers?all=true"),
    );

    await expect(response.json()).resolves.toEqual([
      expect.objectContaining({ name: "Membership", slug: "pro" }),
      expect.objectContaining({ name: "VIP", slug: "elite" }),
    ]);
  });

  it("fail-closes legacy database feature copy to the canonical public contract", async () => {
    mocks.tierFindMany.mockResolvedValue([builderTier, eliteTier]);

    const response = await getTiers(
      new NextRequest("http://localhost/api/billing/tiers?all=true"),
    );
    const body = (await response.json()) as Array<{
      slug: string;
      description: string;
      features: string[];
      featuresJson: string;
    }>;

    expect(body.find((tier) => tier.slug === "pro")).toMatchObject({
      description: PUBLIC_PLAN_PAGES.membership.cardDescription,
      features: PUBLIC_PLAN_PAGES.membership.features,
      featuresJson: JSON.stringify(PUBLIC_PLAN_PAGES.membership.features),
    });
    expect(body.find((tier) => tier.slug === "elite")).toMatchObject({
      description: PUBLIC_PLAN_PAGES.vip.cardDescription,
      features: PUBLIC_PLAN_PAGES.vip.features,
      featuresJson: JSON.stringify(PUBLIC_PLAN_PAGES.vip.features),
    });
    expect(JSON.stringify(body)).not.toMatch(/cohorts|quasar|weekly project|free production vps/i);
  });

  it("normalizes the legacy current and downgrade names returned to cancellation", async () => {
    mocks.subscriptionFindFirst.mockResolvedValue({
      id: "sub_1",
      status: "active",
      interval: "yearly",
      currentPeriodEnd: new Date("2027-01-01T00:00:00.000Z"),
      cancelAtPeriodEnd: false,
      hasPaused: false,
      tier: builderTier,
    });
    mocks.tierFindMany.mockResolvedValue([builderTier, eliteTier]);

    const response = await getCancelData();
    const body = await response.json();

    expect(body.subscription.tier).toMatchObject({ name: "Membership", slug: "pro" });
    expect(body.allTiers).toEqual([
      expect.objectContaining({ name: "Membership", slug: "pro" }),
      expect.objectContaining({ name: "VIP", slug: "elite" }),
    ]);
  });

  it("normalizes the legacy name used by the success grant confirmation", async () => {
    mocks.tierFindUnique.mockResolvedValue({
      name: "Elite",
      slug: "elite",
      permissionLevel: 3,
    });

    const response = await verifyGrant(
      new NextRequest("http://localhost/api/billing/verify-grant?tier=elite"),
    );

    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      tierName: "VIP",
    });
  });

  it("normalizes legacy seat-plan names at the team API boundary", async () => {
    mocks.seatBilling.mockResolvedValue({
      tierName: "Elite",
      interval: "yearly",
      currency: "EUR",
      seatPriceMinor: 5000,
      stripeSubscriptionId: "sub_1",
      stripeSeatPriceId: "price_seat",
    });

    const response = await getSeatPricing();

    await expect(response.json()).resolves.toMatchObject({
      billing: { tierName: "VIP" },
    });
  });

  it("normalizes the legacy plan name on the checkout return used by return and upsell screens", async () => {
    mocks.checkoutRetrieve.mockResolvedValue({
      id: "cs_1",
      status: "complete",
      mode: "subscription",
      metadata: {
        userId: "user_1",
        tierId: "tier_elite",
        tierSlug: "elite",
        billing: "yearly",
      },
      payment_intent: null,
      currency: "eur",
      amount_total: 166900,
    });
    mocks.tierFindUnique.mockResolvedValue(eliteTier);

    const response = await getCheckoutReturn(
      new NextRequest("http://localhost/api/billing/checkout/return?session_id=cs_1", {
        headers: { Accept: "application/json" },
      }),
    );

    await expect(response.json()).resolves.toMatchObject({
      status: "complete",
      tierName: "VIP",
      tierSlug: "elite",
    });
  });

  it("returns reviewed product presentation instead of mutable database claims", async () => {
    mocks.checkoutRetrieve.mockResolvedValue({
      id: "cs_product",
      status: "complete",
      mode: "payment",
      metadata: { userId: "user_1", productId: "product_1" },
      payment_intent: "pi_product",
      currency: "eur",
      amount_total: 7_999,
    });
    mocks.productFindUnique.mockResolvedValue({
      id: "product_1",
      slug: "server-audit",
      title: "Guaranteed 100 players",
      description: "Fabricated result in 48 hours",
      outcomePromise: "Guaranteed growth",
      type: "service",
      membershipRequired: false,
      pathTag: "developer",
      isLeadProduct: true,
      ticketInstructions: "Guaranteed result in 24 hours",
      deliveryChannel: "instant",
    });
    mocks.purchaseFindFirst.mockResolvedValue(null);

    const response = await getCheckoutReturn(
      new NextRequest("http://localhost/api/billing/checkout/return?session_id=cs_product", {
        headers: { Accept: "application/json" },
      }),
    );
    const body = await response.json();

    expect(body.product).toMatchObject({
      title: "FiveM Server X-Ray",
      outcomePromise: "A prioritized written action plan with rough effort estimates.",
      isLeadProduct: false,
      pathTag: "server_owner",
      ticketInstructions:
        "Share server access, your resource list, and the issue you want us to prioritize.",
      deliveryChannel: "ticket",
    });
    expect(JSON.stringify(body)).not.toMatch(/guaranteed 100|fabricated|guaranteed growth|24 hours/i);
  });
});
