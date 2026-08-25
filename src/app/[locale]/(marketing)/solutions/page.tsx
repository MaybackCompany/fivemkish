import type { Metadata } from "next";
import { PublicHubPage } from "@/components/offers/PublicHubPage";
import { serializeJsonLd } from "@/lib/jsonld";
import { hubPageMetadata, hubPageSchemas } from "@/lib/offer-page-seo";
import { PUBLIC_HUB_PAGES } from "@/lib/public-hubs";
import { normalizeLocale } from "@/lib/seo-meta";

const config = PUBLIC_HUB_PAGES.solutions;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return hubPageMetadata((await params).locale, config);
}

export default async function SolutionsPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = normalizeLocale((await params).locale);
  return <><PublicHubPage config={config} locale={locale} />{hubPageSchemas(config).map((schema, index) => <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />)}</>;
}
