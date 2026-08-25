import type { Metadata } from "next";
import { AudienceOfferPage } from "@/components/offers/AudienceOfferPage";
import { AUDIENCE_OFFER_PAGES } from "@/lib/offer-pages";
import { audiencePageMetadata, audiencePageSchemas } from "@/lib/offer-page-seo";
import { normalizeLocale } from "@/lib/seo-meta";
import { serializeJsonLd } from "@/lib/jsonld";

const config = AUDIENCE_OFFER_PAGES["server-owners"];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return audiencePageMetadata((await params).locale, config);
}
export default async function ServerOwnersPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = normalizeLocale((await params).locale);
  return (
    <>
      {audiencePageSchemas(config).map((schema, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
      ))}
      <AudienceOfferPage config={config} locale={locale} />
    </>
  );
}
