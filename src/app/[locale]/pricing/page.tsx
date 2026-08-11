// B21: /pricing was a redirect to /#pricing that leaked to the wrong locale and
// left no indexable standalone page. Render a real pricing page instead — its
// own URL can rank, and there is no redirect to mis-localize.
import "@/components/landing-v2/landing-v2.css";
import PricingPaths from "@/components/landing-v2/PricingPaths";
import { LandingNav } from "@/components/about/LandingNav";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteSchema } from "@/components/seo/SiteSchema";
import { DEFAULT_OG_IMAGE, defaultOgImages, SITE_URL, localizedPageMetadata, localizedWebPageJsonLd, normalizeLocale } from "@/lib/seo-meta";
import {
  SCHEMA_CURRENCY,
  TIER_PLANS,
  schemaPrice,
  tierVisibleAmounts,
} from "@/lib/plan-schema";
import { buildBreadcrumb, buildProduct } from "@/lib/jsonld";
import { pageMeta } from "@/lib/page-meta-i18n";
import { setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { localePathPrefix } from "@/i18n/config";

// Render mode: every path registered in LOCALIZED_PATHS must be dynamic.
//
// The diagnosis in the previous comment here was right (force-static
// prerendered this page with the default locale's messages, so /es|/fr/pricing
// rendered English) but its fix was wrong on both counts: `revalidate` did NOT
// produce ISR — the route was already dynamic, so it was a no-op — and
// setRequestLocale does NOT rescue a prerendered render, because the ROOT
// layout's getLocale() has already resolved by then. Confirmed live: /es/about
// is force-static and serves <html lang="en"> with English body text despite
// 132 translated aboutPage keys.
//
// force-dynamic states the requirement instead of relying on the route
// happening to stay dynamic. No caching is lost: /pricing is not in
// CACHEABLE_CONTENT_PREFIXES, so anonymous humans already receive Set-Cookie
// and Cloudflare BYPASSes it; crawler responses are cookie-stripped by
// attachSessionCookies and stay edge-cacheable.
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const meta = pageMeta("/pricing", locale);
  return {
    title: meta.title,
    description: meta.description,
    ...localizedPageMetadata(locale, "/pricing"),
    openGraph: {
      title: meta.title,
      description: meta.ogDescription,
      url: `${SITE_URL}${localePathPrefix(locale)}/pricing`,
      type: "website",
      images: defaultOgImages(meta.title),
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title,
      description: meta.ogDescription,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

// Per-tier Product/Offer JSON-LD (SEO/GEO audit 2026-07-12: /pricing shipped
// FAQ-only — the page AI engines should quote for "what does FiveM Coach cost"
// carried no machine-readable prices). Tier list, descriptions and amounts come
// from src/lib/plan-schema.ts (shared with the homepage courseList); distinct
// per-tier @ids so these merge with (never conflict with) the homepage
// #product aggregate node.

function buildPricingJsonLd() {
  const products = TIER_PLANS.flatMap((plan) => {
    const amounts = tierVisibleAmounts(plan.tier);
    if (amounts.length === 0) return [];
    return [
      buildProduct({
        id: `${SITE_URL}/pricing#${plan.slug}`,
        name: `FiveM Coach, ${plan.name}`,
        brandName: "FiveM Coach",
        description: plan.description,
        offers: {
          lowPrice: schemaPrice(Math.min(...amounts)),
          highPrice: schemaPrice(Math.max(...amounts)),
          priceCurrency: SCHEMA_CURRENCY,
          offerCount: amounts.length,
        },
      }),
    ];
  });

  const breadcrumb = buildBreadcrumb([
    { name: "Home", item: `${SITE_URL}/` },
    { name: "Pricing", item: `${SITE_URL}/pricing` },
  ]);

  // No FAQPage here since 2026-07-25. The visible pricing FAQ (PricingFaq, the
  // only render of PRICING_FAQ_ITEMS) was deleted at owner request, and Google's
  // structured-data policy requires FAQPage markup to match content visible on
  // the page — emitting 14 questions this page no longer shows would be a
  // violation on the money page. Product + Breadcrumb still ship.
  return [...products, breadcrumb];
}

export default async function PricingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  // normalizeLocale, not the raw param: the route param is an arbitrary string
  // (anything can be typed into the URL) and setRequestLocale now takes the
  // narrowed Locale union. Passing an unvalidated segment was previously
  // silent; the AppConfig["Locale"] augmentation turns it into a type error.
  const locale = normalizeLocale((await params).locale);
  setRequestLocale(locale);
  const meta = pageMeta("/pricing", locale);
  const jsonLd = [
    localizedWebPageJsonLd(locale, "/pricing", meta.title, ["h1"]),
    ...buildPricingJsonLd(),
  ];

  return (
    <div className="lv2-root">
      <div className="lv2-content">
        {/* /pricing sits outside the (marketing) layout, so it must render the
            site-level WebSite/Organization entity itself (audit 2026-07-12). */}
        <SiteSchema locale={locale} />
        {jsonLd.map((schema, i) => (
          <script
            key={`pricing-jsonld-${i}`}
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
          />
        ))}
        <LandingNav />
        <main id="main-content">
          <PricingPaths asPageHeading />
        </main>
        <SiteFooter />
      </div>
    </div>
  );
}

