import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { localizedAddonMinor } from "@/lib/pricing-matrix";

const mocks = vi.hoisted(() => {
  const db = {
    product: { findMany: vi.fn() },
    subscriptionTier: { findUnique: vi.fn() },
    subscription: { findFirst: vi.fn() },
    user: { findUnique: vi.fn(), update: vi.fn() },
    emailLog: { findUnique: vi.fn(), create: vi.fn() },
    enterpriseApplication: { findUnique: vi.fn() },
  };
  const stripe = {
    customers: { update: vi.fn() },
    prices: { retrieve: vi.fn() },
    products: { retrieve: vi.fn(), create: vi.fn() },
    promotionCodes: { list: vi.fn() },
    paymentIntents: { create: vi.fn() },
    subscriptions: { create: vi.fn(), list: vi.fn(), cancel: vi.fn() },
  };
  return {
    db,
    stripe,
    getSession: vi.fn(),
    getOrCreateCustomer: vi.fn(),
    getCustomerPinnedCurrency: vi.fn(),
    grantLifetimeAccess: vi.fn(),
    validateLifetimeTierFloor: vi.fn(),
    upsertSubscriptionRecord: vi.fn(),
    syncUserRoles: vi.fn(),
    checkAuthRateLimit: vi.fn(),
    authRateLimitKey: vi.fn(),
  };
});

vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/permissions", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/stripe", () => ({
  getStripeInstance: () => mocks.stripe,
  getOrCreateCustomer: mocks.getOrCreateCustomer,
  getCustomerPinnedCurrency: mocks.getCustomerPinnedCurrency,
  grantLifetimeAccess: mocks.grantLifetimeAccess,
  validateLifetimeTierFloor: mocks.validateLifetimeTierFloor,
  upsertSubscriptionRecord: mocks.upsertSubscriptionRecord,
}));
vi.mock("@/lib/discord-roles", () => ({ syncUserRoles: mocks.syncUserRoles }));
vi.mock("@/lib/email/sender", () => ({
  EmailSender: { send: vi.fn() },
}));
vi.mock("@/lib/guest-checkout", () => ({
  ensureGuestUser: vi.fn(),
  sendGuestSetPassword: vi.fn(),
  backfillUserEmail: vi.fn(),
}));
vi.mock("@/lib/referral", () => ({ linkReferralOnSignup: vi.fn() }));
vi.mock("@/lib/auth-rate-limit", () => ({
  checkAuthRateLimit: mocks.checkAuthRateLimit,
  authRateLimitKey: mocks.authRateLimitKey,
}));

const tier = {
  id: "tier-builder",
  slug: "builder",
  name: "Builder",
  description: "Builder lifetime access",
  featuresJson: "[]",
  isActive: true,
  trialDays: 0,
  stripePriceId: "price_monthly",
  stripeQuarterlyPriceId: "price_quarterly",
  stripeYearlyPriceId: "price_yearly",
  stripeLifetimePriceId: "price_lifetime",
  stripeSeatLifetimePriceId: null,
  permissionLevel: 2,
};

function approvedAuditProduct() {
  return {
    id: "product-audit",
    slug: "server-audit",
    title: "Mutable audit title",
    description: "Mutable description",
    outcomePromise: "Mutable outcome",
    price: 7_999,
    type: "service",
    isActive: true,
    stripePriceId: "price_audit",
    accessGrantsJson: "[]",
    deliveryChannel: "ticket",
    membershipRequired: false,
  };
}

function coupon(overrides: Record<string, unknown> = {}) {
  return {
    id: "coupon-free",
    object: "coupon",
    valid: true,
    percent_off: 100,
    amount_off: null,
    currency: null,
    currency_options: null,
    applies_to: null,
    max_redemptions: null,
    times_redeemed: 0,
    redeem_by: null,
    ...overrides,
  };
}

function promotionCode(
  couponValue = coupon(),
  overrides: Record<string, unknown> = {},
) {
  return {
    id: "promo-free",
    object: "promotion_code",
    active: true,
    code: "FREE100",
    customer: null,
    customer_account: null,
    expires_at: null,
    max_redemptions: null,
    times_redeemed: 0,
    restrictions: {
      first_time_transaction: false,
      minimum_amount: null,
      minimum_amount_currency: null,
    },
    promotion: { type: "coupon", coupon: couponValue },
    ...overrides,
  };
}

function request(
  promotionCodeValue = "FREE100",
  billing = "lifetime",
  tierSlug = tier.slug,
) {
  return new NextRequest("http://localhost/api/billing/intent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      tierSlug,
      billing,
      promotionCode: promotionCodeValue,
    }),
  });
}

describe("POST /api/billing/intent lifetime promotion security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkAuthRateLimit.mockResolvedValue({ allowed: true });
    mocks.authRateLimitKey.mockImplementation((_request: unknown, identity?: string) => identity ?? "test");
    mocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
    mocks.db.subscriptionTier.findUnique.mockResolvedValue(tier);
    mocks.db.user.findUnique.mockResolvedValue({
      email: "member@example.test",
      displayName: "Member",
    });
    mocks.db.user.update.mockResolvedValue({});
    mocks.getOrCreateCustomer.mockResolvedValue("cus_1");
    mocks.getCustomerPinnedCurrency.mockResolvedValue(null);
    mocks.stripe.customers.update.mockResolvedValue({});
    mocks.stripe.prices.retrieve.mockResolvedValue({
      id: "price_lifetime",
      unit_amount: 10_000,
      currency: "usd",
      currency_options: {},
    });
    mocks.stripe.promotionCodes.list.mockResolvedValue({
      data: [promotionCode()],
    });
    mocks.stripe.paymentIntents.create.mockResolvedValue({
      id: "pi_1",
      client_secret: "pi_1_secret_test",
    });
    mocks.grantLifetimeAccess.mockResolvedValue(undefined);
    mocks.validateLifetimeTierFloor.mockResolvedValue({
      allowed: true,
      targetPermissionLevel: 2,
      ownedPermissionLevel: 0,
    });
  });

  it.each([
    ["pro", "quarterly"],
    ["pro", "lifetime"],
    ["elite", "quarterly"],
    ["elite", "lifetime"],
  ])("rejects a new public %s %s purchase before any billing mutation", async (tierSlug, billing) => {
    const { POST } = await import("@/app/api/billing/intent/route");
    const response = await POST(request("", billing, tierSlug));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      detail: "unsupported_public_billing_cadence",
    });
    expect(mocks.db.user.update).not.toHaveBeenCalled();
    expect(mocks.stripe.paymentIntents.create).not.toHaveBeenCalled();
    expect(mocks.stripe.subscriptions.create).not.toHaveBeenCalled();
  });

  it("blocks a lower lifetime tier before creating a PaymentIntent", async () => {
    mocks.validateLifetimeTierFloor.mockResolvedValueOnce({
      allowed: false,
      targetPermissionLevel: 2,
      ownedPermissionLevel: 3,
    });

    const { POST } = await import("@/app/api/billing/intent/route");
    const response = await POST(request(""));

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      detail: "lifetime_tier_below_current_access",
    });
    expect(mocks.stripe.paymentIntents.create).not.toHaveBeenCalled();
  });

  it("rejects concurrent replays of a 100%-off lifetime promo without granting access", async () => {
    const { POST } = await import("@/app/api/billing/intent/route");

    const responses = await Promise.all([POST(request()), POST(request())]);
    const bodies = await Promise.all(responses.map((response) => response.json()));

    expect(responses.map((response) => response.status)).toEqual([400, 400]);
    expect(bodies.map((body) => body.detail)).toEqual([
      "promo_zero_total_unsupported",
      "promo_zero_total_unsupported",
    ]);
    expect(mocks.grantLifetimeAccess).not.toHaveBeenCalled();
    expect(mocks.stripe.paymentIntents.create).not.toHaveBeenCalled();
  });

  it("rejects a new public lifetime purchase before evaluating SCHOOL15", async () => {
    mocks.db.subscriptionTier.findUnique.mockResolvedValueOnce({
      ...tier,
      slug: "pro",
    });
    mocks.stripe.promotionCodes.list.mockResolvedValue({
      data: [
        promotionCode(coupon({ percent_off: 15, duration: "once" }), {
          code: "SCHOOL15",
        }),
      ],
    });

    const { POST } = await import("@/app/api/billing/intent/route");
    const response = await POST(request("SCHOOL15", "lifetime", "pro"));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      detail: "unsupported_public_billing_cadence",
    });
    expect(mocks.stripe.paymentIntents.create).not.toHaveBeenCalled();
  });

  it("rejects limited-use promos because a raw PaymentIntent cannot consume them atomically", async () => {
    mocks.stripe.promotionCodes.list.mockResolvedValue({
      data: [
        promotionCode(coupon({ percent_off: 20 }), {
          max_redemptions: 1,
        }),
      ],
    });

    const { POST } = await import("@/app/api/billing/intent/route");
    const response = await POST(request());

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      detail: "promo_limited_unsupported",
    });
    expect(mocks.stripe.paymentIntents.create).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: "another Stripe customer",
      value: promotionCode(coupon({ percent_off: 20 }), { customer: "cus_other" }),
      detail: "promo_customer_mismatch",
    },
    {
      name: "first transaction only",
      value: promotionCode(coupon({ percent_off: 20 }), {
        restrictions: {
          first_time_transaction: true,
          minimum_amount: null,
          minimum_amount_currency: null,
        },
      }),
      detail: "promo_first_time_unsupported",
    },
    {
      name: "specific Stripe products",
      value: promotionCode(
        coupon({ percent_off: 20, applies_to: { products: ["prod_other"] } }),
      ),
      detail: "promo_product_restricted",
    },
    {
      name: "a higher minimum amount",
      value: promotionCode(coupon({ percent_off: 20 }), {
        restrictions: {
          first_time_transaction: false,
          minimum_amount: 12_000,
          minimum_amount_currency: "usd",
        },
      }),
      detail: "promo_minimum_not_met",
    },
    {
      name: "another amount-off currency",
      value: promotionCode(
        coupon({ percent_off: null, amount_off: 2_000, currency: "eur" }),
      ),
      detail: "promo_currency_mismatch",
    },
  ])("rejects a promo restricted to $name", async ({ value, detail }) => {
    mocks.stripe.promotionCodes.list.mockResolvedValue({ data: [value] });

    const { POST } = await import("@/app/api/billing/intent/route");
    const response = await POST(request());

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ detail });
    expect(mocks.stripe.paymentIntents.create).not.toHaveBeenCalled();
  });

  it("preserves an unrestricted partial discount and records the audited amounts", async () => {
    mocks.stripe.promotionCodes.list.mockResolvedValue({
      data: [promotionCode(coupon({ percent_off: 20 }))],
    });

    const { POST } = await import("@/app/api/billing/intent/route");
    const response = await POST(request("SAVE20"));

    expect(response.status).toBe(200);
    expect(mocks.stripe.paymentIntents.create).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 8_000,
        currency: "usd",
        metadata: expect.objectContaining({
          promotionCode: "FREE100",
          subtotalCents: "10000",
          discountCents: "2000",
        }),
      }),
    );
  });
});

describe("POST /api/billing/intent canonical EUR price parity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkAuthRateLimit.mockResolvedValue({ allowed: true });
    mocks.authRateLimitKey.mockImplementation(
      (_request: unknown, identity?: string) => identity ?? "test",
    );
    mocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
    mocks.db.product.findMany.mockResolvedValue([]);
    mocks.db.subscription.findFirst.mockResolvedValue(null);
    mocks.db.subscriptionTier.findUnique.mockResolvedValue({
      ...tier,
      slug: "pro",
      name: "Membership",
      stripeSeatPriceMonthly: null,
      stripeSeatPriceQuarterly: null,
      stripeSeatPriceYearly: null,
      stripeSeatPriceLifetime: null,
    });
    mocks.db.user.findUnique.mockResolvedValue({
      email: "member@example.test",
      displayName: "Member",
    });
    mocks.db.user.update.mockResolvedValue({});
    mocks.getOrCreateCustomer.mockResolvedValue("cus_1");
    mocks.getCustomerPinnedCurrency.mockResolvedValue(null);
    mocks.stripe.customers.update.mockResolvedValue({});
    mocks.stripe.prices.retrieve.mockResolvedValue({
      id: "price_monthly",
      unit_amount: 4_399,
      currency: "usd",
      currency_options: { eur: { unit_amount: 3_799 } },
    });
    mocks.stripe.promotionCodes.list.mockResolvedValue({ data: [] });
    mocks.stripe.subscriptions.list.mockResolvedValue({ data: [] });
    mocks.stripe.subscriptions.create.mockResolvedValue({
      id: "sub_1",
      status: "incomplete",
      latest_invoice: {
        amount_due: 3_799,
        subtotal: 3_799,
        currency: "eur",
        confirmation_secret: { client_secret: "pi_secret_test" },
      },
      pending_setup_intent: null,
    });
    mocks.upsertSubscriptionRecord.mockResolvedValue(undefined);
  });

  it("fails closed before creating a subscription when the configured EUR amount drifted", async () => {
    const { POST } = await import("@/app/api/billing/intent/route");
    const response = await POST(new NextRequest("http://localhost/api/billing/intent", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "qu_currency=EUR",
      },
      body: JSON.stringify({ tierSlug: "pro", billing: "monthly" }),
    }));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      detail: "price_configuration_mismatch",
    });
    expect(mocks.stripe.subscriptions.create).not.toHaveBeenCalled();
  });
});

describe("POST /api/billing/intent add-on parity", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkAuthRateLimit.mockResolvedValue({ allowed: true });
    mocks.authRateLimitKey.mockImplementation(
      (_request: unknown, identity?: string) => identity ?? "test",
    );
    mocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
    mocks.db.product.findMany.mockResolvedValue([approvedAuditProduct()]);
    mocks.db.subscription.findFirst.mockResolvedValue(null);
    mocks.db.subscriptionTier.findUnique.mockResolvedValue({
      ...tier,
      slug: "pro",
      name: "Membership",
      featuresJson: "[]",
      stripeSeatPriceMonthly: null,
      stripeSeatPriceQuarterly: null,
      stripeSeatPriceYearly: null,
      stripeSeatPriceLifetime: null,
    });
    mocks.db.user.findUnique.mockResolvedValue({
      email: "member@example.test",
      displayName: "Member",
    });
    mocks.db.user.update.mockResolvedValue({});
    mocks.getOrCreateCustomer.mockResolvedValue("cus_1");
    mocks.getCustomerPinnedCurrency.mockResolvedValue(null);
    mocks.stripe.customers.update.mockResolvedValue({});
    mocks.stripe.promotionCodes.list.mockResolvedValue({ data: [] });
    mocks.stripe.subscriptions.list.mockResolvedValue({ data: [] });
    mocks.stripe.subscriptions.create.mockResolvedValue({
      id: "sub_1",
      status: "incomplete",
      latest_invoice: {
        amount_due: 4_900,
        subtotal: 4_900,
        currency: "eur",
        confirmation_secret: { client_secret: "pi_secret_test" },
      },
      pending_setup_intent: null,
    });
    mocks.upsertSubscriptionRecord.mockResolvedValue(undefined);
  });

  it("fails the whole checkout when an approved add-on cannot be attached", async () => {
    mocks.stripe.prices.retrieve.mockImplementation(async (priceId: string) => {
      if (priceId === "price_audit") throw new Error("missing Stripe product");
      return {
        id: priceId,
        unit_amount: 19_900,
        currency: "aed",
        currency_options: { eur: { unit_amount: 4_900 } },
      };
    });
    const { POST } = await import("@/app/api/billing/intent/route");

    const response = await POST(new NextRequest("http://localhost/api/billing/intent", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "qu_currency=EUR",
      },
      body: JSON.stringify({
        tierSlug: "pro",
        billing: "monthly",
        orderBumpProductIds: ["product-audit"],
      }),
    }));

    expect(response.status).toBe(500);
    expect(mocks.stripe.subscriptions.create).not.toHaveBeenCalled();
  });

  it("rejects a mixed approved and retired add-on request atomically", async () => {
    mocks.db.product.findMany.mockResolvedValue([
      approvedAuditProduct(),
      {
        id: "retired-addon",
        slug: "strategy-sessions-3pack",
        title: "Retired calls",
        description: "Retired",
        outcomePromise: "Retired",
        price: 15_000,
        type: "service",
        isActive: true,
        stripePriceId: null,
        accessGrantsJson: "[]",
        deliveryChannel: "ticket",
        membershipRequired: false,
      },
    ]);
    const { POST } = await import("@/app/api/billing/intent/route");

    const response = await POST(new NextRequest("http://localhost/api/billing/intent", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tierSlug: "pro",
        billing: "monthly",
        orderBumpProductIds: ["product-audit", "retired-addon"],
      }),
    }));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      detail: "order_bump_unavailable",
    });
    expect(mocks.getOrCreateCustomer).not.toHaveBeenCalled();
    expect(mocks.stripe.subscriptions.create).not.toHaveBeenCalled();
  });

  it("charges and fulfills every accepted add-on at the same localized amount", async () => {
    const addonAmount = localizedAddonMinor(7_999, "EUR");
    mocks.stripe.prices.retrieve.mockImplementation(async (priceId: string) => {
      if (priceId === "price_audit") {
        return {
          id: priceId,
          product: "prod_audit",
          unit_amount: 7_999,
          currency: "usd",
          currency_options: {},
        };
      }
      return {
        id: priceId,
        unit_amount: 19_900,
        currency: "aed",
        currency_options: { eur: { unit_amount: 4_900 } },
      };
    });
    mocks.stripe.subscriptions.create.mockImplementation(async () => ({
      id: "sub_with_audit",
      status: "incomplete",
      latest_invoice: {
        amount_due: 4_900 + addonAmount,
        subtotal: 4_900 + addonAmount,
        currency: "eur",
        confirmation_secret: { client_secret: "pi_secret_test" },
      },
      pending_setup_intent: null,
    }));
    const { POST } = await import("@/app/api/billing/intent/route");

    const response = await POST(new NextRequest("http://localhost/api/billing/intent", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: "qu_currency=EUR",
      },
      body: JSON.stringify({
        tierSlug: "pro",
        billing: "monthly",
        orderBumpProductIds: ["product-audit"],
      }),
    }));

    expect(response.status).toBe(200);
    const params = mocks.stripe.subscriptions.create.mock.calls[0]?.[0];
    expect(params.add_invoice_items).toEqual([
      {
        price_data: {
          currency: "eur",
          product: "prod_audit",
          unit_amount: addonAmount,
        },
        quantity: 1,
      },
    ]);
    expect(JSON.parse(params.metadata.orderBumpProductIds)).toEqual([
      "product-audit",
    ]);
    await expect(response.json()).resolves.toMatchObject({
      amount: 4_900 + addonAmount,
      subtotal: 4_900 + addonAmount,
      currency: "eur",
    });
  });
});

function enterpriseRequest(intakeId?: string) {
  return new NextRequest("http://localhost/api/billing/intent", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ hours: 8, intakeId }),
  });
}

describe("POST /api/billing/intent enterprise application gate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkAuthRateLimit.mockResolvedValue({ allowed: true });
    mocks.authRateLimitKey.mockImplementation(
      (_request: unknown, identity?: string) => identity ?? "test",
    );
    mocks.getSession.mockResolvedValue({ user: { id: "user-1" } });
    mocks.db.user.findUnique.mockResolvedValue({
      email: "member@example.test",
      displayName: "Member",
    });
    mocks.getOrCreateCustomer.mockResolvedValue("cus_1");
    mocks.getCustomerPinnedCurrency.mockResolvedValue(null);
    mocks.stripe.prices.retrieve.mockResolvedValue({
      id: "price_enterprise",
      unit_amount: 59_000,
      currency: "eur",
      currency_options: {},
    });
    mocks.stripe.paymentIntents.create.mockResolvedValue({
      id: "pi_enterprise",
      client_secret: "pi_enterprise_secret_test",
    });
  });

  it("requires an application id before enterprise payment", async () => {
    const { POST } = await import("@/app/api/billing/intent/route");
    const response = await POST(enterpriseRequest());

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      detail: "enterprise_application_required",
    });
    expect(mocks.stripe.paymentIntents.create).not.toHaveBeenCalled();
  });

  it.each([
    ["missing", null],
    ["wrong kind", { applicationKind: "service", email: "member@example.test", qualificationStatus: "qualified", status: "accepted" }],
    ["not accepted", { applicationKind: "enterprise", email: "member@example.test", qualificationStatus: "qualified", status: "pending" }],
    ["not qualified", { applicationKind: "enterprise", email: "member@example.test", qualificationStatus: "not_qualified", status: "accepted" }],
    ["another buyer", { applicationKind: "enterprise", email: "other@example.test", qualificationStatus: "qualified", status: "accepted" }],
  ])("rejects a %s application", async (_name, application) => {
    mocks.db.enterpriseApplication.findUnique.mockResolvedValue(application);
    const { POST } = await import("@/app/api/billing/intent/route");
    const response = await POST(enterpriseRequest("application_123"));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      detail: "enterprise_application_not_approved",
    });
    expect(mocks.stripe.paymentIntents.create).not.toHaveBeenCalled();
  });

  it("creates payment only for the accepted matching application and carries its audit id", async () => {
    mocks.db.enterpriseApplication.findUnique.mockResolvedValue({
      applicationKind: "enterprise",
      email: "member@example.test",
      qualificationStatus: "review",
      status: "accepted",
    });
    const { POST } = await import("@/app/api/billing/intent/route");
    const response = await POST(enterpriseRequest("application_123"));

    expect(response.status).toBe(200);
    expect(mocks.stripe.paymentIntents.create).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({
          kind: "enterprise_hours",
          applicationId: "application_123",
        }),
      }),
    );
  });
});
