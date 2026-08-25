import { describe, expect, it } from "vitest";
import { withIntentReturnParams } from "./intent-return-url";

describe("Stripe intent return URLs", () => {
  it("preserves locale/query and carries PaymentIntent proof", () => {
    expect(
      withIntentReturnParams("https://fivemcoach.test/es/checkout/upsell?source=school", {
        paymentIntent: { id: "pi_1", client_secret: "pi_1_secret_abc" },
      }),
    ).toBe(
      "https://fivemcoach.test/es/checkout/upsell?source=school&payment_intent=pi_1&payment_intent_client_secret=pi_1_secret_abc",
    );
  });

  it("carries SetupIntent proof without inventing payment params", () => {
    const url = withIntentReturnParams("https://fivemcoach.test/checkout/success", {
      setupIntent: { id: "seti_1", client_secret: "seti_1_secret_abc" },
    });

    expect(url).toContain("setup_intent=seti_1");
    expect(url).toContain("setup_intent_client_secret=seti_1_secret_abc");
    expect(url).not.toContain("payment_intent=");
  });
});
