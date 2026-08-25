import type { Metadata } from "next";
import { AudienceOfferPage } from "@/components/offers/AudienceOfferPage";
import { serializeJsonLd } from "@/lib/jsonld";
import { audiencePageMetadata, audiencePageSchemas } from "@/lib/offer-page-seo";
import { AUDIENCE_OFFER_PAGES } from "@/lib/offer-pages";
import { normalizeLocale } from "@/lib/seo-meta";

const config = AUDIENCE_OFFER_PAGES["existing-servers"];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return audiencePageMetadata((await params).locale, config);
}

export default async function ExistingServersPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = normalizeLocale((await params).locale);
  return <>{audiencePageSchemas(config).map((schema, index) => <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />)}<AudienceOfferPage config={config} locale={locale} /></>;
}
