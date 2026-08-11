// Shared Done-for-you package data (2026-07-13 catalog merge). The 3 outcome
// packages (Server Base / Branded Launch / Custom Build) are the featured
// ANCHOR row at the top of the unified /services catalog — kept as premium
// products so the Good-Better-Best price ladder + anchor (Custom €2990) survive
// the merge (founder-playbook / Monetizing Innovation). Data was previously
// inlined in the /build-my-fivem-server page; extracted here so /services owns
// it after /build 301s into the catalog.

import type { BuildPackageView } from "@/app/[locale]/services/BuildPackagesBuy";
import { HOUR_PACKAGES, type HourPackage } from "@/lib/enterprise-hours";
import { ENTERPRISE_STACKS, stackTotalEur } from "@/lib/offer-stack";
import { operatorsForService } from "@/lib/service-operators";

// 2026-07-20 storefront redesign (docs/plans/SERVICES-STOREFRONT-COPY-DECK.md):
// display names, for-lines, outcome lines and CTA labels come from the
// owner-approved copy deck. DISPLAY-LAYER ONLY (C7): slugs, hours and Stripe
// checkout stay on enterprise-hours.ts; /pricing keeps its own names.
const DISPLAY_NAME: Record<string, string> = {
  base: "Launch-Ready Server",
  branded: "Branded Server Launch",
  custom: "Custom Server Build",
};

// For-lines (copy deck): self-selection, villain stays out of headlines.
const BEST_FOR: Record<string, string> = {
  base: "For owners who want a working server without weeks of fighting broken resources.",
  branded: "For owners about to open their doors to real players.",
  custom: "For owners whose city needs systems nobody else has.",
};

// Outcome lines (copy deck, dream-outcome format: result + timeframe).
const OUTCOME_LINE: Record<string, string> = {
  base: "A complete, tested server base in 10 to 14 days, ready for your first players.",
  branded: "A working server plus the identity players remember: brand, loading screen, and a launch-ready Discord.",
  custom: "Your priority features built for your server, with source code you own.",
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
    "Kickoff call and a written build plan within 48 hours",
    "Private project ticket with the team",
    SCOPE_LINE,
    "30 days of support after delivery",
  ],
  branded: [
    "Everything in Launch-Ready Server",
    "Complete server branding, logo and loading screen",
    "Discord built out with channels, roles and automation",
    "Launch plan and team guidance for opening day",
    SCOPE_LINE,
    "30 days of support after delivery",
  ],
  custom: [
    "Everything in Branded Server Launch",
    "Custom development for your priority systems, scoped at kickoff",
    "Source code and full ownership of the custom work",
    "Project roadmap with milestone reviews",
    "Direct line to the development team",
    SCOPE_LINE,
    "30 days of support after delivery",
  ],
};

// Split each tagline into its result sentence + delivery estimate. Every
// HourPackage.tagline is exactly two sentences ("<result>. <delivery>.").
function splitTagline(tagline: string): { result: string; delivery: string } {
  const parts = tagline.split(". ");
  if (parts.length < 2) return { result: tagline, delivery: "" };
  const delivery = parts[parts.length - 1].replace(/\.$/, "");
  const result = `${parts.slice(0, -1).join(". ")}.`;
  return { result, delivery };
}

// Honest package value anchor (D5 un-deferred, DECISIONS 2026-07-20): the SAME
// owner-ratified stack valuations /pricing already shows (offer-stack.ts
// stackTotalEur), never a hardcoded number. Rendered only when it exceeds the
// package price — an anchor at or below the price would be noise, not proof.
function anchorEurFor(slug: string, eurMinor: number): number | undefined {
  const stack = ENTERPRISE_STACKS[slug as keyof typeof ENTERPRISE_STACKS];
  if (!stack) return undefined;
  const totalEur = stackTotalEur(stack);
  return totalEur > eurMinor / 100 ? totalEur : undefined;
}

function toPackageView(p: HourPackage): BuildPackageView {
  const { result, delivery } = splitTagline(p.tagline);
  return {
    slug: p.slug,
    hours: p.hours,
    name: DISPLAY_NAME[p.slug] ?? p.name,
    outcomeLabel: p.outcome,
    bestFor: BEST_FOR[p.slug] ?? p.tagline,
    result: OUTCOME_LINE[p.slug] ?? result,
    delivery,
    ctaLabel: CTA_LABEL[p.slug] ?? `Get ${DISPLAY_NAME[p.slug] ?? p.name}`,
    whatsIncluded: WHATS_INCLUDED[p.slug] ?? p.includes,
    minors: { EUR: p.eurMinor, USD: p.usdMinor, GBP: p.gbpMinor, AED: p.aedMinor },
    anchorEur: anchorEurFor(p.slug, p.eurMinor),
    operators: operatorsForService(p.slug),
    featured: p.slug === "branded",
  };
}

/** The 3 Done-for-you outcome packages, in ladder order (Base → Branded → Custom). */
export const BUILD_PACKAGES: BuildPackageView[] = HOUR_PACKAGES.map(toPackageView);

