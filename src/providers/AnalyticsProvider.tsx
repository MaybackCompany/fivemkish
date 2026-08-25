"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";
import { isAudiencePath } from "@/lib/audience-path";
import { useAnalyticsConsent } from "@/components/analytics/useAnalyticsConsent";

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
  const consent = useAnalyticsConsent();
  const previouslyAccepted = useRef(false);

  useEffect(() => {
    if (consent) {
      previouslyAccepted.current = true;
      return;
    }
    if (!previouslyAccepted.current) return;
    previouslyAccepted.current = false;
    import("@/lib/analytics").then(({ revokeAnalytics }) => revokeAnalytics());
  }, [consent]);

  // Defer PostHog init until browser is idle (saves 500ms+ on first load) AND
  // until the visitor has accepted analytics cookies. Without consent PostHog
  // never loads; accepting later fires init via the consent event.
  useEffect(() => {
    if (!consent) return;
    if (isNorthStarPreviewPath(pathname)) return;

    let idleId: number | undefined;
    const init = () => {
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

    return () => {
      if (idleId === undefined) return;
      if (typeof cancelIdleCallback !== "undefined") cancelIdleCallback(idleId);
      else clearTimeout(idleId);
    };
  }, [consent, pathname]);

  useEffect(() => {
    if (!consent) return;
    if (isNorthStarPreviewPath(pathname)) return;

    const handleMarketingClick = (event: MouseEvent) => {
      const target = event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-marketing-event]")
        : null;
      if (!target) return;

      const eventName = target.dataset.marketingEvent;
      const audience = target.dataset.eventAudience;
      const audiencePath = audience && isAudiencePath(audience) ? audience : undefined;
      const common = {
        source: target.dataset.eventSource,
        audience_path: audiencePath,
        hub: target.dataset.eventHub,
        current_path: window.location.pathname,
      };

      import("@/lib/analytics").then(({ trackMarketingEvent }) => {
        if (eventName === "content_cta_click") {
          trackMarketingEvent("content_cta_click", {
            ...common,
            destination: target.dataset.eventDestination ?? target.getAttribute("href") ?? "unknown",
            placement: target.dataset.eventPlacement ?? "unknown",
          });
        }
        if (eventName === "select_plan") {
          const offer = target.dataset.eventOffer;
          const billing = target.dataset.eventBilling;
          if (offer !== "Membership" && offer !== "VIP" && offer !== "Enterprise") return;
          trackMarketingEvent("select_plan", {
            ...common,
            offer,
            billing: billing === "monthly" || billing === "yearly" || billing === "custom"
              ? billing
              : undefined,
            cta_placement: target.dataset.eventPlacement ?? "unknown",
          });
        }
      });
    };

    document.addEventListener("click", handleMarketingClick);
    return () => document.removeEventListener("click", handleMarketingClick);
  }, [consent, pathname]);

  return (
    <>
      {consent ? (
        <Suspense fallback={null}>
          <AnalyticsPageview />
        </Suspense>
      ) : null}
      {children}
    </>
  );
}
