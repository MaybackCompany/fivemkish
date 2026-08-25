// Imported at the server-page level (not inside the client LandingV2 component)
// so the stylesheet <link> is always present and not tied to a dynamic() chunk -
// fixes "No link element found for chunk ...landing-v2.css".
import "@/components/landing-v2/landing-v2.css";
import "@/components/landing-v3/landing-v3.css";
import "@/styles/marketing-tokens.css";
import { SiteBannerBar } from "@/components/SiteBannerBar";
import { getLocale } from "next-intl/server";
import { ORGANIZATION_SCHEMA, WEBSITE_SCHEMA, inLanguageFor } from "@/components/seo/SiteSchema";
import {
  buildPerson,
  buildService,
  buildWebApplication,
  buildWebPageHome,
  serializeJsonLd,
} from "@/lib/jsonld";
import {
  BRAND_NAME,
  FOUNDER_PROFILE,
  ORG_DESCRIPTION,
  PUBLIC_SITE_UPDATED_AT,
} from "@/lib/brand";
import { LandingV3 } from "@/components/landing-v3/LandingV3";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

function buildJsonLd(locale: string) {
  // The offer test deliberately omits Product/Course price nodes. Checkout and
  // live billing still use the approved legacy commercial model, so publishing
  // new offer prices as structured data before that model is activated would
  // make the machine-readable offer contradict the charged offer.
  const organization = ORGANIZATION_SCHEMA;

  const person = buildPerson({
    // Stable @id so blog/learn authorship + the founder node resolve to ONE
    // person entity (the E-E-A-T author signal AI looks for).
    id: FOUNDER_PROFILE.id,
    name: FOUNDER_PROFILE.name,
    url: FOUNDER_PROFILE.url,
    jobTitle: FOUNDER_PROFILE.role,
    // B47: reference the Organization @id so Person + Org consolidate into one
    // entity graph instead of a loose duplicate Organization node.
    worksForId: `${SITE_URL}/#organization`,
    imageUrl: FOUNDER_PROFILE.image,
    knowsAbout: FOUNDER_PROFILE.knowsAbout,
    sameAs: [],
    description: FOUNDER_PROFILE.bio,
  });

  const webSite = WEBSITE_SCHEMA;
  const webPage = buildWebPageHome({
    id: `${SITE_URL}/#webpage`,
    url: SITE_URL,
    name: BRAND_NAME,
    isPartOfId: `${SITE_URL}/#website`,
    aboutId: `${SITE_URL}/#organization`,
    primaryImageOfPage: `${SITE_URL}/brand/fivemcoach/mark-dark.png`,
    inLanguage: inLanguageFor(locale),
    speakableSelectors: [".hero-h1", ".hero-sub"],
    dateModified: PUBLIC_SITE_UPDATED_AT,
  });

  const service = buildService({
    id: `${SITE_URL}/#service`,
    serviceType: "FiveM learning, AI-assisted Q&A, private guidance, and scoped implementation",
    providerId: `${SITE_URL}/#organization`,
    areaServed: "Worldwide",
    description: ORG_DESCRIPTION,
  });

  const memberPlatform = buildWebApplication({
    id: `${SITE_URL}/#member-platform`,
    name: `${BRAND_NAME} member platform`,
    url: `${SITE_URL}/`,
    description:
      "A web-based member platform with structured FiveM learning paths, practical guides, AI answers for routine questions, community, and support.",
    applicationCategory: "EducationalApplication",
    operatingSystem: "Any operating system with a modern web browser",
    providerId: `${SITE_URL}/#organization`,
    audienceType: "FiveM server owners and developers",
  });

  return [webSite, webPage, organization, person, service, memberPlatform];
}

export async function LandingPage() {
  const locale = await getLocale();
  const jsonLd = buildJsonLd(locale);

  return (
    <div className="landing-page-shell">
      {jsonLd.map((schema, i) => (
        <script
          key={`${schema["@type"]}-${i}`}
          id={`landing-jsonld-${i}`}
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }}
        />
      ))}
      <SiteBannerBar />
      <LandingV3 />
    </div>
  );
}
