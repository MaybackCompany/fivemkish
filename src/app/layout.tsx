import type { Metadata } from "next";
import { Caveat, Instrument_Sans } from "next/font/google";
import Script from "next/script";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { getLocale } from "next-intl/server";
import { THEME_SCRIPT } from "@/lib/theme-script";
import { BRAND_NAME } from "@/lib/brand";
import { DEFAULT_OG_IMAGE } from "@/lib/seo-meta";
import { cn } from "@/lib/utils";
import { isRtl, type Locale } from "@/i18n/config";
import { LenisProvider } from "@/components/LenisProvider";
import { WebMcpProvider } from "@/components/WebMcpProvider";
import { ChunkReloadGuard } from "@/components/ChunkReloadGuard";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { GoogleTagManager, GoogleTagManagerNoScript } from "@/components/analytics/GoogleTagManager";
import { WebVitalsReporter } from "@/components/analytics/WebVitalsReporter";
import { OpinlyPixel } from "@/components/analytics/OpinlyPixel";
import "./globals.css";
import "@/styles/brand-foundation.css";
import "@/styles/fqs-theme.css";
import "@/styles/app-surface.css";
import "@/styles/dc-surface.css";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

/* Typeface, 2026-07-26 (owner): Geist from the `geist` npm package, Vercel's
   own distribution, instead of the Google-hosted cut. Next self-hosts and
   subsets it, so there is no third-party font request, and it ships as a
   VARIABLE face (100-900) rather than four fixed cuts. In practice the site
   uses 400/500/600, with 700 reserved for uppercase labels and prices.

   The package exposes --font-geist-sans / --font-geist-mono; tokens.css maps
   those onto --font-sans / --font-mono. Instrument Sans supplies the shared
   display face through --font-display-src.

   Next generates the Arial fallback with ascent-override, descent-override and
   size-adjust, so the fallback occupies the same box while Geist loads and
   there is no layout shift.

   Instrument Sans and Geist are the only public/product font families. */

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-hand-src",
  weight: ["500", "600", "700"],
  display: "swap",
  // Decorative handwriting only (hero eyebrow via --font-hand). At ~75KB it was
  // the largest render-blocking font preload on the homepage, yet the LCP is the
  // <h1> (Geist), not this. preload:false keeps it self-hosted + swap-loaded
  // where it is actually used, off the hero's critical path.
  preload: false,
});

// Canonical display face used by the rendered landing and all shared shells.
const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-fqs-body",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: BRAND_NAME,
  appleWebApp: {
    title: BRAND_NAME,
    capable: true,
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [{ url: "/favicon.ico" }],
    apple: [{ url: "/logos/apple-touch-icon.png", sizes: "180x180" }],
  },
  manifest: "/manifest.webmanifest",
  robots: { index: true, follow: true },
  // RSS autodiscovery for the sitewide blog feed (src/app/rss.xml/route.ts).
  // Pages that set their own `alternates` (canonical/hreflang) replace this
  // object, but the default surfaces the feed to readers and crawlers.
  alternates: {
    types: { "application/rss+xml": "/rss.xml" },
  },
  // Search Console / Bing ownership verification via meta tag (alternative to
  // DNS). Set the codes in .env.production and redeploy; absent → no tag emitted.
  verification: {
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
      ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
      : {}),
    ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { other: { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } }
      : {}),
  },
  // Site-wide default share image: the owned "Building the Future" city-build
  // render. Pages that set their own openGraph.images (per-page SEO cards) override
  // this; everything else inherits it. Resolved absolute via metadataBase.
  openGraph: {
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: BRAND_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    images: [DEFAULT_OG_IMAGE],
  },
};

/**
 * Root layout owns the required <html>/<body> skeleton. Locale-aware providers
 * live in `[locale]/layout.tsx`, but Next 16 requires these tags at the app
 * root so error and not-found routes can render correctly.
 *
 * `lang`/`dir` are resolved server-side from the active locale (set by the
 * middleware via the next-intl request locale) so the SSR HTML is correct for
 * crawlers and the first paint — RTL locales (Arabic) ship `dir="rtl"` without
 * a hydration flash. `LocaleSync` keeps them in step on client navigations.
 */
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = (await getLocale()) as Locale;
  const dir = isRtl(locale) ? "rtl" : "ltr";

  return (
    <html
      lang={locale}
      dir={dir}
      data-scroll-behavior="smooth"
      className={cn("font-sans", GeistSans.variable, GeistMono.variable, caveat.variable, instrumentSans.variable)}
      suppressHydrationWarning
    >
      <head>
        <Script
          id="fivemcoach-theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
        />
        <GoogleTagManager />
      </head>
      <body className="antialiased">
        <GoogleTagManagerNoScript />
        <ChunkReloadGuard />
        <LenisProvider />
        <WebMcpProvider />
        {children}
        <GoogleAnalytics />
        <WebVitalsReporter />
        <OpinlyPixel />
      </body>
    </html>
  );
}
