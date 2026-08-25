import type { PublicPlanPage } from "@/lib/offer-pages";
import { ORG_ID } from "@/lib/brand";
import { buildBreadcrumb } from "@/lib/jsonld";
import { localeUrl } from "@/lib/seo-meta";

function amount(minor: number): string {
  return (minor / 100).toFixed(2);
}

export function buildPlanStructuredData(plan: PublicPlanPage, locale: string) {
  const url = localeUrl(locale, plan.path);
  const entity = plan.price
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        "@id": `${url}#plan`,
        name: plan.cardTitle,
        description: plan.cardDescription,
        url,
        brand: { "@id": ORG_ID },
        audience: {
          "@type": "Audience",
          audienceType: "FiveM server owners, developers, Tebex sellers, and existing-server teams",
        },
        offers: [
          {
            "@type": "Offer",
            url: `${url}?billing=monthly`,
            priceCurrency: "EUR",
            price: amount(plan.price.monthlyMinor!),
            category: "monthly subscription",
            availability: "https://schema.org/InStock",
          },
          {
            "@type": "Offer",
            url: `${url}?billing=yearly`,
            priceCurrency: "EUR",
            price: amount(plan.price.annualMinor!),
            category: "annual subscription",
            availability: "https://schema.org/InStock",
          },
        ],
      }
    : {
        "@context": "https://schema.org",
        "@type": "Service",
        "@id": `${url}#service`,
        name: plan.cardTitle,
        description: plan.cardDescription,
        url,
        provider: { "@id": ORG_ID },
        serviceType: "Qualified, scoped FiveM implementation",
        areaServed: "Worldwide",
        audience: {
          "@type": "Audience",
          audienceType: "FiveM project owners and teams with a defined implementation need",
        },
      };

  const breadcrumb = buildBreadcrumb([
    { name: "Home", item: localeUrl(locale, "/") },
    { name: "Plans", item: localeUrl(locale, "/plans") },
    { name: plan.publicName, item: url },
  ]);

  return [entity, breadcrumb];
}
