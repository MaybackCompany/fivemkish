import type { Metadata } from "next";
import { LOCALE_META } from "@/i18n/config";
import { ORG_ID, WEBSITE_ID } from "@/lib/brand";
import { buildWebPage } from "@/lib/jsonld";
import {
  breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages,
  localeUrl, normalizeLocale, pageAlternates, publicPageRobots,
} from "@/lib/seo-meta";
import { MistakesClient } from "./MistakesClient";

interface Props {
  params: Promise<{ locale: string }>;
}

const TITLE = "FiveM Server Diagnostic: Seven Patterns to Review";
const DESCRIPTION =
  "A short planning diagnostic for FiveM server owners: review seven operational patterns and receive a suggested next-step summary.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/mistakes"),
    robots: publicPageRobots(locale, "/mistakes"),
    openGraph: {
      title: TITLE,
      description: DESCRIPTION,
      url: localeUrl(locale, "/mistakes"),
      type: "website",
      locale: LOCALE_META[locale].intlLocale,
      images: defaultOgImages(TITLE),
    },
    twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [DEFAULT_OG_IMAGE] },
  };
}

export default async function MistakesPage({ params }: Props) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);

  const breadcrumb = breadcrumbJsonLd(locale, [
    { name: "Home", path: "" },
    { name: "Server Diagnostic", path: "/mistakes" },
  ]);

  const canonicalUrl = localeUrl("en", "/mistakes");
  const webPage = buildWebPage({
    id: `${canonicalUrl}#webpage`,
    url: canonicalUrl,
    name: TITLE,
    isPartOfId: WEBSITE_ID,
    aboutId: ORG_ID,
    inLanguage: "en",
    speakableSelectors: ["#mistakes-title", "#checklist-title", "#report-title"],
  });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webPage) }} />
      <main id="main-content">
        <MistakesClient />
      </main>
    </>
  );
}
