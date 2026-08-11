// Imported at the server-page level (not inside the client LandingV2 component)
// so the stylesheet <link> is always present and not tied to a dynamic() chunk -
// fixes "No link element found for chunk ...landing-v2.css".
import "@/components/landing-v2/landing-v2.css";
import { LeadCapturePopups } from "@/components/about/LeadCapturePopups";
import { SiteBannerBar } from "@/components/SiteBannerBar";
import { LandingV2 } from "@/components/landing-v2/LandingV2";
import { getLocale, getTranslations } from "next-intl/server";
import { FAQ_ITEMS } from "@/data/faq";
import { ONBOARDING } from "@/components/landing-v2/data";
import {
  SCHEMA_CURRENCY,
  TIER_PLANS,
  schemaPrice,
  tierVisibleAmounts,
} from "@/lib/plan-schema";
import { ORGANIZATION_SCHEMA, WEBSITE_SCHEMA, inLanguageFor } from "@/components/seo/SiteSchema";
import {
  buildCourse,
  buildFaqPage,
  buildHowToWithText,
  buildItemListOfItems,
  buildPerson,
  buildProduct,
  buildService,
  buildWebPageHome,
  buildWebSite,
} from "@/lib/jsonld";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");

function visibleAmounts(): number[] {
  return TIER_PLANS.flatMap((plan) => tierVisibleAmounts(plan.tier));
}

// Every node below routes through the typed JSON-LD builders (src/lib/jsonld.ts).
// Callers still COMPUTE every value (prices via resolvePrice, urls, sameAs,
// speakable selectors); only the object construction moved into the seam. The
// emitted bytes are unchanged from the pre-refactor inline literals.
function buildJsonLd(faqLd: { q: string; a: string }[], locale: string) {
  // H1 (2026-07-12): ONE FAQPage per page = landing FAQ set + deduped
  // pricing-section set; PricingPaths no longer emits its own FAQPage.
  // PR-1 (2026-07-24): the landing set is resolved through the SAME next-intl
  // lookup the visible FAQSection uses, so structured data always matches the
  // rendered text on every locale (no English LD over translated answers).
  const faqPage = buildFaqPage(faqLd);

  // H6 (2026-07-12): the home used to emit a leaner Organization variant under
  // the SAME @id as SiteSchema's full node — two conflicting definitions of one
  // entity. The homepage sits outside the (marketing) layout (no SiteSchema
  // here), so it keeps emitting an Organization, but now the byte-identical
  // canonical node. Founder linkage survives via the Person node's worksFor;
  // the lite-only `award` string was dropped with the variant.
  const organization = ORGANIZATION_SCHEMA;

  const courses = TIER_PLANS.map((plan) => {
    const amounts = tierVisibleAmounts(plan.tier);
    return buildCourse({
      name: `FiveM Coach, ${plan.name}`,
      description: plan.description,
      url: `${SITE_URL}/pricing`,
      providerId: `${SITE_URL}/#organization`,
      offers: {
        lowPrice: schemaPrice(Math.min(...amounts)),
        highPrice: schemaPrice(Math.max(...amounts)),
        priceCurrency: SCHEMA_CURRENCY,
        offerCount: amounts.length,
      },
    });
  });

  const courseList = buildItemListOfItems(courses);

  const person = buildPerson({
    // Stable @id so blog/learn authorship + the founder node resolve to ONE
    // person entity (the E-E-A-T author signal AI looks for).
    id: `${SITE_URL}/#kishi`,
    name: "Kishi",
    url: `${SITE_URL}/authors/kishi`,
    jobTitle: "Founder & Lead Mentor",
    // B47: reference the Organization @id so Person + Org consolidate into one
    // entity graph instead of a loose duplicate Organization node.
    worksForId: `${SITE_URL}/#organization`,
    imageUrl: `${SITE_URL}/landing-v2-assets/operators/kishi.webp`,
    knowsAbout: [
      "FiveM",
      "QBCore",
      "ESX",
      "QBox",
      "txAdmin",
      "FiveM server development",
      "Lua scripting",
      "Tebex",
    ],
    sameAs: ["https://www.youtube.com/@quasarstore"],
    description: "Founder and lead mentor at FiveM Coach. Built the system behind 60,000+ FiveM scripts sold and 6 Tebex Legends Awards.",
  });

  const product = buildProduct({
    // B26: shared @id so this Product (offers) and the Testimonials Product
    // (rating + reviews) consolidate into ONE node instead of conflicting.
    id: `${SITE_URL}/#product`,
    name: "FiveM Coach",
    brandName: "Quasar",
    description: "Advisory access for FiveM server owners who want their server live and full: direct access to the operators behind the biggest FiveM store, with playbooks, reviews, and roadmap guidance.",
    offers: {
      lowPrice: schemaPrice(Math.min(...visibleAmounts())),
      highPrice: schemaPrice(Math.max(...visibleAmounts())),
      priceCurrency: SCHEMA_CURRENCY,
      offerCount: visibleAmounts().length,
    },
  });

  // Reuse the shared node instead of rebuilding it. The homepage sits outside
  // the (marketing) layout so SiteSchema does not render here, and this local
  // copy had drifted: it omitted alternateName and hardcoded name/publisherId.
  // Same fix already applied to #organization (ORGANIZATION_SCHEMA above).
  const webSite = WEBSITE_SCHEMA;

  // WebPage + speakable — the homepage is the primary answer-bearing page, so
  // point voice/answer engines at the two liftable hero lines (.hero-h1 =
  // the headline, .hero-sub = the one-sentence value prop). Both are
  // server-rendered plain text, so the selectors resolve for crawlers.
  const webPage = buildWebPageHome({
    id: `${SITE_URL}/#webpage`,
    url: SITE_URL,
    name: "FiveM Coach",
    isPartOfId: `${SITE_URL}/#website`,
    aboutId: `${SITE_URL}/#organization`,
    primaryImageOfPage: `${SITE_URL}/logos/logoazul.webp`,
    // The per-URL language signal. Was hardcoded "en" while /es and /fr are
    // registered, indexable and self-canonical — so the Spanish homepage
    // declared itself English to every consumer that reads this node.
    inLanguage: inLanguageFor(locale),
    speakableSelectors: [".hero-h1", ".hero-sub"],
  });

  // B25: HowTo (the Diagnose/Plan/Build/Launch onboarding maps 1:1) + Service —
  // strong GEO/answer-engine targets for "how to build a FiveM server".
  const howTo = buildHowToWithText({
    name: "How to build and launch a FiveM server with FiveM Coach",
    description:
      "The done-with-you path from goal to launch: diagnose your stack, get a roadmap, build with guidance, and launch with performance and monetization dialed in.",
    steps: ONBOARDING.map((s) => ({ name: s.title, text: s.body })),
  });

  const service = buildService({
    id: `${SITE_URL}/#service`,
    serviceType: "FiveM server building, advisory access, and development",
    providerId: `${SITE_URL}/#organization`,
    areaServed: "Worldwide",
    description:
      "Done-with-you and done-for-you FiveM server building, direct advisory access to the operators, and the Quasar Store script marketplace for server owners.",
  });

  return [webSite, webPage, faqPage, organization, product, courseList, person, howTo, service];
}

export async function LandingPage() {
  const locale = await getLocale();
  // Mirror FAQSection's resolution (merged messages fall back to the English
  // q/a in @/data/faq), then flatten \n\n exactly like FAQ_LD always did.
  const tFaqItems = await getTranslations("faq.items");
  const tFaqAnswers = await getTranslations("faq.answers");
  // Unconditional since 2026-07-26 (see FAQSection for the full note): all 24
  // keys are in the catalog now, and the .has() fallback was emitting eight
  // English Q&As into this FAQPage on /es and /fr.
  const resolvedFaqLd = FAQ_ITEMS.map((item) => ({
    q: tFaqItems(item.key),
    a: tFaqAnswers(item.key).replace(/\n\n/g, " "),
  }));
  // 2026-07-25: PRICING_FAQ_FOR_LD dropped from the merge. The pricing FAQ block
  // it mirrored (PricingFaq inside PricingPaths) was deleted at owner request, so
  // those 12 questions no longer appear anywhere on this page — and FAQPage
  // markup must match visible content. The 24 landing questions stay: FAQSection
  // still renders every one of them.
  const jsonLd = buildJsonLd(resolvedFaqLd, locale);

  return (
    <>
      {jsonLd.map((schema, i) => (
        <script
          key={`${schema["@type"]}-${i}`}
          id={`landing-jsonld-${i}`}
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      <SiteBannerBar />
      <LandingV2 />
      <LeadCapturePopups isAuthenticated={false} />
    </>
  );
}

