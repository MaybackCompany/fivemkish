"use client";

import { useCallback, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { webVitalGaEvent, type WebVitalMetricInput } from "@/lib/web-vitals";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";
import { hasAnalyticsConsent } from "@/lib/consent";
import { useAnalyticsConsent } from "@/components/analytics/useAnalyticsConsent";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

const MAX_GTAG_ATTEMPTS = 5;

function ConsentedWebVitalsReporter() {
  const timers = useRef<Set<number>>(new Set());
  const report = useCallback((metric: WebVitalMetricInput, attempt = 0) => {
    if (!hasAnalyticsConsent()) return;
    if (isNorthStarPreviewPath(window.location.pathname)) return;
    const event = webVitalGaEvent(metric);
    if (typeof window.gtag === "function") {
      window.gtag("event", event.name, event.params);
      return;
    }
    if (attempt < MAX_GTAG_ATTEMPTS) {
      const timer = window.setTimeout(() => {
        timers.current.delete(timer);
        report(metric, attempt + 1);
      }, 500);
      timers.current.add(timer);
    }
  }, []);

  useEffect(() => () => {
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current.clear();
  }, []);

  useReportWebVitals(report);
  return null;
}

/** Sends LCP/INP/CLS and supporting Web Vitals to the existing direct GA4 tag. */
export function WebVitalsReporter() {
  const pathname = usePathname();
  const consent = useAnalyticsConsent();
  if (!consent || isNorthStarPreviewPath(pathname)) return null;
  return <ConsentedWebVitalsReporter />;
}
