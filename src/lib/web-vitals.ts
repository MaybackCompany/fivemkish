export type WebVitalName = "CLS" | "FCP" | "INP" | "LCP" | "TTFB";
export type WebVitalRating = "good" | "needs-improvement" | "poor";

export interface WebVitalMetricInput {
  id: string;
  name: WebVitalName;
  value: number;
  delta: number;
  rating: WebVitalRating;
  navigationType: string;
}

export interface WebVitalGaEvent {
  name: string;
  params: {
    value: number;
    metric_delta: number;
    metric_id: string;
    metric_rating: string;
    navigation_type: string;
    non_interaction: true;
    transport_type: "beacon";
  };
}

/** Convert a Next.js field metric into GA4's integer event shape. */
export function webVitalGaEvent(metric: WebVitalMetricInput): WebVitalGaEvent {
  const multiplier = metric.name === "CLS" ? 1000 : 1;
  return {
    name: metric.name,
    params: {
      value: Math.round(metric.value * multiplier),
      metric_delta: Math.round(metric.delta * multiplier),
      metric_id: metric.id,
      metric_rating: metric.rating,
      navigation_type: metric.navigationType,
      non_interaction: true,
      transport_type: "beacon",
    },
  };
}

