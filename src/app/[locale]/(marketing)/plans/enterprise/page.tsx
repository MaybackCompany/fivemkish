import type { Metadata } from "next";
import { PlanOfferPage } from "@/components/offers/PlanOfferPage";
import { serializeJsonLd } from "@/lib/jsonld";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import { planPageMetadata, planPageSchemas } from "@/lib/offer-page-seo";
import { normalizeLocale } from "@/lib/seo-meta";
import { resolveCheckoutAudience } from "@/lib/checkout-destinations";

const plan = PUBLIC_PLAN_PAGES.enterprise;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return planPageMetadata((await params).locale, plan);
}

export default async function EnterprisePlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ path?: string; source?: string }>;
}) {
  const locale = normalizeLocale((await params).locale);
  const query = await searchParams;
  return (
    <>
      {planPageSchemas(plan).map((schema, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
      ))}
      <PlanOfferPage
        plan={plan}
        locale={locale}
        audiencePath={resolveCheckoutAudience(query.path)}
        source={query.source}
      />
    </>
  );
}
