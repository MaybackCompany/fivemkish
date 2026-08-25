import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const opinly = vi.hoisted(() => ({ track: vi.fn(async () => {}) }));

vi.mock("@opinly/backend", () => ({
  createOpinlyClient: () => opinly,
}));

import {
  anonIdFromStripeMetadata,
  trackOpinlyPurchase,
} from "@/lib/opinly-server";

describe("server-side Opinly consent boundary", () => {
  beforeEach(() => {
    vi.stubEnv("OPINLY_ANALYTICS_API_KEY", "test-secret");
    opinly.track.mockReset();
  });

  afterEach(() => vi.unstubAllEnvs());

  it("does not send a purchase from buyer email alone", async () => {
    await trackOpinlyPurchase({
      orderId: "pi_no_consent",
      amountMinor: 4900,
      currency: "eur",
      email: "buyer@example.com",
    });

    expect(opinly.track).not.toHaveBeenCalled();
  });

  it("sends a purchase when a consent-gated anonymous id was carried through checkout", async () => {
    await trackOpinlyPurchase({
      orderId: "pi_consented",
      amountMinor: 4900,
      currency: "eur",
      anonId: "anon-consented",
      email: "buyer@example.com",
    });

    expect(opinly.track).toHaveBeenCalledWith(
      "purchase",
      { value: 49, currency: "EUR" },
      {
        externalEventId: "pi_consented",
        anonId: "anon-consented",
        email: "buyer@example.com",
      },
    );
  });

  it("rejects anonymous ids without the explicit consent marker", () => {
    expect(anonIdFromStripeMetadata({ opinlyAnonId: "anon-unmarked" })).toBeNull();
    expect(
      anonIdFromStripeMetadata({
        opinlyAnonId: "anon-consented",
        opinlyConsent: "accepted",
      }),
    ).toBe("anon-consented");
  });
});
