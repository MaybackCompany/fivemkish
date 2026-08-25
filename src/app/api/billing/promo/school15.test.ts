import { describe, expect, it } from "vitest";
import {
  isSchool15Code,
  validatePromotionCampaign,
} from "./school15";

const configuredCoupon = {
  valid: true,
  percentOff: 15,
  duration: "once",
};

describe("SCHOOL15 campaign policy", () => {
  it("matches the public code case-insensitively", () => {
    expect(isSchool15Code(" school15 ")).toBe(true);
  });

  it.each([
    ["pro", "monthly"],
    ["pro", "yearly"],
    ["elite", "monthly"],
    ["elite", "yearly"],
  ])("allows %s on %s for the first invoice", (tierSlug, billing) => {
    expect(
      validatePromotionCampaign({
        code: "SCHOOL15",
        tierSlug,
        billing,
        coupon: configuredCoupon,
      }),
    ).toEqual({ ok: true, campaign: "school15", firstInvoiceOnly: true });
  });

  it.each(["enterprise", "archive", "starter-kit"])(
    "rejects the ineligible tier %s",
    (tierSlug) => {
      expect(
        validatePromotionCampaign({
          code: "SCHOOL15",
          tierSlug,
          billing: "monthly",
          coupon: configuredCoupon,
        }),
      ).toMatchObject({ ok: false, detail: "school15_tier_ineligible" });
    },
  );

  it.each(["quarterly", "lifetime"])(
    "rejects the ineligible cadence %s",
    (billing) => {
      expect(
        validatePromotionCampaign({
          code: "SCHOOL15",
          tierSlug: "pro",
          billing,
          coupon: configuredCoupon,
        }),
      ).toMatchObject({ ok: false, detail: "school15_billing_ineligible" });
    },
  );

  it.each([
    [{ ...configuredCoupon, percentOff: 20 }, "wrong percentage"],
    [{ ...configuredCoupon, duration: "forever" }, "repeating duration"],
    [{ ...configuredCoupon, valid: false }, "invalid coupon"],
  ])("fails closed for a Stripe %s", (coupon) => {
    expect(
      validatePromotionCampaign({
        code: "SCHOOL15",
        tierSlug: "elite",
        billing: "yearly",
        coupon,
      }),
    ).toMatchObject({ ok: false, detail: "school15_stripe_misconfigured" });
  });

  it("does not change the policy of unrelated promotion codes", () => {
    expect(
      validatePromotionCampaign({
        code: "PARTNER20",
        tierSlug: "enterprise",
        billing: "lifetime",
        coupon: { valid: true, percentOff: 20, duration: "forever" },
      }),
    ).toEqual({ ok: true, campaign: null, firstInvoiceOnly: false });
  });
});
