import { describe, expect, it, vi } from "vitest";
import {
  assertCanonicalPublicRecurringPrice,
  CanonicalPublicPriceError,
  configuredPriceAmountForCurrency,
} from "./canonical-subscription-price";

function stripePrice(
  currency: string,
  unitAmount: number,
  currencyOptions: Record<string, number> = {},
) {
  return {
    currency,
    unit_amount: unitAmount,
    currency_options: Object.fromEntries(
      Object.entries(currencyOptions).map(([code, amount]) => [code, { unit_amount: amount }]),
    ),
  };
}

describe("canonical public recurring Stripe price guard", () => {
  it.each([
    ["eur", stripePrice("eur", 39_900), 39_900],
    ["eur", stripePrice("aed", 128_570, { eur: 39_900 }), 39_900],
  ] as const)("resolves the amount Stripe configured for %s", async (currency, price, amount) => {
    const retrieve = vi.fn().mockResolvedValue(price);

    await expect(
      configuredPriceAmountForCurrency(
        { prices: { retrieve } },
        "price_pro_yearly",
        currency,
      ),
    ).resolves.toBe(amount);
  });

  it.each([
    ["pro", "monthly", 4_900],
    ["pro", "yearly", 39_900],
    ["elite", "monthly", 19_900],
    ["elite", "yearly", 166_900],
  ] as const)("accepts canonical EUR %s %s", async (tierSlug, cadence, amount) => {
    const retrieve = vi.fn().mockResolvedValue(stripePrice("aed", 99_999, { eur: amount }));

    await expect(
      assertCanonicalPublicRecurringPrice(
        { prices: { retrieve } },
        { priceId: `price_${tierSlug}_${cadence}`, tierSlug, cadence, subscriptionCurrency: "eur" },
      ),
    ).resolves.toEqual({ validated: true, currency: "EUR", amountMinor: amount });
    expect(retrieve).toHaveBeenCalledWith(`price_${tierSlug}_${cadence}`, {
      expand: ["currency_options"],
    });
  });

  it("fails closed when the destination Stripe EUR option drifts", async () => {
    const retrieve = vi.fn().mockResolvedValue(stripePrice("aed", 99_999, { eur: 9_900 }));

    await expect(
      assertCanonicalPublicRecurringPrice(
        { prices: { retrieve } },
        {
          priceId: "price_elite_yearly",
          tierSlug: "elite",
          cadence: "yearly",
          subscriptionCurrency: "EUR",
        },
      ),
    ).rejects.toBeInstanceOf(CanonicalPublicPriceError);
  });

  it.each([
    { tierSlug: "elite", cadence: "lifetime", subscriptionCurrency: "EUR" },
    { tierSlug: "elite", cadence: "quarterly", subscriptionCurrency: "EUR" },
    { tierSlug: "enterprise", cadence: "monthly", subscriptionCurrency: "EUR" },
    { tierSlug: "elite", cadence: "monthly", subscriptionCurrency: "USD" },
  ])("leaves non-public recurring contracts outside this EUR guard: $tierSlug/$cadence/$subscriptionCurrency", async (input) => {
    const retrieve = vi.fn();

    await expect(
      assertCanonicalPublicRecurringPrice(
        { prices: { retrieve } },
        { priceId: "price_other", ...input },
      ),
    ).resolves.toEqual({ validated: false });
    expect(retrieve).not.toHaveBeenCalled();
  });
});
