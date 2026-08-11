import type { Metadata } from "next";
import { LOCALE_META, type Locale } from "@/i18n/config";
import { liveLocalesForPath } from "@/lib/public-routes";
import {
  DEFAULT_OG_IMAGE,
  localizedPageMetadata,
  normalizeLocale,
  SITE_URL,
} from "@/lib/seo-meta";
import { LandingPage } from "./LandingPage";
import { pageMeta } from "@/lib/page-meta-i18n";

// Render mode: every path registered in LOCALIZED_PATHS must be dynamic.
// Under `force-static` the root layout's getLocale() resolves BEFORE
// [locale]/layout's setRequestLocale, so the page prerenders with
// <html lang="en"> AND every getTranslations() call falls back to English —
// verified live on /es/about, which serves English despite 132 translated
// aboutPage keys. `revalidate = 3600` used to sit here and was a no-op (the
// route was already dynamic); force-dynamic makes the requirement explicit so
// a future perf pass cannot silently make this page English again.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const meta = pageMeta("/", locale);

  // Canonical + hreflang always point at the production origin (never a
  // dev/staging host) so previews can't be indexed under the wrong URL.
  // metadataBase stays dev-aware; the alternates below come from the shared
  // seam, which uses SITE_URL (honours NEXT_PUBLIC_SITE_URL).
  const metadataBaseUrl =
    process.env.NODE_ENV === "development" ? "http://localhost:3004" : SITE_URL;

  // Canonical + hreflang + robots now come from ONE helper keyed on
  // LOCALIZED_PATHS, replacing the hand-rolled copy of that policy that used
  // to live here (homeLiveLocales / canonicalUrl / languageAlternates / an
  // inline robots ternary, plus a hardcoded origin that ignored
  // NEXT_PUBLIC_SITE_URL). Same output, one implementation.
  const shared = localizedPageMetadata(locale, "/");
  const canonicalUrl = shared.alternates?.canonical ?? `${SITE_URL}/`;

  // OG alternates advertise only LIVE translated locales — same source of
  // truth as hreflang and the sitemap. Listing all routing locales pointed
  // crawlers at noindexed stubs.
  const homeLiveLocales = ["en", ...liveLocalesForPath("/")];

  return {
    metadataBase: new URL(metadataBaseUrl),
    title: meta.title,
    description: meta.description,
    ...shared,
    openGraph: {
      title: meta.title,
      description: meta.ogDescription,
      url: String(canonicalUrl),
      type: "website",
      siteName: "FiveM Coach",
      locale: LOCALE_META[locale].intlLocale.replace("-", "_"),
      alternateLocale: homeLiveLocales
        .filter((l) => l !== locale)
        .map((l) => LOCALE_META[l as Locale].intlLocale.replace("-", "_")),
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: 1200,
          height: 630,
          alt: "Server X-Ray for FiveM servers, read by hand. FiveM Coach.",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title,
      description: meta.ogDescription,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default function HomePage() {
  return <LandingPage />;
}

