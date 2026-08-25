import { describe, expect, it } from "vitest";
import {
  APPROVED_AUDIENCE_PATHS,
  PUBLIC_PLAN_PAGES,
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";
import { resolvePrice } from "@/lib/resolve-price";

describe("canonical public offer contract", () => {
  it("keeps the approved prices and stable checkout tier identifiers", () => {
    expect(PUBLIC_PLAN_PAGES.membership).toMatchObject({
      publicName: "Membership",
      checkoutTier: "pro",
      price: { monthlyMinor: 4_900, annualMinor: 39_900 },
    });
    expect(PUBLIC_PLAN_PAGES.vip).toMatchObject({
      publicName: "VIP",
      checkoutTier: "elite",
      price: { monthlyMinor: 19_900, annualMinor: 166_900 },
    });
    expect(PUBLIC_PLAN_PAGES.enterprise).toMatchObject({
      publicName: "Enterprise",
      checkoutTier: "enterprise",
      price: null,
    });
  });

  it("charges the public EUR amount selected by each Membership and VIP checkout", () => {
    const cases = [
      { plan: "membership", tier: "pro", interval: "monthly", amount: 4_900 },
      { plan: "membership", tier: "pro", interval: "yearly", amount: 39_900 },
      { plan: "vip", tier: "elite", interval: "monthly", amount: 19_900 },
      { plan: "vip", tier: "elite", interval: "yearly", amount: 166_900 },
    ] as const;

    for (const { plan, tier, interval, amount } of cases) {
      const publicPrice = interval === "monthly"
        ? PUBLIC_PLAN_PAGES[plan].price?.monthlyMinor
        : PUBLIC_PLAN_PAGES[plan].price?.annualMinor;
      const checkoutPrice = resolvePrice({
        tier,
        currency: "EUR",
        interval,
        seats: 1,
      }).planMinor;

      expect(publicPrice, `${plan}/${interval} public price`).toBe(amount);
      expect(checkoutPrice, `${tier}/${interval} checkout price`).toBe(amount);
    }
  });

  it("supports every approved audience without creating audience-specific offers", () => {
    expect(APPROVED_AUDIENCE_PATHS).toEqual([
      "server_owner",
      "developer",
      "tebex_seller",
      "existing_server",
    ]);

    for (const plan of Object.values(PUBLIC_PLAN_PAGES)) {
      expect(plan.allowedAudiences).toEqual(APPROVED_AUDIENCE_PATHS);
    }
  });

  it("maps private legacy identifiers to permanent public names", () => {
    expect(publicOfferNameForLegacyTier("builder")).toBe("Membership");
    expect(publicOfferNameForLegacyTier("basic")).toBe("Membership");
    expect(publicOfferNameForLegacyTier("pro")).toBe("Membership");
    expect(publicOfferNameForLegacyTier("membership")).toBe("Membership");
    expect(publicOfferNameForLegacyTier("elite")).toBe("VIP");
    expect(publicOfferNameForLegacyTier("vip")).toBe("VIP");
    expect(publicOfferNameForLegacyTier("enterprise")).toBe("Enterprise");
    expect(publicOfferNameForLegacyTier("free")).toBeNull();
    expect(publicOfferNameForLegacyTier(null)).toBeNull();
    expect(publicOfferLabelForLegacyPlanLabel("Builder · Yearly")).toBe("Membership · Yearly");
    expect(publicOfferLabelForLegacyPlanLabel("Elite Lifetime")).toBe("VIP Lifetime");
    expect(publicOfferLabelForLegacyPlanLabel("Free · locked")).toBe("Free · locked");
  });
});
