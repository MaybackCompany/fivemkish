import { canonicalPlanPriceMinor } from "@/lib/pricing-matrix";

type PublicRecurringTier = "pro" | "elite";
type PublicRecurringCadence = "monthly" | "yearly";

interface RetrievedPrice {
  currency: string;
  unit_amount: number | null;
  currency_options?: Record<string, { unit_amount?: number | null }> | null;
}

interface StripePriceClient {
  prices: {
    retrieve(
      priceId: string,
      params: { expand: string[] },
    ): Promise<RetrievedPrice>;
  };
}

interface CanonicalPublicPriceInput {
  priceId: string;
  tierSlug: string;
  cadence: string;
  subscriptionCurrency: string;
}

export class CanonicalPublicPriceError extends Error {
  constructor(
    message: string,
    readonly details: Readonly<Record<string, string | number | null>>,
  ) {
    super(message);
    this.name = "CanonicalPublicPriceError";
  }
}

function isPublicTier(value: string): value is PublicRecurringTier {
  return value === "pro" || value === "elite";
}

function isPublicCadence(value: string): value is PublicRecurringCadence {
  return value === "monthly" || value === "yearly";
}

export async function configuredPriceAmountForCurrency(
  stripe: StripePriceClient,
  priceId: string,
  currency: string,
): Promise<number | null> {
  const normalizedCurrency = currency.toLowerCase();
  const price = await stripe.prices.retrieve(priceId, {
    expand: ["currency_options"],
  });
  return price.currency.toLowerCase() === normalizedCurrency
    ? price.unit_amount
    : price.currency_options?.[normalizedCurrency]?.unit_amount ?? null;
}

/**
 * Before a live subscription create/swap, verify the destination Price's EUR
 * amount against the immutable public offer. Other currencies and legacy
 * quarterly/lifetime contracts remain outside this clean-launch EUR guard.
 */
export async function assertCanonicalPublicRecurringPrice(
  stripe: StripePriceClient,
  input: CanonicalPublicPriceInput,
): Promise<
  | { validated: false }
  | { validated: true; currency: "EUR"; amountMinor: number }
> {
  const currency = input.subscriptionCurrency.toUpperCase();
  if (
    currency !== "EUR" ||
    !isPublicTier(input.tierSlug) ||
    !isPublicCadence(input.cadence)
  ) {
    return { validated: false };
  }

  const expected = canonicalPlanPriceMinor(input.tierSlug, input.cadence, currency);
  let configured: number | null;
  try {
    configured = await configuredPriceAmountForCurrency(
      stripe,
      input.priceId,
      currency,
    );
  } catch (error) {
    throw new CanonicalPublicPriceError("The configured Stripe price could not be verified.", {
      tierSlug: input.tierSlug,
      cadence: input.cadence,
      currency,
      priceId: input.priceId,
      expected,
      cause: error instanceof Error ? error.message : "unknown",
    });
  }

  if (expected == null || configured !== expected) {
    throw new CanonicalPublicPriceError("The configured Stripe price does not match the public offer.", {
      tierSlug: input.tierSlug,
      cadence: input.cadence,
      currency,
      priceId: input.priceId,
      expected,
      configured,
    });
  }

  return { validated: true, currency: "EUR", amountMinor: configured };
}
