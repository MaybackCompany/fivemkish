// Enterprise = one-time DONE-WITH-YOU packages, sold by OUTCOME (not hours).
//
// Founder rationale (Monetizing Innovation, Rule 4 — the Michelin case): selling
// dev HOURS anchors the buyer on our labor and caps the price. Selling the
// OUTCOME (a live server / players / a custom build) unlocks it. So the catalog
// is three outcome packages, not an hours ladder.
//
// IMPLEMENTATION NOTE: the field `hours` is kept ONLY as the stable internal
// package key that the whole payment plumbing already routes on (CheckoutClient,
// /api/billing/intent, the Whop webhook, the success page). It is NEVER shown to
// the buyer. base=8, branded=24, custom=50 (three of the original five keys, so
// any legacy /checkout?tier=enterprise&hours=8|24|50 link still resolves).
//
// stripePriceId: filled by scripts/setup-enterprise-hours.ts (re-run after any
//   amount change — Stripe Price amounts are immutable, so a new Price is needed).
// whopPlanId: Whop financing is deferred (Stripe card rail ships first). null =
//   no Whop option for this package; the owner can add plans later.

export type EnterprisePackageSlug = "base" | "branded" | "custom";

export interface HourPackage {
  /** Stable internal package key the payment plumbing routes on. Never shown. */
  hours: number;
  /** Stable slug for URLs / analytics / metadata. */
  slug: EnterprisePackageSlug;
  /** Buyer-facing package name. */
  name: string;
  /** The one-line fence: what the buyer walks away with. */
  outcome: string;
  /** One-sentence promise under the name. No em dashes (house rule). */
  tagline: string;
  /** What's included, in plain benefit language. */
  includes: string[];
  /** Hero bonuses (named, each kills one objection). 100M Offers. */
  bonuses: string[];
  /** Legacy label (kept for any plumbing that still reads it). */
  label: string;
  usdMinor: number; // curated USD currency_option (+ Whop price when added)
  eurMinor: number; // EUR pricing base (owner-set outcome price)
  gbpMinor: number; // curated GBP currency_option
  aedMinor: number; // Stripe base Price unit_amount (EUR x 4.3, exact peg)
  stripePriceId: string | null;
  whopPlanId: string | null;
}

// Owner-set outcome prices (2026-06-29): Base EUR 590 / Branded EUR 1,490 /
// Custom EUR 2,990. AED is the Stripe base Price and MUST equal EUR x 4.3 exactly;
// USD/GBP are curated .99 currency_options.
//   Base    EUR 590   -> AED 2,537
//   Branded EUR 1,490 -> AED 6,407
//   Custom  EUR 2,990 -> AED 12,857
// NOTE: Stripe Price amounts are immutable — after changing any amount here,
// re-run scripts/setup-enterprise-hours.ts and paste the NEW stripePriceId values
// below, or checkout will keep charging the old Price.
export const ENTERPRISE_BASE_EUR = 59000; // EUR 590.00 — the Server Base starter
export const ENTERPRISE_MAX_HOURS = 50;
export const ENTERPRISE_MIN_HOURS = 8;

// VALUE MATH: per-package value totals + save% now derive from the typed stacks
// in src/lib/offer-stack.ts (STACK_ENTERPRISE_BASE/BRANDED/CUSTOM via
// ENTERPRISE_STACKS[slug]). The card's value strip computes save from
// stackTotalEur(stack) vs eurMinor. The old bonuses[]-driven save math
// double-counted lower-package rollups (inflating save%); that is dead. The
// `bonuses` strings below stay in sync with each stack's bonus labels for any
// legacy/checkout-summary path that still reads them.
export const HOUR_PACKAGES: HourPackage[] = [
  {
    hours: 8,
    slug: "base",
    name: "Server Base",
    outcome: "Get live",
    tagline: "We build your base and hand you the launch plan. Live in 10-14 days.",
    includes: [
      "Everything in Elite",
      "We install your scripts, maps, cars and guns",
      "We configure server.cfg, database, permissions and jobs, boots clean",
      "Kickoff call, weekly follow-ups, private team group",
      "One scope agreed at kickoff, we work until it is delivered",
      "Your launch plan, plus 30 days of operator support after handoff",
    ],
    bonuses: [
      "3 months of Elite after delivery, no auto-renew",
      "30 days operator support after handoff",
      "1 month free VPS hosting",
    ],
    label: "Server Base",
    eurMinor: 59000,
    usdMinor: 64999,
    gbpMinor: 50999,
    aedMinor: 253700,
    stripePriceId: "price_1TnXWV5wk9TtaRRgAeABN4ys",
    whopPlanId: null,
  },
  {
    hours: 24,
    slug: "branded",
    name: "Branded Launch",
    outcome: "Get players",
    tagline: "Everything in Server Base, plus the identity and growth to fill it. Live in 2-3 weeks.",
    includes: [
      "Everything in Server Base",
      "Server branding: logo, loading screen, identity",
      "Discord community setup",
      "Community & Retention System: a player funnel that brings people in, a plan to keep them",
    ],
    bonuses: [
      "3 months of Elite after delivery, no auto-renew",
      "30 days operator support after handoff",
      "1 month free VPS hosting",
    ],
    label: "Branded Launch",
    eurMinor: 149000,
    usdMinor: 159999,
    gbpMinor: 128999,
    aedMinor: 640700,
    stripePriceId: "price_1TnXWV5wk9TtaRRguqPpUijB",
    whopPlanId: null,
  },
  {
    hours: 50,
    slug: "custom",
    name: "Custom Build",
    outcome: "Stand out, and own it",
    tagline: "A full server, plus the systems you can't buy off the shelf. Delivered in 3-4 weeks, confirmed at kickoff.",
    includes: [
      "Everything in Branded Launch",
      "Custom development budget: about two large scripts plus one medium, scoped on your kickoff call",
      "Full server build and configuration",
      "Priority build slot",
      "Your custom script source, yours to keep",
      "30-day free bugfix window on delivered scripts",
    ],
    bonuses: [
      "Own your script source, yours to keep after handoff",
      "3 months of Elite after delivery, no auto-renew",
      "30 days operator support after handoff",
      "1 month free VPS hosting",
    ],
    label: "Custom Build",
    eurMinor: 299000,
    usdMinor: 319999,
    gbpMinor: 257999,
    aedMinor: 1285700,
    stripePriceId: "price_1TnXWW5wk9TtaRRgmcxFpTeM",
    whopPlanId: null,
  },
];

export function hourPackage(hours: number): HourPackage | undefined {
  return HOUR_PACKAGES.find((p) => p.hours === hours);
}

/** Look up an outcome package by its slug (base | branded | custom). */
export function enterprisePackage(slug: EnterprisePackageSlug): HourPackage | undefined {
  return HOUR_PACKAGES.find((p) => p.slug === slug);
}

