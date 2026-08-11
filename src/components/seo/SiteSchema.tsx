// Site-wide WebSite + Organization JSON-LD, rendered once from the marketing
// layout so every interior page indexed directly carries the site-level entity.
// The landing page emits the SAME Organization node (ORGANIZATION_SCHEMA below,
// H6 2026-07-12): one @id must mean one node definition, so the old leaner
// LandingPage Organization was retired in favor of this canonical one. This is
// the core "what is FiveM Coach, what does it do, who runs it" signal for
// Google's Knowledge Graph and for AI/GEO search (ChatGPT, Perplexity, AI
// Overviews).
//
// Construction routes through the typed JSON-LD builders (src/lib/jsonld.ts) so
// the WebSite / Organization / parent-Organization shapes are built once.

import {
  buildOrganization,
  buildParentOrganization,
  buildWebSite,
} from "@/lib/jsonld";
import {
  BRAND_NAME,
  LEGAL_NAME,
  LOGO_ID,
  LOGO_URL,
  ORG_ALTERNATE_NAMES,
  ORG_DESCRIPTION,
  ORG_ID,
  SAME_AS,
  SITE_URL,
  WEBSITE_ALTERNATE_NAMES,
  WEBSITE_ID,
  DISCORD_INVITE_URL,
} from "@/lib/brand";
import { LOCALE_META } from "@/i18n/config";
import { normalizeLocale } from "@/lib/seo-meta";

/**
 * Language tag for a locale. The en canonical stays the bare "en" (not en-US)
 * because the site targets English globally, not one region; every other locale
 * reports its intlLocale (de-DE, fr-FR, es-ES, pt-BR, ...).
 *
 * Exported because page-level #webpage nodes need the same mapping — see the
 * note on WEBSITE_SCHEMA below for why they, and not #website, are where the
 * per-URL language belongs.
 */
export function inLanguageFor(locale: string): string {
  const normalized = normalizeLocale(locale);
  return normalized === "en" ? "en" : LOCALE_META[normalized].intlLocale;
}

/**
 * The ONE canonical Organization node for `#organization` (H6, 2026-07-12).
 * Exported so LandingPage (which sits outside the marketing layout and renders
 * its own site graph) emits the byte-identical node instead of a conflicting
 * variant under the same @id.
 */
export const ORGANIZATION_SCHEMA = buildOrganization({
    id: ORG_ID,
    name: BRAND_NAME,
    legalName: LEGAL_NAME,
    alternateName: ORG_ALTERNATE_NAMES,
    url: `${SITE_URL}/`,
    address: {
      addressLocality: "Dubai",
      addressCountry: "AE",
    },
    logo: {
      id: LOGO_ID,
      url: LOGO_URL,
      width: 512,
      height: 512,
    },
    image: LOGO_URL,
    description: ORG_DESCRIPTION,
    slogan: "Build a FiveM server players actually stay in.",
    knowsAbout: [
      "FiveM",
      "GTA V roleplay servers",
      "QBCore",
      "ESX",
      "QBox",
      "txAdmin",
      "FiveM server development",
      "FiveM scripting",
    ],
    areaServed: "Worldwide",
    // FiveM Coach IS Quasar Store's coaching arm — model Quasar as a full parent
    // entity (with its own sameAs) so Google merges the two and FiveM Coach
    // inherits Quasar Store's established authority.
    parentOrganizationId: "https://www.quasar-store.com/#organization",
    brandId: "https://www.quasar-store.com/#organization",
    contactPoint: {
      contactType: "customer support",
      url: DISCORD_INVITE_URL,
      availableLanguage: ["English", "Spanish"],
    },
    // Founder linkage to the `#kishi` Person node (defined on /authors/kishi
    // and the homepage). No foundingDate — unverified.
    founderId: `${SITE_URL}/#kishi`,
    // Consolidated entity set lives in the brand SSOT (src/lib/brand.ts),
    // including the Wikidata ban note.
    sameAs: SAME_AS,
});

const PARENT_ORGANIZATION_SCHEMA = buildParentOrganization({
    id: "https://www.quasar-store.com/#organization",
    name: "Quasar Store",
    alternateName: ["Quasar", "Quasar-Store"],
    url: "https://www.quasar-store.com",
    description:
      "Quasar Store is a leading FiveM script marketplace: 60,000+ scripts sold and 6x Tebex Legends. FiveM Coach is its coaching, audit, and done-for-you build arm.",
    sameAs: [
      "https://store.quasar-store.com",
      "https://www.youtube.com/@quasarstore",
      "https://discord.gg/quasarstore",
      "https://github.com/quasar-store-organizations",
    ],
    subOrganizationId: `${SITE_URL}/#organization`,
});

/**
 * The ONE canonical WebSite node for `#website`.
 *
 * `inLanguage` is a stable "en", reversing M2 (2026-07-12) which made it vary
 * per locale. The reason: `#website` is a SITE-level node with a single @id.
 * Making its language depend on which URL you happened to fetch it from meant
 * one @id had three different definitions in the live graph — verified
 * 2026-07-26: "en" from /, "es-ES" from /es/pricing, "fr-FR" from
 * /fr/for/server-owners. A consumer merging by @id gets whichever it crawled
 * last.
 *
 * The per-URL language signal belongs on `#webpage`, which is per-page by
 * construction and is where Google reads page language anyway. hreflang
 * remains the authoritative multilingual signal for both.
 *
 * Exported for the same reason as ORGANIZATION_SCHEMA: LandingPage sits outside
 * the marketing layout and builds its own site graph, so it must emit the
 * byte-identical node rather than a conflicting variant under the same @id.
 */
export const WEBSITE_SCHEMA = buildWebSite({
  id: WEBSITE_ID,
  url: `${SITE_URL}/`,
  name: BRAND_NAME,
  alternateName: WEBSITE_ALTERNATE_NAMES,
  publisherId: ORG_ID,
  inLanguage: "en",
});

// Locale-invariant by design: all three nodes here are site-level singletons
// with fixed @ids. Per-URL language lives on the page's own #webpage node.
const SITE_GRAPH = [WEBSITE_SCHEMA, ORGANIZATION_SCHEMA, PARENT_ORGANIZATION_SCHEMA];

/**
 * `locale` is still accepted so call sites do not churn, and because it is the
 * natural hook if a future site-level node genuinely does vary by language.
 * Nothing in the current graph reads it.
 */
export function SiteSchema({ locale = "en" }: { locale?: string }) {
  void locale;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_GRAPH) }}
    />
  );
}

