import { describe, expect, it } from "vitest";

import { formatMinorUnits } from "@/lib/pricing-matrix";
import { XRAY_EUR_TARGET_MINOR, XRAY_SLA_DAYS } from "@/lib/xray-slots";
import { SERVER_OWNER_EXPERIMENT } from "@/lib/north-star-preview/server-owner-experiment";

describe("protected Server Owner landing experiment", () => {
  it("keeps one problem, one mechanism, one offer, and one primary CTA", () => {
    expect(SERVER_OWNER_EXPERIMENT.audience).toBe("FiveM server owners");
    expect(SERVER_OWNER_EXPERIMENT.problem).toBe(
      "I do not know what to build, fix, or prioritize next.",
    );
    expect(SERVER_OWNER_EXPERIMENT.mechanism).toBe(
      "Diagnosis followed by a prioritized written plan.",
    );
    expect(SERVER_OWNER_EXPERIMENT.offer.name).toBe("Server X-Ray");
    expect(SERVER_OWNER_EXPERIMENT.primaryCta).toBe("Get my Server X-Ray");
    expect(SERVER_OWNER_EXPERIMENT.secondaryCtas).toEqual([]);
  });

  it("marks the commercial copy as a dated production snapshot without wiring checkout", () => {
    expect(SERVER_OWNER_EXPERIMENT.offer).toMatchObject({
      status: "current-production-snapshot",
      price: formatMinorUnits(XRAY_EUR_TARGET_MINOR, "EUR"),
      cadence: "one-time payment",
      delivery: `Within ${XRAY_SLA_DAYS} days after required access and information arrive`,
      remedy:
        "If delivery is late, FiveMCoach keeps working at no extra cost until it is delivered.",
      snapshotDate: "2026-08-11",
    });
    expect(SERVER_OWNER_EXPERIMENT.previewAction).toEqual({
      kind: "preview-only",
      connected: false,
    });
  });

  it("uses only clearly labelled fictional sample artifact data", () => {
    expect(SERVER_OWNER_EXPERIMENT.artifact.label).toBe(
      "Fictional sample Server X-Ray",
    );
    expect(SERVER_OWNER_EXPERIMENT.artifact.server).toBe(
      "Project Meridian (fictional)",
    );
    expect(SERVER_OWNER_EXPERIMENT.artifact.findings).toHaveLength(3);
    expect(SERVER_OWNER_EXPERIMENT.artifact.priorities).toHaveLength(3);
    expect(SERVER_OWNER_EXPERIMENT.artifact).not.toHaveProperty("customerId");
    expect(SERVER_OWNER_EXPERIMENT.artifact).not.toHaveProperty("paymentId");
  });
});

