import { describe, expect, it } from "vitest";
import { webVitalGaEvent } from "./web-vitals";

describe("webVitalGaEvent", () => {
  it("scales CLS for GA while retaining the diagnostic dimensions", () => {
    expect(
      webVitalGaEvent({
        id: "v4-1",
        name: "CLS",
        value: 0.0874,
        delta: 0.012,
        rating: "good",
        navigationType: "navigate",
      }),
    ).toEqual({
      name: "CLS",
      params: {
        value: 87,
        metric_delta: 12,
        metric_id: "v4-1",
        metric_rating: "good",
        navigation_type: "navigate",
        non_interaction: true,
        transport_type: "beacon",
      },
    });
  });

  it("rounds timing metrics without applying the CLS multiplier", () => {
    expect(
      webVitalGaEvent({
        id: "v4-2",
        name: "LCP",
        value: 2488.7,
        delta: 210.3,
        rating: "needs-improvement",
        navigationType: "reload",
      }),
    ).toMatchObject({
      name: "LCP",
      params: { value: 2489, metric_delta: 210 },
    });
  });
});

