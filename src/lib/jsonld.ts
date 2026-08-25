// Typed JSON-LD builders (ADR 0002, candidate 05).
//
// One construction site per schema.org @type so the structured data emitted
// across LandingPage, learn/[slug], /for/*, compare/*, compatibility/*, and
// SiteSchema is built from a single typed seam instead of hand-rolled inline
// object literals. Callers still COMPUTE every value (prices, urls, sameAs,
// speakable selectors); these builders only assemble the object in a fixed
// property order, so the emitted bytes stay identical to the pre-refactor
// inline literals.
//
// Rules preserved from the inline code (do NOT change):
//   - Zero income / earnings / player-count claims in any answer text.
//   - Enterprise aggregate range is sourced from the visible HOUR_PACKAGES
//     (EUR 590 / 1,490 / 2,990), never the phantom subscription matrix.
//   - speakable selectors: home = [".hero-h1", ".hero-sub"];
//     /for/server-owners = [".fso-answer", "h1"].
//   - Wikidata sameAs is intentionally NOT invented — callers keep the
//     placeholder comment; do NOT add a Q-id here.
//
// Property ORDER matters: JSON.stringify serializes object keys in insertion
// order, so each builder lists keys in the same order the original inline
// literal did. Changing the order changes the emitted bytes (and breaks the
// equivalence tests in jsonld.test.ts).

const SCHEMA_CONTEXT = "https://schema.org" as const;

/**
 * Serialize structured data for an inline `<script type="application/ld+json">`.
 *
 * JSON is not HTML-safe by default: a CMS or upstream API value containing
 * `</script>` can terminate the script element before React/browser parsing.
 * Escaping `<` keeps the JSON value identical after parsing while preventing
 * an injected closing tag. The line-separator escapes also keep the payload
 * safe for tooling that still parses JSON-LD as JavaScript source.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** A schema.org node reference by @id, e.g. `{ "@id": ".../#organization" }`. */
export interface NodeRef {
  "@id": string;
}

// ── Breadcrumb ──────────────────────────────────────────────────────────────

export interface BreadcrumbCrumb {
  name: string;
  /** Absolute URL for this crumb's `item`. Caller resolves locale/host. */
  item: string;
}

/**
 * BreadcrumbList from a trail whose `item` URLs are ALREADY absolute. This is
 * the general form: callers that need locale-relative paths resolve them first
 * (e.g. via `breadcrumbJsonLd` in seo-meta, which now delegates here).
 */
export function buildBreadcrumb(crumbs: readonly BreadcrumbCrumb[]) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "BreadcrumbList" as const,
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem" as const,
      position: i + 1,
      name: c.name,
      item: c.item,
    })),
  };
}

// ── FAQPage ─────────────────────────────────────────────────────────────────

export interface FaqQa {
  /** Question text. */
  q: string;
  /** Answer text (plain, income-claim-free, em-dash / emoji free). */
  a: string;
}

/**
 * The ONE FAQPage construction. Both `faqJsonLd` (seo-meta) and PageFaq route
 * through this, plus every inline compare/compatibility/learn FAQ. Shape is
 * `{ @context, @type: FAQPage, mainEntity: Question[] }`.
 */
export function buildFaqPage(items: readonly FaqQa[]) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "FAQPage" as const,
    mainEntity: items.map(({ q, a }) => ({
      "@type": "Question" as const,
      name: q,
      acceptedAnswer: { "@type": "Answer" as const, text: a },
    })),
  };
}

// ── speakable ───────────────────────────────────────────────────────────────

/** SpeakableSpecification value for a WebPage/Article `speakable` field. */
export function speakable(cssSelector: readonly string[]) {
  return {
    "@type": "SpeakableSpecification" as const,
    cssSelector: [...cssSelector],
  };
}

// ── Article ─────────────────────────────────────────────────────────────────

export interface ArticleInput {
  headline: string;
  description: string;
  author: Record<string, unknown>;
  publisher: Record<string, unknown>;
  mainEntityOfPage: string;
  articleSection: string;
  inLanguage: string;
  speakableSelectors: readonly string[];
}

/** learn/[slug] Article (has author/publisher/section/speakable). */
export function buildArticle(input: ArticleInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Article" as const,
    headline: input.headline,
    description: input.description,
    author: input.author,
    publisher: input.publisher,
    mainEntityOfPage: input.mainEntityOfPage,
    articleSection: input.articleSection,
    inLanguage: input.inLanguage,
    speakable: speakable(input.speakableSelectors),
  };
}

export interface AboutSoftwareApp {
  name: string;
  operatingSystem: string;
}

export interface CompareArticleInput {
  headline: string;
  description: string;
  url: string;
  mainEntityOfPage: string;
  inLanguage: string;
  publisher: Record<string, unknown>;
  about: readonly AboutSoftwareApp[];
}

/**
 * compatibility/[pair] Article (headline/url/publisher + `about` = list of two
 * SoftwareApplication substrates). Shape distinct from the learn Article.
 */
export function buildCompareArticle(input: CompareArticleInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Article" as const,
    headline: input.headline,
    description: input.description,
    url: input.url,
    mainEntityOfPage: input.mainEntityOfPage,
    inLanguage: input.inLanguage,
    publisher: input.publisher,
    about: input.about.map((s) => ({
      "@type": "SoftwareApplication" as const,
      name: s.name,
      operatingSystem: s.operatingSystem,
    })),
  };
}

export interface TechArticleInput {
  headline: string;
  description: string;
  url: string;
  mainEntityOfPage: string;
  inLanguage: string;
  proficiencyLevel: string;
  dependencies: string;
  publisher: Record<string, unknown>;
  about: {
    name: string;
    applicationCategory: string;
    operatingSystem: string;
  };
}

/** compatibility/framework/[framework] TechArticle. */
export function buildTechArticle(input: TechArticleInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "TechArticle" as const,
    headline: input.headline,
    description: input.description,
    url: input.url,
    mainEntityOfPage: input.mainEntityOfPage,
    inLanguage: input.inLanguage,
    proficiencyLevel: input.proficiencyLevel,
    dependencies: input.dependencies,
    publisher: input.publisher,
    about: {
      "@type": "SoftwareApplication" as const,
      name: input.about.name,
      applicationCategory: input.about.applicationCategory,
      operatingSystem: input.about.operatingSystem,
    },
  };
}

/**
 * The compact Organization publisher node used inline by compatibility Article
 * / TechArticle (name + url + ImageObject logo). Distinct from the full
 * Organization entity built by `buildOrganization` / SiteSchema.
 */
export function buildPublisherOrganization(input: { name: string; url: string; logoUrl: string }) {
  return {
    "@type": "Organization" as const,
    name: input.name,
    url: input.url,
    logo: {
      "@type": "ImageObject" as const,
      url: input.logoUrl,
    },
  };
}

// ── HowTo ───────────────────────────────────────────────────────────────────

export interface HowToStepText {
  name: string;
  text: string;
}

export interface HowToTextInput {
  name: string;
  description: string;
  steps: readonly HowToStepText[];
}

/** LandingPage HowTo (steps carry `text`, no per-step url). */
export function buildHowToWithText(input: HowToTextInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "HowTo" as const,
    name: input.name,
    description: input.description,
    step: input.steps.map((s, i) => ({
      "@type": "HowToStep" as const,
      position: i + 1,
      name: s.name,
      text: s.text,
    })),
  };
}

export interface HowToStepUrl {
  name: string;
  url: string;
}

export interface HowToUrlInput {
  name: string;
  description: string;
  steps: readonly HowToStepUrl[];
}

/** learn/[slug] HowTo (steps carry `url` anchor, no `text`). */
export function buildHowToWithUrl(input: HowToUrlInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "HowTo" as const,
    name: input.name,
    description: input.description,
    step: input.steps.map((s, i) => ({
      "@type": "HowToStep" as const,
      position: i + 1,
      name: s.name,
      url: s.url,
    })),
  };
}

// ── Organization / WebSite ──────────────────────────────────────────────────

export interface WebSiteInput {
  id: string;
  url: string;
  name: string;
  /** Optional alternateName list (SiteSchema sets it; LandingPage omits it). */
  alternateName?: readonly string[];
  publisherId: string;
  inLanguage: string;
}

/**
 * WebSite entity. `alternateName` is emitted only when the caller supplies it.
 * SearchAction is deliberately absent: Google retired the sitelinks search box
 * and the site does not expose a working public search URL.
 */
export function buildWebSite(input: WebSiteInput) {
  const base = {
    "@context": SCHEMA_CONTEXT,
    "@type": "WebSite" as const,
    "@id": input.id,
    url: input.url,
    name: input.name,
    ...(input.alternateName ? { alternateName: [...input.alternateName] } : {}),
    publisher: { "@id": input.publisherId },
    inLanguage: input.inLanguage,
  };
  return base;
}

export interface PostalAddressInput {
  addressLocality: string;
  addressCountry: string;
}

export interface ImageObjectInput {
  /** Optional canonical @id for the ImageObject (e.g. the site logo node). */
  id?: string;
  url: string;
  width: number;
  height: number;
}

export interface ContactPointInput {
  contactType: string;
  url: string;
  availableLanguage: readonly string[];
}

/**
 * Full Organization entity as emitted by SiteSchema (the richest form:
 * legalName, ImageObject logo, knowsAbout, contactPoint, and sameAs).
 * This is the ONE `#organization` node definition: LandingPage re-emits
 * SiteSchema's built node verbatim (H6, 2026-07-12 — the old
 * `buildOrganizationLite` variant conflicted under the same @id and was
 * deleted).
 */
export interface OrganizationInput {
  id: string;
  name: string;
  legalName: string;
  alternateName: readonly string[];
  url: string;
  address: PostalAddressInput;
  logo: ImageObjectInput;
  image: string;
  description: string;
  slogan: string;
  knowsAbout: readonly string[];
  areaServed: string;
  parentOrganizationId?: string;
  brandId?: string;
  contactPoint: ContactPointInput;
  /** Optional @id of the founder Person node (e.g. `#kishi`). */
  founderId?: string;
  sameAs: readonly string[];
}

export function buildOrganization(input: OrganizationInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Organization" as const,
    "@id": input.id,
    name: input.name,
    legalName: input.legalName,
    alternateName: [...input.alternateName],
    url: input.url,
    address: {
      "@type": "PostalAddress" as const,
      addressLocality: input.address.addressLocality,
      addressCountry: input.address.addressCountry,
    },
    logo: {
      "@type": "ImageObject" as const,
      ...(input.logo.id ? { "@id": input.logo.id } : {}),
      url: input.logo.url,
      width: input.logo.width,
      height: input.logo.height,
    },
    image: input.image,
    description: input.description,
    slogan: input.slogan,
    knowsAbout: [...input.knowsAbout],
    areaServed: input.areaServed,
    ...(input.parentOrganizationId
      ? { parentOrganization: { "@id": input.parentOrganizationId } }
      : {}),
    ...(input.brandId ? { brand: { "@id": input.brandId } } : {}),
    contactPoint: {
      "@type": "ContactPoint" as const,
      contactType: input.contactPoint.contactType,
      url: input.contactPoint.url,
      availableLanguage: [...input.contactPoint.availableLanguage],
    },
    ...(input.founderId ? { founder: { "@id": input.founderId } } : {}),
    sameAs: [...input.sameAs],
  };
}

/**
 * The parent Quasar Store Organization node (name/url/description/sameAs +
 * subOrganization ref) emitted by SiteSchema.
 */
export interface ParentOrganizationInput {
  id: string;
  name: string;
  alternateName: readonly string[];
  url: string;
  description: string;
  sameAs: readonly string[];
  subOrganizationId: string;
}

export function buildParentOrganization(input: ParentOrganizationInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Organization" as const,
    "@id": input.id,
    name: input.name,
    alternateName: [...input.alternateName],
    url: input.url,
    description: input.description,
    sameAs: [...input.sameAs],
    subOrganization: { "@id": input.subOrganizationId },
  };
}

// ── Person ──────────────────────────────────────────────────────────────────

export interface PersonInput {
  id: string;
  name: string;
  url: string;
  jobTitle: string;
  worksForId: string;
  imageUrl: string;
  knowsAbout: readonly string[];
  sameAs: readonly string[];
  description: string;
}

/** LandingPage founder Person node. */
export function buildPerson(input: PersonInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Person" as const,
    "@id": input.id,
    name: input.name,
    url: input.url,
    jobTitle: input.jobTitle,
    worksFor: { "@id": input.worksForId },
    image: { "@type": "ImageObject" as const, url: input.imageUrl },
    knowsAbout: [...input.knowsAbout],
    sameAs: [...input.sameAs],
    description: input.description,
  };
}

// ── Product / Course / AggregateOffer ────────────────────────────────────────

export interface AggregateOfferInput {
  lowPrice: string;
  highPrice: string;
  priceCurrency: string;
  offerCount: number;
}

/** Shared AggregateOffer node used by Product.offers and Course.offers. */
export function buildAggregateOffer(input: AggregateOfferInput) {
  return {
    "@type": "AggregateOffer" as const,
    lowPrice: input.lowPrice,
    highPrice: input.highPrice,
    priceCurrency: input.priceCurrency,
    offerCount: input.offerCount,
  };
}

export interface ProductInput {
  id: string;
  name: string;
  brandName: string;
  description: string;
  offers: AggregateOfferInput;
}

/** LandingPage Product node (Brand + AggregateOffer). */
export function buildProduct(input: ProductInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Product" as const,
    "@id": input.id,
    name: input.name,
    brand: { "@type": "Brand" as const, name: input.brandName },
    description: input.description,
    offers: buildAggregateOffer(input.offers),
  };
}

export interface CourseInput {
  name: string;
  description: string;
  url: string;
  providerId: string;
  offers: AggregateOfferInput;
}

/** One Course node (no @context; nested inside the ItemList item). */
export function buildCourse(input: CourseInput) {
  return {
    "@type": "Course" as const,
    name: input.name,
    description: input.description,
    url: input.url,
    provider: { "@id": input.providerId },
    offers: buildAggregateOffer(input.offers),
    hasCourseInstance: { "@type": "CourseInstance" as const, courseMode: "online" },
  };
}

// ── ItemList ────────────────────────────────────────────────────────────────

/**
 * ItemList whose elements wrap arbitrary already-built item objects
 * (LandingPage courseList: each item is a Course node with no url/name of its
 * own on the ListItem). Position is 1-based.
 */
export function buildItemListOfItems(items: readonly Record<string, unknown>[]) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "ItemList" as const,
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem" as const,
      position: i + 1,
      item,
    })),
  };
}

export interface ItemListLink {
  url: string;
  name: string;
}

export interface NamedItemListInput {
  name: string;
  description: string;
  numberOfItems: number;
  elements: readonly ItemListLink[];
}

/**
 * Named ItemList of {url, name} links (compatibility hub). Each ListItem
 * carries position/url/name directly (no nested `item` node).
 */
export function buildNamedItemList(input: NamedItemListInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "ItemList" as const,
    name: input.name,
    description: input.description,
    numberOfItems: input.numberOfItems,
    itemListElement: input.elements.map((el, i) => ({
      "@type": "ListItem" as const,
      position: i + 1,
      url: el.url,
      name: el.name,
    })),
  };
}

// ── WebPage ─────────────────────────────────────────────────────────────────

export interface WebPageHomeInput {
  id: string;
  url: string;
  name: string;
  isPartOfId: string;
  aboutId: string;
  primaryImageOfPage: string;
  inLanguage: string;
  speakableSelectors: readonly string[];
  dateModified?: string;
}

/** LandingPage WebPage (home) with primaryImageOfPage + speakable. */
export function buildWebPageHome(input: WebPageHomeInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "WebPage" as const,
    "@id": input.id,
    url: input.url,
    name: input.name,
    isPartOf: { "@id": input.isPartOfId },
    about: { "@id": input.aboutId },
    primaryImageOfPage: input.primaryImageOfPage,
    inLanguage: input.inLanguage,
    ...(input.dateModified ? { dateModified: input.dateModified } : {}),
    speakable: speakable(input.speakableSelectors),
  };
}

export interface WebPageInput {
  id: string;
  url: string;
  name: string;
  isPartOfId: string;
  aboutId: string;
  inLanguage: string;
  speakableSelectors: readonly string[];
}

/** /for/server-owners WebPage (no primaryImageOfPage). */
export function buildWebPage(input: WebPageInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "WebPage" as const,
    "@id": input.id,
    url: input.url,
    name: input.name,
    isPartOf: { "@id": input.isPartOfId },
    about: { "@id": input.aboutId },
    inLanguage: input.inLanguage,
    speakable: speakable(input.speakableSelectors),
  };
}

// ── Service ─────────────────────────────────────────────────────────────────

export interface ServiceInput {
  id: string;
  serviceType: string;
  providerId: string;
  areaServed: string;
  description: string;
}

/** LandingPage Service node. */
export function buildService(input: ServiceInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Service" as const,
    "@id": input.id,
    serviceType: input.serviceType,
    provider: { "@id": input.providerId },
    areaServed: input.areaServed,
    description: input.description,
  };
}

export interface WebApplicationInput {
  id: string;
  name: string;
  url: string;
  description: string;
  applicationCategory: string;
  operatingSystem: string;
  providerId: string;
  audienceType: string;
}

/** Truthful software-entity description for the current member platform. */
export function buildWebApplication(input: WebApplicationInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "WebApplication" as const,
    "@id": input.id,
    name: input.name,
    url: input.url,
    description: input.description,
    applicationCategory: input.applicationCategory,
    operatingSystem: input.operatingSystem,
    provider: { "@id": input.providerId },
    audience: { "@type": "Audience" as const, audienceType: input.audienceType },
  };
}

export interface CatalogOfferInput {
  name: string;
  description: string;
  /** Major-unit decimal string, e.g. "590.00". Caller derives via the pricing seam. */
  price: string;
  priceCurrency: string;
  url: string;
}

export interface ServiceWithCatalogInput extends ServiceInput {
  catalogName: string;
  offers: readonly CatalogOfferInput[];
}

/**
 * Service node carrying a hasOfferCatalog of buyable SKUs (/services page,
 * audit 2026-07-12). Additive builder — buildService keeps its exact shape for
 * the LandingPage byte-identity tests. Prices must come from the same pricing
 * seam checkout charges through; never placeholders.
 */
export function buildServiceWithCatalog(input: ServiceWithCatalogInput) {
  return {
    "@context": SCHEMA_CONTEXT,
    "@type": "Service" as const,
    "@id": input.id,
    serviceType: input.serviceType,
    provider: { "@id": input.providerId },
    areaServed: input.areaServed,
    description: input.description,
    hasOfferCatalog: {
      "@type": "OfferCatalog" as const,
      name: input.catalogName,
      itemListElement: input.offers.map((o) => ({
        "@type": "Offer" as const,
        name: o.name,
        description: o.description,
        price: o.price,
        priceCurrency: o.priceCurrency,
        url: o.url,
      })),
    },
  };
}
