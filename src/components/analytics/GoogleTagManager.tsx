"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { isNorthStarPreviewPath } from "@/lib/north-star-preview/path";
import { useAnalyticsConsent } from "@/components/analytics/useAnalyticsConsent";

// Google Tag Manager container (GTM-NXQK88RT). Runs ALONGSIDE the direct GA4
// tag (see GoogleAnalytics.tsx) per the "Both" setup — so GA4 must NOT be added
// as a tag inside this GTM container, or every GA4 hit is counted twice.
//
// The container id is public (ships in the client bundle); named constant is the
// single source of truth, override with NEXT_PUBLIC_GTM_ID. CSP: googletagmanager.com
// is whitelisted in script-src + connect-src, and the noscript iframe rides the
// `frame-src https:` allowance (next.config.ts).
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? "GTM-NXQK88RT";

/** GTM container loader — rendered high in the tree (afterInteractive). */
export function GoogleTagManager() {
  const pathname = usePathname();
  const consent = useAnalyticsConsent();
  if (!consent) return null;
  if (isNorthStarPreviewPath(pathname)) return null;
  if (!GTM_ID) return null;
  return (
    <Script id="gtm-loader" strategy="afterInteractive">
      {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`}
    </Script>
  );
}

/** GTM <noscript> fallback — must sit immediately after the opening <body>. */
export function GoogleTagManagerNoScript() {
  const pathname = usePathname();
  const consent = useAnalyticsConsent();
  if (!consent) return null;
  if (isNorthStarPreviewPath(pathname)) return null;
  if (!GTM_ID) return null;
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
