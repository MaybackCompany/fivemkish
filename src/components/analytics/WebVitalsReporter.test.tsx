import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WebVitalMetricInput } from "@/lib/web-vitals";

const reporter = vi.hoisted(() => ({
  callback: null as ((metric: WebVitalMetricInput) => void) | null,
}));

vi.mock("next/web-vitals", () => ({
  useReportWebVitals: (callback: (metric: WebVitalMetricInput) => void) => {
    reporter.callback = callback;
  },
}));

import { WebVitalsReporter } from "@/components/analytics/WebVitalsReporter";

const LCP: WebVitalMetricInput = {
  id: "preview-lcp",
  name: "LCP",
  value: 1200,
  delta: 1200,
  rating: "good",
  navigationType: "navigate",
};

afterEach(() => {
  vi.unstubAllGlobals();
  reporter.callback = null;
});

describe("WebVitalsReporter route boundary", () => {
  it("does not send preview performance into GA", () => {
    const gtag = vi.fn();
    vi.stubGlobal("window", {
      gtag,
      location: { pathname: "/admin/north-star/developers" },
    });
    renderToStaticMarkup(<WebVitalsReporter />);

    reporter.callback?.(LCP);

    expect(gtag).not.toHaveBeenCalled();
  });

  it("continues to send public-route performance into GA", () => {
    const gtag = vi.fn();
    vi.stubGlobal("window", {
      gtag,
      location: { pathname: "/pricing" },
    });
    renderToStaticMarkup(<WebVitalsReporter />);

    reporter.callback?.(LCP);

    expect(gtag).toHaveBeenCalledWith("event", "LCP", expect.any(Object));
  });
});

