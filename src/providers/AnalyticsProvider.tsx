"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { hasAnalyticsConsent, onConsentChange } from "@/lib/consent";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";

function AnalyticsPageview() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (isNorthStarPreviewPath(pathname)) return;
    import("@/lib/analytics").then(({ getPostHogSync }) => {
      const ph = getPostHogSync();
      if (ph?.__loaded) {
        const url = pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : "");
        ph.capture("$pageview", { $current_url: url });
      }
    });
  }, [pathname, searchParams]);

  return null;
}

export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  // Defer PostHog init until browser is idle (saves 500ms+ on first load) AND
  // until the visitor has accepted analytics cookies. Without consent PostHog
  // never loads; accepting later fires init via the consent event.
  useEffect(() => {
    if (isNorthStarPreviewPath(pathname)) return;

    let idleId: number | undefined;
    const init = () => {
      if (!hasAnalyticsConsent()) return;
      import("@/lib/analytics").then(({ initAnalytics }) => initAnalytics());
    };
    const scheduleInit = () => {
      if (typeof requestIdleCallback !== "undefined") {
        idleId = requestIdleCallback(init, { timeout: 3000 });
      } else {
        idleId = window.setTimeout(init, 2000) as unknown as number;
      }
    };

    scheduleInit();
    // If consent is granted after load, initialise immediately.
    const off = onConsentChange((choice) => {
      if (choice === "accepted") init();
    });

    return () => {
      off();
      if (idleId === undefined) return;
      if (typeof cancelIdleCallback !== "undefined") cancelIdleCallback(idleId);
      else clearTimeout(idleId);
    };
  }, [pathname]);

  return (
    <>
      <Suspense fallback={null}>
        <AnalyticsPageview />
      </Suspense>
      {children}
    </>
  );
}

