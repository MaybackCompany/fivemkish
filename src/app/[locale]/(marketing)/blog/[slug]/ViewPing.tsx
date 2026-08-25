"use client";

import { useEffect } from "react";
import { useAnalyticsConsent } from "@/components/analytics/useAnalyticsConsent";

// Fire-and-forget view counter ping. No UI; the endpoint rate-limits per
// IP+slug and silently ignores slugs that are not published DB articles.

export function ViewPing({ slug }: { slug: string }) {
  const consent = useAnalyticsConsent();

  useEffect(() => {
    if (!consent) return;
    fetch("/api/blog/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slug }),
      keepalive: true,
    }).catch(() => {});
  }, [consent, slug]);

  return null;
}
