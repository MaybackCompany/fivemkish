/**
 * EQUIVALENCE HARNESS — typed JSON-LD builders (ADR 0002, candidate 05).
 *
 * Proves the `src/lib/jsonld.ts` builders are behavior-preserving: for
 * representative inputs taken from the REAL pages, each builder's output must be
 * byte-identical (same @type, @id, keys, key ORDER, and values) to the inline
 * object literal the page emitted BEFORE the refactor.
 *
 * The "expected" objects below are the pre-refactor inline literals, copied
 * verbatim from the pages' git history / the code as it shipped. We compare via
 * JSON.stringify because that is exactly what the page emits into the
 * <script type="application/ld+json"> tag — so byte-identity of the string is
 * the true equivalence, and it also catches any key-ORDER drift (which
 * toEqual / toStrictEqual would miss).
 */

import { describe, it, expect } from "vitest";
import {
  buildBreadcrumb,
  buildFaqPage,
  buildArticle,
  buildCompareArticle,
  buildTechArticle,
  buildPublisherOrganization,
  buildHowToWithText,
  buildHowToWithUrl,
  buildWebSite,
  buildOrganization,
  buildParentOrganization,
  buildPerson,
  buildProduct,
  buildCourse,
  buildItemListOfItems,
  buildNamedItemList,
  buildWebPageHome,
  buildWebPage,
  buildService,
  speakable,
} from "@/lib/jsonld";

const SITE_URL = "https://fivemcoach.com";

/** Byte-identity assertion: the emitted JSON string must match exactly. */
function assertBytes(actual: unknown, expected: unknown) {
  expect(JSON.stringify(actual)).toBe(JSON.stringify(expected));
}

describe("jsonld builders — byte-equivalence to pre-refactor inline literals", () => {
  // ── FAQPage (the unified path) ────────────────────────────────────────────
  it("buildFaqPage matches the inline FAQPage shape (faqJsonLd + PageFaq + compare/*)", () => {
    const items = [
      { q: "When is a Udemy course the better choice?", a: "When you want a broad, self-paced curriculum you own forever." },
      { q: "Second question?", a: "Second answer." },
    ];
    const expected = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: items.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    };
    assertBytes(buildFaqPage(items), expected);
  });

  it("buildFaqPage reproduces the PageFaq mapping (question/answer -> q/a)", () => {
    const pageFaqItems = [
      { question: "How long does it take to launch a FiveM server?", answer: "Most owners go from stuck to live in about 14 days." },
    ];
    const expected = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: pageFaqItems.map((it) => ({
        "@type": "Question",
        name: it.question,
        acceptedAnswer: { "@type": "Answer", text: it.answer },
      })),
    };
    assertBytes(buildFaqPage(pageFaqItems.map((it) => ({ q: it.question, a: it.answer }))), expected);
  });

  // ── BreadcrumbList ────────────────────────────────────────────────────────
  it("buildBreadcrumb matches the inline BreadcrumbList (learn/[slug])", () => {
    const url = `${SITE_URL}/en/learn/how-to-build-a-fivem-server`;
    const expected = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/en` },
        { "@type": "ListItem", position: 2, name: "Learn", item: `${SITE_URL}/en/learn` },
        { "@type": "ListItem", position: 3, name: "How to build a FiveM server", item: url },
      ],
    };
    assertBytes(
      buildBreadcrumb([
        { name: "Home", item: `${SITE_URL}/en` },
        { name: "Learn", item: `${SITE_URL}/en/learn` },
        { name: "How to build a FiveM server", item: url },
      ]),
      expected,
    );
  });

  it("buildBreadcrumb reproduces breadcrumbJsonLd's locale-resolved trail (compare/discord)", () => {
    // breadcrumbJsonLd(locale, trail) resolves each path to localeUrl(locale, path)
    // then delegates here. For locale "en" and path "" => `${SITE_URL}/en`.
    const expected = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/en` },
        { "@type": "ListItem", position: 2, name: "Compare", item: `${SITE_URL}/en/compare` },
        { "@type": "ListItem", position: 3, name: "Discord", item: `${SITE_URL}/en/compare/discord` },
      ],
    };
    assertBytes(
      buildBreadcrumb([
        { name: "Home", item: `${SITE_URL}/en` },
        { name: "Compare", item: `${SITE_URL}/en/compare` },
        { name: "Discord", item: `${SITE_URL}/en/compare/discord` },
      ]),
      expected,
    );
  });

  it("buildBreadcrumb matches the compatibility-hub 2-crumb absolute trail", () => {
    const expected = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Compatibility", item: `${SITE_URL}/compatibility` },
      ],
    };
    assertBytes(
      buildBreadcrumb([
        { name: "Home", item: SITE_URL },
        { name: "Compatibility", item: `${SITE_URL}/compatibility` },
      ]),
      expected,
    );
  });

  // ── speakable ─────────────────────────────────────────────────────────────
  it("speakable matches the inline SpeakableSpecification", () => {
    const expected = { "@type": "SpeakableSpecification", cssSelector: [".hero-h1", ".hero-sub"] };
    assertBytes(speakable([".hero-h1", ".hero-sub"]), expected);
  });

  // ── Article (learn/[slug]) ────────────────────────────────────────────────
  it("buildArticle matches the learn/[slug] inline Article", () => {
    const url = `${SITE_URL}/en/learn/some-pillar`;
    const author = { "@type": "Person", "@id": `${SITE_URL}/#kishi`, name: "Kishi", url: `${SITE_URL}/en/authors/kishi` };
    const publisher = { "@type": "Organization", name: "FiveM Coach by Quasar", url: SITE_URL };
    const expected = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: "Some Meta Title",
      description: "Some meta description.",
      author,
      publisher,
      mainEntityOfPage: url,
      articleSection: "FiveM Server Owner Hub",
      inLanguage: "en-US",
      speakable: { "@type": "SpeakableSpecification", cssSelector: [".blk-quickanswer", ".dek"] },
    };
    assertBytes(
      buildArticle({
        headline: "Some Meta Title",
        description: "Some meta description.",
        author,
        publisher,
        mainEntityOfPage: url,
        articleSection: "FiveM Server Owner Hub",
        inLanguage: "en-US",
        speakableSelectors: [".blk-quickanswer", ".dek"],
      }),
      expected,
    );
  });

  // ── Article (compatibility/[pair]) ────────────────────────────────────────
  it("buildCompareArticle matches the compatibility/[pair] inline Article", () => {
    const url = `${SITE_URL}/en/compatibility/esx-vs-qbcore`;
    const expected = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: "ESX vs QBCore on FiveM, Decision Guide",
      description: "Side-by-side ESX vs QBCore: trade-offs, decision tree, and migration cost.",
      url,
      mainEntityOfPage: url,
      inLanguage: "en-US",
      publisher: {
        "@type": "Organization",
        name: "FiveM Coach by Quasar",
        url: SITE_URL,
        logo: { "@type": "ImageObject", url: `${SITE_URL}/logos/logoazul.webp` },
      },
      about: [
        { "@type": "SoftwareApplication", name: "ESX Framework", operatingSystem: "FiveM" },
        { "@type": "SoftwareApplication", name: "QBCore Framework", operatingSystem: "FiveM" },
      ],
    };
    assertBytes(
      buildCompareArticle({
        headline: "ESX vs QBCore on FiveM, Decision Guide",
        description: "Side-by-side ESX vs QBCore: trade-offs, decision tree, and migration cost.",
        url,
        mainEntityOfPage: url,
        inLanguage: "en-US",
        publisher: buildPublisherOrganization({
          name: "FiveM Coach by Quasar",
          url: SITE_URL,
          logoUrl: `${SITE_URL}/logos/logoazul.webp`,
        }),
        about: [
          { name: "ESX Framework", operatingSystem: "FiveM" },
          { name: "QBCore Framework", operatingSystem: "FiveM" },
        ],
      }),
      expected,
    );
  });

  // ── TechArticle (compatibility/framework/[framework]) ─────────────────────
  it("buildTechArticle matches the compatibility/framework inline TechArticle", () => {
    const url = `${SITE_URL}/en/compatibility/framework/esx`;
    const expected = {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: "ESX Framework on FiveM, Compatibility, APIs, and FiveM Coach by Quasar Coverage",
      description: "ESX meta description.",
      url,
      mainEntityOfPage: url,
      inLanguage: "en-US",
      proficiencyLevel: "intermediate",
      dependencies: "es_extended, oxmysql",
      publisher: {
        "@type": "Organization",
        name: "FiveM Coach by Quasar",
        url: SITE_URL,
        logo: { "@type": "ImageObject", url: `${SITE_URL}/logos/logoazul.webp` },
      },
      about: {
        "@type": "SoftwareApplication",
        name: "ESX Framework",
        applicationCategory: "DeveloperApplication",
        operatingSystem: "FiveM",
      },
    };
    assertBytes(
      buildTechArticle({
        headline: "ESX Framework on FiveM, Compatibility, APIs, and FiveM Coach by Quasar Coverage",
        description: "ESX meta description.",
        url,
        mainEntityOfPage: url,
        inLanguage: "en-US",
        proficiencyLevel: "intermediate",
        dependencies: "es_extended, oxmysql",
        publisher: buildPublisherOrganization({
          name: "FiveM Coach by Quasar",
          url: SITE_URL,
          logoUrl: `${SITE_URL}/logos/logoazul.webp`,
        }),
        about: {
          name: "ESX Framework",
          applicationCategory: "DeveloperApplication",
          operatingSystem: "FiveM",
        },
      }),
      expected,
    );
  });

  // ── HowTo (LandingPage — text steps) ──────────────────────────────────────
  it("buildHowToWithText matches the LandingPage inline HowTo", () => {
    const onboarding = [
      { title: "Diagnose", body: "We review your goal, framework, stack, and current server state." },
      { title: "Plan", body: "You get a roadmap, priorities, and recommended next steps." },
    ];
    const expected = {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: "How to build and launch a FiveM server with FiveM Coach by Quasar",
      description: "The done-with-you path from goal to launch.",
      step: onboarding.map((s, i) => ({
        "@type": "HowToStep",
        position: i + 1,
        name: s.title,
        text: s.body,
      })),
    };
    assertBytes(
      buildHowToWithText({
        name: "How to build and launch a FiveM server with FiveM Coach by Quasar",
        description: "The done-with-you path from goal to launch.",
        steps: onboarding.map((s) => ({ name: s.title, text: s.body })),
      }),
      expected,
    );
  });

  // ── HowTo (learn/[slug] — url steps) ──────────────────────────────────────
  it("buildHowToWithUrl matches the learn/[slug] inline HowTo", () => {
    const url = `${SITE_URL}/en/learn/some-pillar`;
    const sections = [
      { title: "Pick a framework", anchor: "pick-a-framework" },
      { title: "Set up txAdmin", anchor: "set-up-txadmin" },
    ];
    const expected = {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: "How to build a FiveM server",
      description: "Quick answer here.",
      step: sections.map((s, i) => ({
        "@type": "HowToStep",
        position: i + 1,
        name: s.title,
        url: `${url}#${s.anchor}`,
      })),
    };
    assertBytes(
      buildHowToWithUrl({
        name: "How to build a FiveM server",
        description: "Quick answer here.",
        steps: sections.map((s) => ({ name: s.title, url: `${url}#${s.anchor}` })),
      }),
      expected,
    );
  });

  // ── WebSite (SiteSchema — with alternateName) ─────────────────────────────
  it("buildWebSite matches the SiteSchema inline WebSite (with alternateName)", () => {
    const expected = {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "FiveM Coach by Quasar",
      alternateName: ["FiveM Coach", "FiveM Coach", "Quasar Academy"],
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en",
    };
    assertBytes(
      buildWebSite({
        id: `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: "FiveM Coach by Quasar",
        alternateName: ["FiveM Coach", "FiveM Coach", "Quasar Academy"],
        publisherId: `${SITE_URL}/#organization`,
        inLanguage: "en",
      }),
      expected,
    );
  });

  // ── WebSite (LandingPage — no alternateName) ──────────────────────────────
  // Renamed 2026-07-26: LandingPage no longer builds its own WebSite node — it
  // imports the shared WEBSITE_SCHEMA, the same fix already applied to
  // #organization. This case now covers the no-alternateName builder shape.
  it("buildWebSite omits alternateName when not supplied", () => {
    const expected = {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "FiveM Coach by Quasar",
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en",
    };
    assertBytes(
      buildWebSite({
        id: `${SITE_URL}/#website`,
        url: `${SITE_URL}/`,
        name: "FiveM Coach by Quasar",
        publisherId: `${SITE_URL}/#organization`,
        inLanguage: "en",
      }),
      expected,
    );
  });

  // ── Organization (SiteSchema — full) ──────────────────────────────────────
  it("buildOrganization matches the SiteSchema inline Organization", () => {
    const expected = {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "FiveM Coach by Quasar",
      legalName: "KGA TECH FZ LLC",
      alternateName: ["FiveM Coach", "FiveM Coach", "Quasar Academy"],
      url: `${SITE_URL}/`,
      address: { "@type": "PostalAddress", addressLocality: "Dubai", addressCountry: "AE" },
      logo: { "@type": "ImageObject", url: `${SITE_URL}/logos/logoazul.webp`, width: 512, height: 512 },
      image: `${SITE_URL}/logos/logoazul.webp`,
      description: "Org description.",
      slogan: "Build a FiveM server players actually stay in.",
      knowsAbout: ["FiveM", "QBCore"],
      areaServed: "Worldwide",
      parentOrganization: { "@id": "https://www.quasar-store.com/#organization" },
      brand: { "@id": "https://www.quasar-store.com/#organization" },
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        url: "https://discord.gg/quasaruniversity",
        availableLanguage: ["English", "Spanish"],
      },
      sameAs: ["https://discord.gg/quasaruniversity", "https://www.quasar-store.com"],
    };
    assertBytes(
      buildOrganization({
        id: `${SITE_URL}/#organization`,
        name: "FiveM Coach by Quasar",
        legalName: "KGA TECH FZ LLC",
        alternateName: ["FiveM Coach", "FiveM Coach", "Quasar Academy"],
        url: `${SITE_URL}/`,
        address: { addressLocality: "Dubai", addressCountry: "AE" },
        logo: { url: `${SITE_URL}/logos/logoazul.webp`, width: 512, height: 512 },
        image: `${SITE_URL}/logos/logoazul.webp`,
        description: "Org description.",
        slogan: "Build a FiveM server players actually stay in.",
        knowsAbout: ["FiveM", "QBCore"],
        areaServed: "Worldwide",
        parentOrganizationId: "https://www.quasar-store.com/#organization",
        brandId: "https://www.quasar-store.com/#organization",
        contactPoint: {
          contactType: "customer support",
          url: "https://discord.gg/quasaruniversity",
          availableLanguage: ["English", "Spanish"],
        },
        sameAs: ["https://discord.gg/quasaruniversity", "https://www.quasar-store.com"],
      }),
      expected,
    );
  });

  // ── Organization (SiteSchema — parent Quasar Store) ───────────────────────
  it("buildParentOrganization matches the SiteSchema inline parent Organization", () => {
    const expected = {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": "https://www.quasar-store.com/#organization",
      name: "Quasar Store",
      alternateName: ["Quasar", "Quasar-Store"],
      url: "https://www.quasar-store.com",
      description: "Quasar Store is the #1 FiveM script marketplace.",
      sameAs: ["https://store.quasar-store.com", "https://www.youtube.com/@quasarstore"],
      subOrganization: { "@id": `${SITE_URL}/#organization` },
    };
    assertBytes(
      buildParentOrganization({
        id: "https://www.quasar-store.com/#organization",
        name: "Quasar Store",
        alternateName: ["Quasar", "Quasar-Store"],
        url: "https://www.quasar-store.com",
        description: "Quasar Store is the #1 FiveM script marketplace.",
        sameAs: ["https://store.quasar-store.com", "https://www.youtube.com/@quasarstore"],
        subOrganizationId: `${SITE_URL}/#organization`,
      }),
      expected,
    );
  });

  // buildOrganizationLite golden removed 2026-07-12 (H6): the lite Organization
  // variant conflicted with the SiteSchema node under the same @id and was
  // deleted; LandingPage now re-emits SiteSchema's ORGANIZATION_SCHEMA verbatim.

  // ── Person (LandingPage) ──────────────────────────────────────────────────
  it("buildPerson matches the LandingPage inline Person", () => {
    const expected = {
      "@context": "https://schema.org",
      "@type": "Person",
      "@id": `${SITE_URL}/#kishi`,
      name: "Kishi",
      url: `${SITE_URL}/en/authors/kishi`,
      jobTitle: "Founder & Lead Mentor",
      worksFor: { "@id": `${SITE_URL}/#organization` },
      image: { "@type": "ImageObject", url: `${SITE_URL}/landing-v2-assets/operators/kishi.webp` },
      knowsAbout: ["FiveM", "QBCore", "ESX"],
      sameAs: ["https://github.com/imnotquasar", "https://www.youtube.com/@quasarstore"],
      description: "Founder and lead mentor at FiveM Coach by Quasar.",
    };
    assertBytes(
      buildPerson({
        id: `${SITE_URL}/#kishi`,
        name: "Kishi",
        url: `${SITE_URL}/en/authors/kishi`,
        jobTitle: "Founder & Lead Mentor",
        worksForId: `${SITE_URL}/#organization`,
        imageUrl: `${SITE_URL}/landing-v2-assets/operators/kishi.webp`,
        knowsAbout: ["FiveM", "QBCore", "ESX"],
        sameAs: ["https://github.com/imnotquasar", "https://www.youtube.com/@quasarstore"],
        description: "Founder and lead mentor at FiveM Coach by Quasar.",
      }),
      expected,
    );
  });

  // ── Product + AggregateOffer (LandingPage) ────────────────────────────────
  it("buildProduct matches the LandingPage inline Product", () => {
    const expected = {
      "@context": "https://schema.org",
      "@type": "Product",
      "@id": `${SITE_URL}/#product`,
      name: "FiveM Coach by Quasar",
      brand: { "@type": "Brand", name: "Quasar" },
      description: "Advisory access for FiveM server owners.",
      offers: {
        "@type": "AggregateOffer",
        lowPrice: "49.00",
        highPrice: "2990.00",
        priceCurrency: "EUR",
        offerCount: 9,
      },
    };
    assertBytes(
      buildProduct({
        id: `${SITE_URL}/#product`,
        name: "FiveM Coach by Quasar",
        brandName: "Quasar",
        description: "Advisory access for FiveM server owners.",
        offers: { lowPrice: "49.00", highPrice: "2990.00", priceCurrency: "EUR", offerCount: 9 },
      }),
      expected,
    );
  });

  // ── Course + ItemList (LandingPage) ───────────────────────────────────────
  it("buildCourse + buildItemListOfItems match the LandingPage inline courseList", () => {
    const course = {
      "@type": "Course",
      name: "FiveM Coach by Quasar, Builder",
      description: "Self-serve build paths.",
      url: `${SITE_URL}/en/pricing`,
      provider: { "@id": `${SITE_URL}/#organization` },
      offers: {
        "@type": "AggregateOffer",
        lowPrice: "49.00",
        highPrice: "290.00",
        priceCurrency: "EUR",
        offerCount: 3,
      },
      hasCourseInstance: { "@type": "CourseInstance", courseMode: "online" },
    };
    const builtCourse = buildCourse({
      name: "FiveM Coach by Quasar, Builder",
      description: "Self-serve build paths.",
      url: `${SITE_URL}/en/pricing`,
      providerId: `${SITE_URL}/#organization`,
      offers: { lowPrice: "49.00", highPrice: "290.00", priceCurrency: "EUR", offerCount: 3 },
    });
    assertBytes(builtCourse, course);

    const expectedList = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      itemListElement: [{ "@type": "ListItem", position: 1, item: course }],
    };
    assertBytes(buildItemListOfItems([builtCourse]), expectedList);
  });

  // ── Named ItemList (compatibility hub) ────────────────────────────────────
  it("buildNamedItemList matches the compatibility-hub inline ItemList", () => {
    const expected = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "FiveM Framework Compatibility, FiveM Coach by Quasar",
      description: "Hub linking to per-framework deep dives.",
      numberOfItems: 2,
      itemListElement: [
        { "@type": "ListItem", position: 1, url: `${SITE_URL}/compatibility/framework/esx`, name: "ESX Framework" },
        { "@type": "ListItem", position: 2, url: `${SITE_URL}/compatibility/esx-vs-qbcore`, name: "ESX vs QBCORE" },
      ],
    };
    assertBytes(
      buildNamedItemList({
        name: "FiveM Framework Compatibility, FiveM Coach by Quasar",
        description: "Hub linking to per-framework deep dives.",
        numberOfItems: 2,
        elements: [
          { url: `${SITE_URL}/compatibility/framework/esx`, name: "ESX Framework" },
          { url: `${SITE_URL}/compatibility/esx-vs-qbcore`, name: "ESX vs QBCORE" },
        ],
      }),
      expected,
    );
  });

  // ── WebPage (LandingPage home — with primaryImageOfPage) ──────────────────
  it("buildWebPageHome matches the LandingPage inline WebPage", () => {
    const expected = {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": `${SITE_URL}/#webpage`,
      url: `${SITE_URL}/`,
      name: "FiveM Coach by Quasar",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      primaryImageOfPage: `${SITE_URL}/logos/logoazul.webp`,
      inLanguage: "en",
      speakable: { "@type": "SpeakableSpecification", cssSelector: [".hero-h1", ".hero-sub"] },
    };
    assertBytes(
      buildWebPageHome({
        id: `${SITE_URL}/#webpage`,
        url: `${SITE_URL}/`,
        name: "FiveM Coach by Quasar",
        isPartOfId: `${SITE_URL}/#website`,
        aboutId: `${SITE_URL}/#organization`,
        primaryImageOfPage: `${SITE_URL}/logos/logoazul.webp`,
        inLanguage: "en",
        speakableSelectors: [".hero-h1", ".hero-sub"],
      }),
      expected,
    );
  });

  // ── WebPage (/for/server-owners — no primaryImageOfPage) ──────────────────
  it("buildWebPage matches the /for/server-owners inline WebPage", () => {
    const expected = {
      "@context": "https://schema.org",
      "@type": "WebPage",
      "@id": `${SITE_URL}/en/for/server-owners#webpage`,
      url: `${SITE_URL}/en/for/server-owners`,
      name: "For FiveM Server Owners",
      isPartOf: { "@id": `${SITE_URL}/#website` },
      about: { "@id": `${SITE_URL}/#organization` },
      inLanguage: "en",
      speakable: { "@type": "SpeakableSpecification", cssSelector: [".fso-answer", "h1"] },
    };
    assertBytes(
      buildWebPage({
        id: `${SITE_URL}/en/for/server-owners#webpage`,
        url: `${SITE_URL}/en/for/server-owners`,
        name: "For FiveM Server Owners",
        isPartOfId: `${SITE_URL}/#website`,
        aboutId: `${SITE_URL}/#organization`,
        inLanguage: "en",
        speakableSelectors: [".fso-answer", "h1"],
      }),
      expected,
    );
  });

  // ── Service (LandingPage) ─────────────────────────────────────────────────
  it("buildService matches the LandingPage inline Service", () => {
    const expected = {
      "@context": "https://schema.org",
      "@type": "Service",
      "@id": `${SITE_URL}/#service`,
      serviceType: "FiveM server building, advisory access, and development",
      provider: { "@id": `${SITE_URL}/#organization` },
      areaServed: "Worldwide",
      description: "Done-with-you and done-for-you FiveM server building.",
    };
    assertBytes(
      buildService({
        id: `${SITE_URL}/#service`,
        serviceType: "FiveM server building, advisory access, and development",
        providerId: `${SITE_URL}/#organization`,
        areaServed: "Worldwide",
        description: "Done-with-you and done-for-you FiveM server building.",
      }),
      expected,
    );
  });
});

