"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { OPINLY_PIXEL_KEY, OPINLY_PIXEL_SRC } from "@/lib/opinly-pixel";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";
import { useAnalyticsConsent } from "@/components/analytics/useAnalyticsConsent";

// Opinly Analytics pixel. `data-key` is the PUBLISHABLE (write-only) key — it
// ships in the client bundle by design, same as the GA4 measurement id; the
// secret `sk-` key never leaves the server (src/lib/opinly-server.ts).
//
// The pixel patches the History API, so App Router client navigations already
// fire `page_view` — no per-route wiring needed.
//
// CSP: static.opinly.ai is whitelisted in script-src and connect-src
// (next.config.ts). Without those the browser blocks the script and the beacon.
export function OpinlyPixel() {
  const pathname = usePathname();
  const consent = useAnalyticsConsent();
  if (!consent) return null;
  if (isNorthStarPreviewPath(pathname)) return null;
  if (!OPINLY_PIXEL_KEY) return null;
  return (
    <Script
      id="opinly-pixel"
      strategy="afterInteractive"
      src={OPINLY_PIXEL_SRC}
      data-key={OPINLY_PIXEL_KEY}
    />
  );
}
