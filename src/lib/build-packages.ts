// Shared Done-for-you package data (2026-07-13 catalog merge). The 3 outcome
// packages (Server Base / Branded Launch / Custom Build) are the featured
// ANCHOR row at the top of the unified /services catalog — kept as premium
// products so the Good-Better-Best price ladder + anchor (Custom €2990) survive
// the merge (founder-playbook / Monetizing Innovation). Data was previously
// inlined in the /build-my-fivem-server page; extracted here so /services owns
// it after /build 301s into the catalog.

import type { BuildPackageView } from "@/app/[locale]/services/BuildPackagesBuy";
import { localePathPrefix } from "@/i18n/config";
import { HOUR_PACKAGES, type HourPackage } from "@/lib/enterprise-hours";
import { DEFAULT_OG_IMAGE, SITE_URL } from "@/lib/seo-meta";

// 2026-07-20 storefront redesign (docs/plans/SERVICES-STOREFRONT-COPY-DECK.md):
// display names, for-lines, outcome lines and CTA labels come from the
// owner-approved copy deck. DISPLAY-LAYER ONLY (C7): slugs, hours and Stripe
// checkout stay on enterprise-hours.ts; /pricing keeps its own names.
const DISPLAY_NAME: Record<string, string> = {
  base: "Launch-Ready Server",
  branded: "Branded Server Launch",
  custom: "Custom Server Build",
};

// Public copy is deliberately limited to deliverables that can be confirmed in
// the written scope. Legacy timelines, value anchors and popularity labels are
// not evidence-backed public claims.
const BEST_FOR: Record<string, string> = {
  base: "For owners who want the team to configure an agreed server foundation.",
  branded: "For owners who also need an agreed brand and community setup.",
  custom: "For owners who need scoped custom systems and source-code ownership.",
};

const OUTCOME_LINE: Record<string, string> = {
  base: "An agreed server foundation configured and checked against the written scope.",
  branded: "The agreed server foundation plus brand, loading-screen, and Discord deliverables.",
  custom: "Custom systems built to the agreed scope, with the delivered source code included.",
};

const OUTCOME_LABEL: Record<string, string> = {
  base: "Server foundation",
  branded: "Brand and community",
  custom: "Custom systems",
};

const CTA_LABEL: Record<string, string> = {
  base: "Build my server",
  branded: "Prepare my launch",
  custom: "Start a custom build",
};

// One scope/revision line shared by all tiers (docs/DECISIONS.md scope-plan lock).
const SCOPE_LINE =
  "One scope plan agreed at kickoff. Changes within that scope are included anytime; work beyond scope is quoted separately.";

// Per-tier deltas: copy-deck bullets, with the locked scope-plan line kept on
// every tier (2026-07-12 scope/revision lock).
const WHATS_INCLUDED: Record<string, string[]> = {
  base: [
    "Your scripts, maps, vehicles, clothing and weapons installed",
    "Framework, database, permissions and jobs configured",
    "Files organized and the server tested end to end",
    "Kickoff call and a written build plan",
    "Private project ticket with the team",
    SCOPE_LINE,
  ],
  branded: [
    "Everything in Launch-Ready Server",
    "Complete server branding, logo and loading screen",
    "Discord built out with channels, roles and automation",
    "Launch plan and team guidance for opening day",
    SCOPE_LINE,
  ],
  custom: [
    "Everything in Branded Server Launch",
    "Custom development for your priority systems, scoped at kickoff",
    "Source code and full ownership of the custom work",
    "Project roadmap with milestone reviews",
    "Direct line to the development team",
    SCOPE_LINE,
  ],
};

function toPackageView(p: HourPackage): BuildPackageView {
  return {
    slug: p.slug,
    hours: p.hours,
    name: DISPLAY_NAME[p.slug] ?? p.name,
    outcomeLabel: OUTCOME_LABEL[p.slug] ?? "Scoped implementation",
    bestFor: BEST_FOR[p.slug] ?? p.tagline,
    result: OUTCOME_LINE[p.slug] ?? "Deliverables are agreed in writing before work starts.",
    delivery: "Timeline confirmed in the written scope",
    ctaLabel: CTA_LABEL[p.slug] ?? `Get ${DISPLAY_NAME[p.slug] ?? p.name}`,
    whatsIncluded: WHATS_INCLUDED[p.slug] ?? p.includes,
    minors: { EUR: p.eurMinor, USD: p.usdMinor, GBP: p.gbpMinor, AED: p.aedMinor },
    operators: [],
  };
}

/** The 3 Done-for-you outcome packages, in ladder order (Base → Branded → Custom). */
export const BUILD_PACKAGES: BuildPackageView[] = HOUR_PACKAGES.map(toPackageView);

/** Reviewed public copy for a package selected by its legacy internal key. */
export function publicBuildPackage(hours: number): BuildPackageView | undefined {
  return BUILD_PACKAGES.find((pkg) => pkg.hours === hours);
}

export function buildPackagesJsonLd(locale: string) {
  return BUILD_PACKAGES.map((pkg) => ({
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${pkg.name}: done-for-you FiveM server build`,
    description: pkg.result,
    image: DEFAULT_OG_IMAGE,
    offers: {
      "@type": "Offer",
      price: (pkg.minors.EUR / 100).toFixed(2),
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
      url: `${SITE_URL}${localePathPrefix(locale)}/services#packages`,
    },
  }));
}
