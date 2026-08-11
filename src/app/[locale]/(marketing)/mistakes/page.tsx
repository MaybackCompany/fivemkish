import type { Metadata } from "next";
import { LOCALE_META } from "@/i18n/config";
import {
  breadcrumbJsonLd, DEFAULT_OG_IMAGE, defaultOgImages, faqJsonLd,
  localeUrl, normalizeLocale, pageAlternates,
} from "@/lib/seo-meta";
import { MISTAKES } from "./mistakes-data";
import { MistakesClient } from "./MistakesClient";

interface Props {
  params: Promise<{ locale: string }>;
}

const TITLE = "FiveM Server Mistakes: The 7 Killing Your Player Count";
const DESCRIPTION =
  "A free 2-minute diagnostic for FiveM server owners: find which of the 7 deadly mistakes are killing your server, and get the exact fix for each one.";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  return {
    title: `${TITLE} | FiveM Coach`,
    description: DESCRIPTION,
    alternates: pageAlternates(locale, "/mistakes"),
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
    { name: "7 Deadly Server Mistakes", path: "/mistakes" },
  ]);

  // FAQPage JSON-LD from the 7 self-check questions (factual, no guarantees).
  const faq = faqJsonLd(
    MISTAKES.map((m) => ({ q: m.selfCheck, a: m.fix })),
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq) }} />
      <main id="main-content">
        <MistakesClient />
      </main>
    </>
  );
}

