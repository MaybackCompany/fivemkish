import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  db: {
    product: { findMany: vi.fn() },
    subscription: { findFirst: vi.fn() },
    subscriptionTier: { findUnique: vi.fn() },
    user: { findUnique: vi.fn(), update: vi.fn() },
    enterpriseApplication: { findUnique: vi.fn() },
  },
  getSession: vi.fn(),
  ensureGuestUser: vi.fn(),
  stripe: {
    customers: { update: vi.fn() },
    prices: { retrieve: vi.fn() },
    promotionCodes: { list: vi.fn() },
    subscriptions: { list: vi.fn(), cancel: vi.fn(), create: vi.fn() },
  },
  getOrCreateCustomer: vi.fn(),
  getCustomerPinnedCurrency: vi.fn(),
  upsertSubscriptionRecord: vi.fn(),
  checkAuthRateLimit: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/guest-checkout", () => ({
  ensureGuestUser: mocks.ensureGuestUser,
  backfillUserEmail: vi.fn(),
}));
vi.mock("@/lib/referral", () => ({ linkReferralOnSignup: vi.fn() }));
vi.mock("@/lib/auth-rate-limit", () => ({
  checkAuthRateLimit: mocks.checkAuthRateLimit,
  authRateLimitKey: vi.fn(() => "checkout-test"),
}));
vi.mock("@/lib/stripe", () => ({
  getStripeInstance: () => mocks.stripe,
  getOrCreateCustomer: mocks.getOrCreateCustomer,
  getCustomerPinnedCurrency: mocks.getCustomerPinnedCurrency,
  upsertSubscriptionRecord: mocks.upsertSubscriptionRecord,
  validateLifetimeTierFloor: vi.fn(),
}));

const publicPrices = {
  pro: { monthly: 4_900, yearly: 39_900 },
  elite: { monthly: 19_900, yearly: 166_900 },
} as const;

function tier(slug: "pro" | "elite") {
  return {
    id: `tier-${slug}`,
    slug,
    name: slug === "pro" ? "Membership" : "VIP",
    description: "Public plan",
    featuresJson: "[]",
    isActive: true,
    trialDays: 0,
    stripePriceId: `price-${slug}-monthly`,
    stripeQuarterlyPriceId: null,
    stripeYearlyPriceId: `price-${slug}-yearly`,
    stripeLifetimePriceId: null,
    stripeSeatPriceMonthly: null,
    stripeSeatPriceQuarterly: null,
    stripeSeatPriceYearly: null,
    stripeSeatPriceLifetime: null,
  };
}

function post(body: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/billing/intent", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: "qu_currency=EUR; qu_locale=en",
    },
    body: JSON.stringify(body),
  });
}

describe("checkout context continuity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkAuthRateLimit.mockResolvedValue({ allowed: true });
    mocks.ensureGuestUser.mockResolvedValue({ ok: true, userId: "guest-1", created: false });
    mocks.db.product.findMany.mockResolvedValue([]);
    mocks.db.subscription.findFirst.mockResolvedValue(null);
    mocks.db.user.findUnique.mockResolvedValue({
      email: "buyer@example.com",
      displayName: "Buyer",
    });
    mocks.db.user.update.mockResolvedValue({});
    mocks.getOrCreateCustomer.mockResolvedValue("cus-1");
    mocks.getCustomerPinnedCurrency.mockResolvedValue(null);
    mocks.stripe.customers.update.mockResolvedValue({});
    mocks.stripe.subscriptions.list.mockResolvedValue({ data: [] });
    mocks.stripe.prices.retrieve.mockImplementation(async (priceId: string) => {
      const [, slug, cadence] = priceId.split("-") as [string, "pro" | "elite", "monthly" | "yearly"];
      return {
        currency: "eur",
        unit_amount: publicPrices[slug][cadence],
        currency_options: {},
      };
    });
    mocks.stripe.subscriptions.create.mockImplementation(async (params: { metadata: Record<string, string> }) => {
      const slug = params.metadata.tierSlug as "pro" | "elite";
      const cadence = params.metadata.billing as "monthly" | "yearly";
      const amount = publicPrices[slug][cadence];
      return {
        id: `sub-${slug}-${cadence}`,
        status: "incomplete",
        latest_invoice: {
          id: "in-1",
          confirmation_secret: { client_secret: "pi-secret" },
          amount_due: amount,
          subtotal: amount,
          currency: "eur",
        },
        pending_setup_intent: null,
      };
    });
  });

  it.each([
    ["pro", "monthly", false],
    ["pro", "yearly", true],
    ["elite", "monthly", true],
    ["elite", "yearly", false],
  ] as const)(
    "preserves checkup context for %s %s (%s auth)",
    async (slug, billing, authenticated) => {
      mocks.getSession.mockResolvedValue(
        authenticated ? { user: { id: "member-1" } } : null,
      );
      mocks.db.subscriptionTier.findUnique.mockResolvedValue(tier(slug));

      const { POST } = await import("@/app/api/billing/intent/route");
      const response = await POST(post({
        tierSlug: slug,
        billing,
        email: authenticated ? undefined : "buyer@example.com",
        path: "server_owner",
        audiencePath: "existing_server",
        journeySource: "checkup",
      }));

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        amount: publicPrices[slug][billing],
        currency: "eur",
      });
      expect(mocks.stripe.subscriptions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: expect.objectContaining({
            audiencePath: "existing_server",
            path: "server_owner",
            journeySource: "checkup",
          }),
        }),
      );
      expect(mocks.db.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ selectedAudiencePath: "existing_server" }),
        }),
      );
      expect(mocks.ensureGuestUser).toHaveBeenCalledTimes(authenticated ? 0 : 1);
    },
  );

  it("drops invalid audience and journey input instead of persisting a guess", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "member-1" } });
    mocks.db.subscriptionTier.findUnique.mockResolvedValue(tier("pro"));

    const { POST } = await import("@/app/api/billing/intent/route");
    const response = await POST(post({
      tierSlug: "pro",
      billing: "monthly",
      audiencePath: "admin",
      path: "admin",
      journeySource: "bad source!",
    }));

    expect(response.status).toBe(200);
    const [{ metadata }] = mocks.stripe.subscriptions.create.mock.calls[0];
    expect(metadata).not.toHaveProperty("audiencePath");
    expect(metadata).not.toHaveProperty("path");
    expect(metadata).not.toHaveProperty("journeySource");
    expect(mocks.db.user.update).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ selectedAudiencePath: expect.anything() }),
      }),
    );
  });
});
