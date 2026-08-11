import { describe, it, expect } from "vitest";
import { checkProductPurchasable, productHasFulfillment } from "./product-fulfillment";

const base = {
  slug: "x",
  isActive: true,
  price: 4900,
  stripePriceId: null as string | null,
  accessGrantsJson: "[]",
  deliveryChannel: "instant",
};

describe("productHasFulfillment", () => {
  it("true when the product grants access", () => {
    expect(productHasFulfillment({ ...base, accessGrantsJson: '[{"type":"course","id":"c1"}]' })).toBe(true);
  });
  it("true for ticket / discord delivery", () => {
    expect(productHasFulfillment({ ...base, deliveryChannel: "ticket" })).toBe(true);
    expect(productHasFulfillment({ ...base, deliveryChannel: "discord" })).toBe(true);
  });
  it("false for empty grants + instant/digital channel", () => {
    expect(productHasFulfillment({ ...base, deliveryChannel: "instant" })).toBe(false);
    expect(productHasFulfillment({ ...base, deliveryChannel: "digital" })).toBe(false);
  });
});

describe("checkProductPurchasable", () => {
  it("passes a ticket-delivered inline-priced service", () => {
    expect(checkProductPurchasable({ ...base, deliveryChannel: "ticket" })).toBeNull();
  });
  it("passes a course with a Stripe price + grants", () => {
    expect(
      checkProductPurchasable({ ...base, stripePriceId: "price_1", accessGrantsJson: '[{"type":"course","id":"c1"}]' }),
    ).toBeNull();
  });
  it("blocks inactive", () => {
    expect(checkProductPurchasable({ ...base, isActive: false, deliveryChannel: "ticket" })?.code).toBe("inactive");
  });
  it("blocks no price (no stripePriceId + price<=0)", () => {
    expect(checkProductPurchasable({ ...base, price: 0, deliveryChannel: "ticket" })?.code).toBe("no_price");
  });
  it("blocks inline price below the Stripe minimum", () => {
    expect(checkProductPurchasable({ ...base, price: 30, deliveryChannel: "ticket" })?.code).toBe("below_min");
  });
  it("blocks a purchasable product that grants nothing", () => {
    expect(checkProductPurchasable({ ...base, deliveryChannel: "instant" })?.code).toBe("no_fulfillment");
  });
});

