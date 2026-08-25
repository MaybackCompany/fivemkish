import type { Metadata } from "next";
import { PricingV3 } from "@/components/landing-v3/PricingV3";
import { serializeJsonLd } from "@/lib/jsonld";
import { hubPageMetadata, hubPageSchemas } from "@/lib/offer-page-seo";
import { PUBLIC_HUB_PAGES } from "@/lib/public-hubs";

const config = PUBLIC_HUB_PAGES.plans;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return hubPageMetadata((await params).locale, config);
}

export default function PlansPage() {
  return <><main id="main-content"><PricingV3 pageHeading /></main>{hubPageSchemas(config).map((schema, index) => <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />)}</>;
}
