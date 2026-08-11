// Display-layer presentation for the 2026-07-20 storefront redesign
// (docs/plans/SERVICES-STOREFRONT-REDESIGN-PLAN.md + SERVICES-STOREFRONT-
// COPY-DECK.md). PURE DATA over the locked catalog SSOT:
// - DISPLAY_GROUPS remap the six locked ServiceCategory values into the
//   spec's five public filter groups (C2: display-layer only, the DB
//   `category` vocabulary and service-catalog.ts stay untouched).
// - VARIANT_GROUPS collapse sibling SKUs (dev hours, script builds, website
//   tiers) into one picker card each; every variant still checks out as its
//   own existing SKU id, so cart/checkout semantics are unchanged.
// - RETAINER_COMPARE renders Monthly Support as a two-plan comparison block.
// - COPY_OVERRIDES carry the copy-deck one-liners and CTA labels at the
//   display layer (Q5 decision: no DB reseed; reversible in one file).
// Covered by storefront-presentation.test.ts: every public STOREFRONT slug
// must appear in exactly one rendering surface.

import type { ServiceCategory } from "@/lib/service-catalog";

export type DisplayGroupKey =
  | "setup"
  | "development"
  | "brand-growth"
  | "strategy"
  | "support";

export interface DisplayGroup {
  key: DisplayGroupKey;
  label: string;
  blurb: string;
  categories: ServiceCategory[];
}

// Spec filter set (C2). Websites fold into Brand & Growth for display.
export const DISPLAY_GROUPS: DisplayGroup[] = [
  {
    key: "setup",
    label: "Setup",
    blurb: "Install what you own, optimize what you run, lock it down against cheaters.",
    categories: ["server-setup"],
  },
  {
    key: "development",
    label: "Development",
    blurb: "Custom scripts built to spec, and senior dev hours for anything else.",
    categories: ["development"],
  },
  {
    key: "brand-growth",
    label: "Brand & Growth",
    blurb: "Brand, Discord, website and launch assets that make players take your server seriously.",
    categories: ["branding-discord", "websites"],
  },
  {
    key: "strategy",
    label: "Strategy",
    blurb: "A technical audit, a strategy call, or a done-for-you 30-day growth system.",
    categories: ["audits-strategy"],
  },
  {
    key: "support",
    label: "Support",
    blurb: "Monthly plans: keep your live server running, or keep new features shipping.",
    categories: ["monthly-support"],
  },
];

export interface VariantOption {
  slug: string;
  /** Picker label, e.g. "5 hours" / "Medium system" / "Growth Website". */
  label: string;
}

export interface VariantGroup {
  key: string;
  /** Display group the card renders inside. */
  group: DisplayGroupKey;
  title: string;
  /** Outcome one-liner (copy deck). */
  outcome: string;
  /** Small line under the picker; only printed when true (real math only). */
  note?: string;
  pickerLabel: string;
  options: VariantOption[];
  defaultSlug: string;
  ctaLabel: string;
}

// Sibling SKUs collapsed into one picker card each (spec: "Choose your
// package" / "Choose the project size" / website tiers). Slugs = existing
// DB/catalog SKUs; display names for website tiers are C5 display-only.
export const VARIANT_GROUPS: VariantGroup[] = [
  {
    key: "dev-hours",
    group: "development",
    title: "Development Hours",
    outcome: "A senior FiveM developer on your problem within 48 hours. Fixes, changes, integrations or custom work.",
    // NO per-hour savings note: at current seeds the 1-hour block (84.99) is
    // the cheapest per hour, so "bigger blocks cost less per hour" is false —
    // and this field's contract is real math only.
    pickerLabel: "Choose your package",
    options: [
      { slug: "dev-time-1", label: "1 hour" },
      { slug: "dev-time-5", label: "5 hours" },
      { slug: "dev-time-10", label: "10 hours" },
      { slug: "dev-time-20", label: "20 hours" },
    ],
    defaultSlug: "dev-time-5",
    ctaLabel: "Choose my hours",
  },
  {
    key: "script-build",
    group: "development",
    title: "Custom Script Build",
    outcome: "A custom feature built to an agreed spec. You get the source code and full ownership.",
    pickerLabel: "Choose the project size",
    options: [
      { slug: "script-build-small", label: "Small feature" },
      { slug: "script-build-medium", label: "Medium system" },
      { slug: "script-build-large", label: "Large custom system" },
    ],
    defaultSlug: "script-build-medium",
    ctaLabel: "Plan my script",
  },
  {
    key: "website",
    group: "brand-growth",
    title: "Website Build",
    outcome: "A professional website and Tebex storefront for your server.",
    pickerLabel: "Choose your package",
    options: [
      { slug: "website-basic", label: "Launch Website" },
      { slug: "website-medium", label: "Growth Website" },
      { slug: "website-full", label: "Custom Platform" },
    ],
    defaultSlug: "website-basic",
    ctaLabel: "Choose a website",
  },
];

/** Slugs rendered inside a variant picker card (excluded from the plain grid). */
export const VARIANT_SLUGS: ReadonlySet<string> = new Set(
  VARIANT_GROUPS.flatMap((g) => g.options.map((o) => o.slug)),
);

export interface RetainerPlan {
  slug: string;
  /** "For:" fence line (copy deck, MAINTAIN vs BUILD lock). */
  forLine: string;
}

// Monthly Support comparison block (spec + locked allowances).
export const RETAINER_COMPARE: { heading: string; plans: RetainerPlan[] } = {
  heading: "Keep it running, or keep it shipping",
  plans: [
    { slug: "dev-retainer", forLine: "For shipping improvements and features every month." },
    { slug: "server-maintenance", forLine: "For keeping a live server stable." },
  ],
};

export const RETAINER_SLUGS: ReadonlySet<string> = new Set(
  RETAINER_COMPARE.plans.map((p) => p.slug),
);

interface CopyOverride {
  /** Replaces the DB outcomePromise on storefront cards (copy deck). */
  outcome?: string;
  /** Replaces the generic card CTA label (copy deck verbs). */
  ctaLabel?: string;
}

// Copy-deck one-liners at the display layer (Q5: no reseed). DB rows keep
// their own text for the detail page + JSON-LD until the owner opts to reseed.
export const COPY_OVERRIDES: Record<string, CopyOverride> = {
  installation: {
    outcome:
      "Your scripts, MLOs, vehicles and clothing installed with dependencies resolved, so the server starts clean with zero resource errors.",
    ctaLabel: "Choose installation",
  },
  "full-server-optimization": {
    outcome: "Lower resource usage, organized files, and a server your next developer can actually work on.",
    ctaLabel: "Optimize my server",
  },
  "anti-cheat-config": {
    outcome: "Your anti-cheat set up to catch the common exploits without banning innocent players.",
    ctaLabel: "Configure anti-cheat",
  },
  "discord-setup": {
    outcome: "A launch-ready Discord with organized channels, permissions, roles and automation.",
    ctaLabel: "Build my Discord",
  },
  "server-branding": {
    outcome: "A visual identity players recognize: logo, loading screen and matching community assets.",
    ctaLabel: "Create my brand",
  },
  "launch-hype": {
    outcome: "The promotional assets and launch plan to put attention on your opening day.",
    ctaLabel: "Prepare my launch",
  },
  "server-audit": {
    outcome: "We review your server and hand you a prioritized plan: what to fix first and why.",
    ctaLabel: "Audit my server",
  },
  "strategy-consultation": {
    outcome: "One private hour on your biggest problem, with a written action plan within 24 hours.",
    ctaLabel: "Book a strategy call",
  },
  "growth-plan": {
    outcome: "A 30-day growth system built for your server: content calendar, creator outreach and retention loops.",
    ctaLabel: "Get my growth plan",
  },
  "dev-retainer": {
    outcome: "5 senior development hours every month, logged. Below the one-off hourly rate.",
    ctaLabel: "Start a retainer",
  },
  "server-maintenance": {
    outcome:
      "Up to 4 fixes a month, tickets answered within 24 hours Mon to Fri, and a monthly performance check.",
    ctaLabel: "Start maintenance",
  },
};

export function copyOverride(slug: string): CopyOverride {
  return COPY_OVERRIDES[slug] ?? {};
}

