export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import "@/components/landing-v2/landing-v2.css";
// Landing/checkout token scope (electric blue on black + co-* backdrop classes)
// so the services catalog reads as the same product as the landing and /build.
import "../checkout/checkout-theme.css";
import { db } from "@/lib/db";
import { SiteSchema } from "@/components/seo/SiteSchema";
import { DEFAULT_OG_IMAGE, defaultOgImages, pageAlternates, SITE_URL } from "@/lib/seo-meta";
import { localizedAddonMinor, minorUnitsToMajorAmount } from "@/lib/pricing-matrix";
import { buildBreadcrumb, buildServiceWithCatalog } from "@/lib/jsonld";
import { isPublicStorefront } from "@/lib/service-catalog";
import { BUILD_PACKAGES } from "@/lib/build-packages";
import ServicesClient from "./ServicesClient";
import { fetchStoreProducts } from "./fetch-store-products";
import type { Service } from "./ServiceCard";
import { PublicServicesShell } from "./PublicServicesShell";
import { localePathPrefix } from "@/i18n/config";

// The 3 Done-for-you packages now live on this catalog too (2026-07-13 merge),
// so emit them as Product offers alongside the à-la-carte OfferCatalog. EUR is
// the crawler-canonical currency the SSR baseline bakes.
function buildPackagesJsonLd(locale: string) {
  return BUILD_PACKAGES.map((p) => ({
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${p.name}: done-for-you FiveM server build`,
    description: p.result,
    // GSC Merchant-listing check errors without an image (audit 2026-07-23);
    // packages have no per-SKU art, the brand card is the honest asset.
    image: DEFAULT_OG_IMAGE,
    offers: {
      "@type": "Offer",
      price: (p.minors.EUR / 100).toFixed(2),
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
      url: `${SITE_URL}${localePathPrefix(locale)}/services#packages`,
    },
  }));
}

// Public since 2026-07-10: the add-on catalog (1:1 sessions, Discord setup,
// installs) is buyable without membership, so the page is indexable.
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
    "One-time FiveM services priced per job: server builds and development from EUR 590, custom scripts, branding, websites and audits. Every order ships on a set deadline.";
  return {
    title,
    description,
    // Audit 2026-07-12: the page shipped with no canonical/hreflang at all
    // (static metadata) — a money page competing against its own locale twins.
    alternates: pageAlternates(locale, "/services"),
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
// caller. ONE query serves both the JSON-LD offers and the SSR-seeded catalog
// passed to ServicesClient, so the structured data and the crawlable HTML can
// never disagree (audit 2026-07-12: the page emitted Service+OfferCatalog
// markup while the HTML said "Loading services..." — a markup-vs-content
// mismatch on a money page).
async function fetchPublicServiceSkus() {
  const rows = await db.product
    .findMany({
      where: { isActive: true, membershipRequired: false, type: "service" },
      orderBy: [{ sortOrder: "asc" }, { price: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        price: true,
        outcomePromise: true,
        description: true,
        pathTag: true,
        deliveryChannel: true,
        ticketInstructions: true,
      },
    })
    .catch(() => []);
  // STOREFRONT (service-catalog.ts) is the storefront SSOT — a DB row not in
  // it (e.g. member-only coaching) must never reach the public SSR markup or
  // JSON-LD, even before the client fetch re-applies the same filter.
  return rows.filter((r) => isPublicStorefront(r.slug));
}

type PublicServiceSku = Awaited<ReturnType<typeof fetchPublicServiceSkus>>[number];

// The same public rows, shaped like /api/services' signed-out response so
// ServicesClient's first paint renders the real catalog server-side. The
// client's own fetch still replaces this with the caller-specific view
// (member catalog, tier pricing, purchase flags).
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
      "One-time FiveM services from the Quasar team: server setup, development, branding and Discord, websites and content, audits and plans. Buy, a ticket opens, the outcome ships on a deadline.",
    catalogName: "FiveM services",
    offers: skus.map((s) => ({
      name: s.title,
      description:
        s.outcomePromise || s.description.replace(/\s+/g, " ").trim().slice(0, 160),
      price: minorUnitsToMajorAmount(localizedAddonMinor(s.price, "EUR"), "EUR").toFixed(2),
      priceCurrency: "EUR",
      url: `${SITE_URL}/store/${s.slug}`,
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
  // Digital products (guides/courses/bundles) render on /services/digital
  // since the 2026-07-20 redesign — their ItemList JSON-LD moved there too.
  // They are still fetched here as a cart-catalog seed so persisted basket
  // lines from the digital page price on first paint.
  const [skus, products] = await Promise.all([fetchPublicServiceSkus(), fetchStoreProducts()]);
  const jsonLd = [...buildServicesJsonLd(skus), ...buildPackagesJsonLd(locale)];

  return (
    <PublicServicesShell>
      <div className="checkout-brand cov3">
        <SiteSchema locale={locale} />
        {jsonLd.map((schema, i) => (
          <script
            key={`services-jsonld-${i}`}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
          />
        ))}
        <ServicesClient initialServices={toInitialServices(skus)} initialProducts={products} />
      </div>
    </PublicServicesShell>
  );
}

