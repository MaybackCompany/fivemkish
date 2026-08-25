export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import "@/components/landing-v2/landing-v2.css";
import "@/components/landing-v3/landing-v3.css";
// Landing/checkout token scope (electric blue on black + co-* backdrop classes)
// so the services catalog reads as the same product as the landing and /build.
import { SiteSchema } from "@/components/seo/SiteSchema";
import { defaultOgImages, pageAlternates, publicPageRobots, SITE_URL } from "@/lib/seo-meta";
import { localizedAddonMinor, minorUnitsToMajorAmount } from "@/lib/pricing-matrix";
import { buildBreadcrumb, buildServiceWithCatalog, serializeJsonLd } from "@/lib/jsonld";
import { buildPackagesJsonLd } from "@/lib/build-packages";
import ServicesClient from "./ServicesClient";
import type { Service } from "./ServiceCard";
import { PublicServicesShell } from "./PublicServicesShell";
import { localePathPrefix } from "@/i18n/config";
import { fetchPublicServiceSkus, type PublicServiceSku } from "./public-service-catalog";

// The public qualification catalog is indexable; payment is offered only after
// scope and eligibility have been reviewed.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  // 2026-07-23 retitle: leads with the query term. The 2026-07-20 merge kept
  // "guides and courses" for old /store queries, but ranked-keyword data shows
  // zero rankings for those terms — the storefront intent wins the title; the
  // body copy still carries guides/courses language for the 301 landing.
  const title = "FiveM Services: Server Builds, Scripts and Audits | FiveM Coach";
  const description =
    "FiveM services with visible starting prices and written scope: server builds, custom scripts, branding, websites, audits and coaching.";
  return {
    title,
    description,
    // Audit 2026-07-12: the page shipped with no canonical/hreflang at all
    // (static metadata) — a money page competing against its own locale twins.
    alternates: pageAlternates(locale, "/services"),
    robots: publicPageRobots(locale, "/services"),
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${localePathPrefix(locale)}/services`,
      type: "website",
      siteName: "FiveM Coach",
      images: defaultOgImages(title),
    },
  };
}

// The PUBLIC service arm — the same rows /api/services returns to a logged-out
// caller. ONE query serves both the JSON-LD offers and the SSR catalog
// passed to ServicesClient, so structured data and crawlable HTML cannot drift.
function toInitialServices(skus: PublicServiceSku[]): Service[] {
  return skus.map((s) => ({
    id: s.id,
    slug: s.slug,
    title: s.title,
    description: s.description,
    price: s.price,
    pathTag: s.pathTag,
    outcomePromise: s.outcomePromise,
    // Same boundary trust as /api/services: the DB column is the union's
    // source of truth ("instant" | "ticket" | "discord" | "email").
    deliveryChannel: s.deliveryChannel as Service["deliveryChannel"],
    ticketInstructions: s.ticketInstructions,
    membershipRequired: false,
    purchased: false,
  }));
}

// Service + OfferCatalog JSON-LD (audit 2026-07-12: /services shipped ZERO
// structured data — the route sits outside the (marketing) layout, so it never
// even got SiteSchema). The catalog lists the PUBLIC arm only, priced in the
// crawler-canonical EUR through localizedAddonMinor, the exact seam checkout
// charges through.
function buildServicesJsonLd(skus: PublicServiceSku[]) {
  const service = buildServiceWithCatalog({
    id: `${SITE_URL}/services#catalog`,
    serviceType: "FiveM server services and add-ons",
    providerId: `${SITE_URL}/#organization`,
    areaServed: "Worldwide",
    description:
      "FiveM server setup, development, branding, websites, audits and coaching with visible starting prices and qualification before payment.",
    catalogName: "FiveM services",
    offers: skus.map((s) => ({
      name: s.title,
      description:
        s.outcomePromise || s.description.replace(/\s+/g, " ").trim().slice(0, 160),
      price: minorUnitsToMajorAmount(localizedAddonMinor(s.price, "EUR"), "EUR").toFixed(2),
      priceCurrency: "EUR",
      url: `${SITE_URL}/apply?service=${encodeURIComponent(s.slug)}&source=services`,
    })),
  });

  const breadcrumb = buildBreadcrumb([
    { name: "Home", item: `${SITE_URL}/` },
    { name: "Services", item: `${SITE_URL}/services` },
  ]);

  // Skip the empty catalog (e.g. DB error fallback) rather than emitting a
  // Service with zero offers — a hollow node reads as spam to validators.
  return skus.length > 0 ? [service, breadcrumb] : [breadcrumb];
}

export default async function ServicesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const { skus } = await fetchPublicServiceSkus();
  const jsonLd = [...buildServicesJsonLd(skus), ...buildPackagesJsonLd(locale)];

  return (
    <PublicServicesShell>
      <div className="cov3">
        <SiteSchema locale={locale} />
        {jsonLd.map((schema, i) => (
          <script
            key={`services-jsonld-${i}`}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
          />
        ))}
        <ServicesClient
          initialServices={toInitialServices(skus)}
        />
      </div>
    </PublicServicesShell>
  );
}
