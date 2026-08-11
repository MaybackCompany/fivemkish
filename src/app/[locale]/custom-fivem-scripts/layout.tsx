import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, defaultOgImages, localeUrl, localizedPageMetadata, normalizeLocale } from "@/lib/seo-meta";
import { CUSTOM_SCRIPTS_COPY } from "./copy";

// SEO audit 2026-07-12 (SXO finding #2): "custom fivem scripts" is a buyer
// query with one weak dedicated competitor, and the Script Build S/M/L SKUs
// had no query-matched URL — they were buried inside /services. This is their
// commercial landing. Complements (never duplicates) the buy-vs-build
// comparison at /quasar-store-vs-custom-fivem-scripts, which handles the
// "should I buy custom at all" intent and cross-links here.
//
// Multilingual: meta comes from the locale's copy entry; localizedPageMetadata
// consults LOCALIZED_PATHS so live locales self-canonicalize and index while
// unregistered locales keep the en-consolidation + noindex. It returns
// alternates and robots together so the two can never be wired separately.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = normalizeLocale((await params).locale);
  const copy = CUSTOM_SCRIPTS_COPY[locale] ?? CUSTOM_SCRIPTS_COPY.en;
  return {
    title: copy.meta.title,
    description: copy.meta.description,
    ...localizedPageMetadata(locale, "/custom-fivem-scripts"),
    openGraph: {
      title: copy.meta.title,
      description: copy.meta.description,
      type: "website",
      url: localeUrl(locale, "/custom-fivem-scripts"),
      images: defaultOgImages(copy.meta.title),
    },
    twitter: { card: "summary_large_image", images: [DEFAULT_OG_IMAGE] },
  };
}

export default function CustomFivemScriptsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

