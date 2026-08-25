import { describe, expect, it } from "vitest";
import { purchaseAcquisitionJson } from "@/lib/purchase-attribution";

describe("purchase acquisition reconciliation", () => {
  it("preserves canonical offer, cadence, audience, source, and first touch", () => {
    expect(
      JSON.parse(
        purchaseAcquisitionJson({
          tierSlug: "pro",
          billing: "yearly",
          audiencePath: "tebex_seller",
          path: "developer",
          acquisitionSource: "audience-tebex-seller",
          intakeId: "intake_123",
          applicationId: "application_456",
          utm: JSON.stringify({ s: "google", m: "organic", c: "launch", t: "2026-08-15T00:00:00.000Z" }),
        }) ?? "{}",
      ),
    ).toEqual({
      offer: "Membership",
      billing: "yearly",
      audiencePath: "tebex_seller",
      learningPath: "developer",
      acquisitionSource: "audience-tebex-seller",
      intakeId: "intake_123",
      applicationId: "application_456",
      firstTouch: {
        source: "google",
        medium: "organic",
        campaign: "launch",
        ts: "2026-08-15T00:00:00.000Z",
      },
    });
  });

  it("drops invalid user-controlled metadata instead of storing a guess", () => {
    expect(
      purchaseAcquisitionJson({
        tierSlug: "invented",
        billing: "weekly",
        audiencePath: "everyone",
        path: "admin",
        acquisitionSource: "bad source with spaces",
        intakeId: "x".repeat(300),
        applicationId: "x".repeat(300),
      }),
    ).toBeNull();
  });
});
