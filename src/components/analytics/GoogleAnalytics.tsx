"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";
import { useAnalyticsConsent } from "@/components/analytics/useAnalyticsConsent";

// GA4 (gtag.js). The measurement ID is a PUBLIC value (it ships in the client
// bundle by design), so a named constant here is the single source of truth;
// override per-environment with NEXT_PUBLIC_GA_ID if ever needed. Renders
// nothing when the id is empty, so analytics can be disabled without code edits.
//
// CSP: googletagmanager.com is whitelisted in script-src and google-analytics.com
// in connect-src/img-src (next.config.ts) — without those the browser blocks it.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "G-RY3DSW383V";

export function GoogleAnalytics() {
  const pathname = usePathname();
  const consent = useAnalyticsConsent();
  if (!consent) return null;
  if (isNorthStarPreviewPath(pathname)) return null;
  if (!GA_ID) return null;
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
window.gtag = window.gtag || function(){window.dataLayer.push(arguments);};
window.gtag('consent', 'update', {analytics_storage: 'granted'});
window.gtag('js', new Date());
window.gtag('config', '${GA_ID}');`}
      </Script>
    </>
  );
}
