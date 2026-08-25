export const dynamic = "force-dynamic";

// Digital products catalog page (2026-07-20 storefront redesign): the former
// /store product arm (guides, courses, audits, bundles — type != "service"),
// moved off the main /services page per the owner spec. Server-rendered so
// crawlers + first paint see the full catalog; the ItemList JSON-LD moved
// here from /services with it.

import type { Metadata } from "next";
import "@/components/landing-v2/landing-v2.css";
import "@/components/landing-v3/landing-v3.css";
import "../../checkout/checkout-theme.css";
import { SiteSchema } from "@/components/seo/SiteSchema";
import { defaultOgImages, pageAlternates, publicPageRobots, SITE_URL } from "@/lib/seo-meta";
import { localizedAddonMinor, minorUnitsToMajorAmount } from "@/lib/pricing-matrix";
import { buildBreadcrumb, serializeJsonLd } from "@/lib/jsonld";
import DigitalClient from "./DigitalClient";
import { fetchStoreProducts } from "../fetch-store-products";
import type { ShelfProduct } from "../ProductShelfCard";
import { PublicServicesShell } from "../PublicServicesShell";
import { localePathPrefix } from "@/i18n/config";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const title = "FiveM guides, courses and digital products | FiveM Coach";
  const description =
    "Build it yourself with FiveMCoach guides, courses, templates, and practical server resources. Product access begins after checkout is confirmed.";
  return {
    title,
    description,
    alternates: pageAlternates(locale, "/services/digital"),
    robots: publicPageRobots(locale, "/services/digital"),
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${localePathPrefix(locale)}/services/digital`,
      type: "website",
      siteName: "FiveM Coach",
      images: defaultOgImages(title),
    },
  };
}

// ItemList of the digital catalog, each item pointing at its canonical
// /store/[slug] detail page (locked route). EUR = crawler-canonical.
function buildProductsJsonLd(products: ShelfProduct[]) {
  if (products.length === 0) return [];
  return [
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "FiveM guides, courses and audits",
      itemListElement: products.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Product",
          name: p.title,
          description:
            p.outcomePromise || p.description.replace(/\s+/g, " ").trim().slice(0, 160),
          url: `${SITE_URL}/store/${p.slug}`,
          offers: {
            "@type": "Offer",
            price: minorUnitsToMajorAmount(localizedAddonMinor(p.price, "EUR"), "EUR").toFixed(2),
            priceCurrency: "EUR",
            availability: "https://schema.org/InStock",
          },
        },
      })),
    },
  ];
}

export default async function DigitalProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const products = await fetchStoreProducts();
  const jsonLd = [
    ...buildProductsJsonLd(products),
    buildBreadcrumb([
      { name: "Home", item: `${SITE_URL}/` },
      { name: "Services", item: `${SITE_URL}/services` },
      { name: "Digital products", item: `${SITE_URL}/services/digital` },
    ]),
  ];

  return (
    <PublicServicesShell>
      <div className="checkout-brand cov3">
        <SiteSchema locale={locale} />
        {jsonLd.map((schema, i) => (
          <script
            key={`digital-jsonld-${i}`}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
          />
        ))}
        <DigitalClient initialProducts={products} />
      </div>
    </PublicServicesShell>
  );
}
