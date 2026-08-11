"use client";

import { useReportWebVitals } from "next/web-vitals";
import { webVitalGaEvent, type WebVitalMetricInput } from "@/lib/web-vitals";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const MAX_GTAG_ATTEMPTS = 5;

function report(metric: WebVitalMetricInput, attempt = 0): void {
  if (isNorthStarPreviewPath(window.location.pathname)) return;
  const event = webVitalGaEvent(metric);
  if (typeof window.gtag === "function") {
    window.gtag("event", event.name, event.params);
    return;
  }
  // afterInteractive scripts can settle just after the first paint metrics.
  // Retry briefly instead of silently losing the baseline sample.
  if (attempt < MAX_GTAG_ATTEMPTS) {
    window.setTimeout(() => report(metric, attempt + 1), 500);
  }
}

/** Sends LCP/INP/CLS and supporting Web Vitals to the existing direct GA4 tag. */
export function WebVitalsReporter() {
  useReportWebVitals(report);
  return null;
}

