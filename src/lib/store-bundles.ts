// ---------------------------------------------------------------------------
// Store bundles + audience-aware upsell config (Phase 2 store)
//
// Pure data + small helpers. No React. The store surface segments the viewer
// (paid member / free / FiveM Starterkit holder), then renders:
//   1. a per-segment hero + ONE primary CTA        (HERO_BY_SEGMENT)
//   2. curated multi-product BUNDLES               (STORE_BUNDLES)
//   3. in-store cross-sell cards for the EXISTING checkout order-bumps and the
//      3-call bundle                               (crossSellOffers)
//   4. a time-gated member UPGRADE offer to the next tier (pay-the-difference
//      within 14 days, else 20% off)               (computeMemberUpgradeOffer)
//
// IMPORTANT: every checkout deep-link here uses ONLY params the live checkout
// already honors (tier/plan, billing, path, productId, code/promo, step,
// source). The order-bump ids reuse the real Product slugs from
// `checkout-addons.ts`, so a buyer who clicks a cross-sell lands on the
// matching tier+path checkout where that path's order-bump is offered in-flow.
// We do NOT touch the checkout routes.
// ---------------------------------------------------------------------------

import {
  ADDONS_BY_PATH,
  UNIVERSAL_ADDONS,
  type OrderBumpProduct,
} from "@/components/checkout/checkout-addons";
import { localePathPrefix } from "@/i18n/config";

// --- Segments --------------------------------------------------------------

/**
 * Viewer commerce segment, derived from the live entitlement contract
 * (`/api/me`). `basic` tier comes only from the FiveM Starterkit Discord role,
 * so it is its own segment with a tailored upgrade path. Everything not a paid
 * member and not a Starterkit holder is treated as `free`.
 */
export type StoreSegment = "member" | "starterkit" | "free";

export interface MeSummary {
  /** Ladder tier from the resolver: none | oneToOne | basic | builder | elite | enterprise. */
  tier?: string | null;
  /** True for paid memberships (builder/elite/enterprise). */
  isMember?: boolean | null;
}

/**
 * Resolve the store segment from a `/api/me` payload. Paid members win first;
 * a FiveM Starterkit holder (tier === "basic") is its own segment; anyone else
 * (free / 1:1-only / unauthenticated) is `free`.
 */
export function resolveSegment(me: MeSummary | null | undefined): StoreSegment {
  if (!me) return "free";
  if (me.isMember) return "member";
  if (me.tier === "basic") return "starterkit";
  return "free";
}

// --- Checkout deep-links ---------------------------------------------------

/** Checkout path segment used to target the right order-bump in-flow. */
export type CheckoutPath = "server_owner" | "developer";

/** Map a normalized user path to the checkout path (developer | server_owner). */
export function toCheckoutPath(userPath?: string | null): CheckoutPath {
  return userPath === "developer" ? "developer" : "server_owner";
}

interface MembershipLinkOptions {
  tier?: "pro" | "elite";
  billing?: "monthly" | "yearly";
  path?: CheckoutPath;
}

/** Locale-prefixed membership checkout link, source-tagged as the store. */
export function membershipCheckoutHref(
  locale: string,
  { tier = "pro", billing = "yearly", path = "server_owner" }: MembershipLinkOptions = {},
): string {
  return `${localePathPrefix(locale)}/checkout?tier=${tier}&billing=${billing}&path=${path}&step=1&source=store`;
}

/**
 * Order-bump cross-sell link. The bump ids ARE real Product slugs, so we send
 * the buyer to a tier+path checkout where the matching path order-bump renders
 * in the flow. Universal bumps (e.g. the 3 calls) ride the same flow.
 */
export function crossSellCheckoutHref(
  locale: string,
  path: CheckoutPath,
): string {
  return `${localePathPrefix(locale)}/checkout?tier=elite&billing=yearly&path=${path}&step=1&source=store-crosssell`;
}

// --- Per-segment hero ------------------------------------------------------

export interface SegmentHero {
  eyebrow: string;
  title: string;
  subtitle: string;
  /** Primary CTA label + relative href (NOT yet localized; caller localizes). */
  ctaLabel: string;
  ctaHref: (locale: string, path: CheckoutPath) => string;
  /** Optional secondary CTA (e.g. browse the catalog). */
  secondaryLabel?: string;
}

export const HERO_BY_SEGMENT: Record<StoreSegment, SegmentHero> = {
  member: {
    eyebrow: "Member store",
    title: "Power up your build",
    subtitle:
      "You already have the system. Stack curated bundles and one-time power-ups on top of your plan.",
    // ONE primary CTA for a member: bundle/power-up led. The "see member
    // services" link was removed here because it duplicated the services entry
    // at the foot of the page.
    ctaLabel: "Browse power-ups",
    ctaHref: (locale) => `${localePathPrefix(locale)}/store#powerups`,
  },
  starterkit: {
    eyebrow: "Starterkit store",
    title: "Go from kit to full build",
    subtitle:
      "You started with the Starterkit. Step up to a membership for the full library, tools, and weekly help. 15% off your first plan applies at checkout.",
    ctaLabel: "Upgrade my plan",
    ctaHref: (locale, path) => membershipCheckoutHref(locale, { path }),
    secondaryLabel: "Browse one-time power-ups",
  },
  free: {
    eyebrow: "Store",
    title: "Build a FiveM server players stay on",
    subtitle:
      "Guides, kits, and live help from the team behind 60,000+ Quasar Store scripts. Start with one win, or join the full system. 15% off your first plan applies at checkout.",
    ctaLabel: "Start a membership",
    ctaHref: (locale, path) => membershipCheckoutHref(locale, { path }),
    secondaryLabel: "Browse one-time power-ups",
  },
};

// --- In-store cross-sell (reuse the checkout order-bumps) ------------------

export interface CrossSellOffer {
  id: string;
  title: string;
  description: string;
  /** Display price, USD minor units (the charge is resolved server-side). */
  priceCents: number;
  /** Strike-through "worth" price, USD minor units, when sold separately. */
  worthCents?: number;
  icon?: OrderBumpProduct["icon"];
  /** Path this bump targets, so the link lands on the right checkout flow. */
  path: CheckoutPath;
  /** Short reason this is a good add-on, varies by segment. */
  hook: string;
}

/**
 * Build the in-store cross-sell offers from the EXISTING checkout add-ons:
 * the path-specific order-bump (Server Launch Kit / Script Builder Kit) plus
 * the universal 3-call bundle. We do not invent new SKUs.
 */
export function crossSellOffers(
  segment: StoreSegment,
  checkoutPath: CheckoutPath,
): CrossSellOffer[] {
  const pathBump = ADDONS_BY_PATH[checkoutPath]?.[0] ?? ADDONS_BY_PATH.server_owner[0];
  const calls = UNIVERSAL_ADDONS[0];

  const hook =
    segment === "member"
      ? "Add it to your next checkout in one tap."
      : "Pin it to your plan at checkout.";

  const offers: CrossSellOffer[] = [];
  if (pathBump) {
    offers.push({
      id: pathBump.id,
      title: pathBump.title,
      description: pathBump.description,
      priceCents: pathBump.price,
      worthCents: pathBump.worthCents,
      icon: pathBump.icon,
      path: checkoutPath,
      hook,
    });
  }
  if (calls) {
    offers.push({
      id: calls.id,
      title: calls.title,
      description: calls.description,
      priceCents: calls.price,
      worthCents: calls.worthCents,
      icon: calls.icon,
      path: checkoutPath,
      hook: "Bring your server or script. We map the build live.",
    });
  }
  return offers;
}

// --- Curated multi-product bundles (hero AOV drivers) ----------------------

export interface BundleItem {
  label: string;
  /** USD minor units, the "if bought alone" value of this line. */
  worthCents: number;
}

export interface StoreBundle {
  id: string;
  title: string;
  /** One-line outcome. */
  tagline: string;
  /** Who this bundle is aimed at. */
  path: CheckoutPath;
  items: BundleItem[];
  /** Bundle price, USD minor units. */
  priceCents: number;
  /** Total à-la-carte value, USD minor units (sum of item worths). */
  worthCents: number;
  /** True for the single most-recommended bundle (one featured treatment). */
  featured?: boolean;
}

/**
 * Curated bundles that stack a guide + a script/server kit + a strategy call at
 * one price. Item worths and bundle prices are drawn from the real add-on
 * "worthCents" so the math is honest. These are AOV drivers shown as their own
 * row above the one-time power-ups.
 */
export const STORE_BUNDLES: StoreBundle[] = [
  {
    id: "server-owner-launch-bundle",
    title: "Server Launch Bundle",
    tagline: "Everything to take a server live this weekend, plus a call to pressure-test it.",
    path: "server_owner",
    items: [
      { label: "Server Launch Kit (txAdmin profile, server.cfg, DB templates)", worthCents: 14900 },
      { label: "Run-a-server track + production checklist", worthCents: 9900 },
      { label: "1 strategy call with the Quasar team", worthCents: 15000 },
    ],
    worthCents: 39800,
    priceCents: 19900,
    featured: true,
  },
  {
    id: "developer-ship-bundle",
    title: "Script Ship Bundle",
    tagline: "Ship and list your first paid script, with the system behind 60,000+ scripts sold.",
    path: "developer",
    items: [
      { label: "Script Builder Kit (Lua starter + 12 resource templates)", worthCents: 14900 },
      { label: "Tebex script-selling blueprint", worthCents: 9900 },
      { label: "1 code-review call with the Quasar devs", worthCents: 15000 },
    ],
    worthCents: 39800,
    priceCents: 19900,
  },
];

/** Bundles relevant to a checkout path, featured first. */
export function bundlesForPath(checkoutPath: CheckoutPath): StoreBundle[] {
  return [...STORE_BUNDLES].sort((a, b) => {
    const aMatch = a.path === checkoutPath ? 0 : 1;
    const bMatch = b.path === checkoutPath ? 0 : 1;
    if (aMatch !== bMatch) return aMatch - bMatch;
    return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
  });
}

/** Savings on a bundle, USD minor units. Never negative. */
export function bundleSavingsCents(bundle: StoreBundle): number {
  return Math.max(0, bundle.worthCents - bundle.priceCents);
}

// --- Time-gated member upgrade offer ---------------------------------------
//
// For an EXISTING member the store replaces the public tier grid with a single
// upgrade offer to the next-best tier:
//   • within MEMBER_UPGRADE_WINDOW_DAYS of their membership start → pay only the
//     price difference (early-upgrade proration, charged on their live sub via
//     /api/billing/tier-upgrade — the server stays the money source of truth).
//   • after the window → the next tier at MEMBER_UPGRADE_LATE_DISCOUNT off, sent
//     through normal checkout with the discount as a deep-link param.
// Enterprise is excluded (it sells dev hours, not a ladder tier), so the only
// upgrade edges are pro→elite and (membership) elite→enterprise is NOT offered.

/** Early-upgrade window, in days, measured from the membership start. */
export const MEMBER_UPGRADE_WINDOW_DAYS = 14;
/** Discount applied to the next tier once the early window has closed. */
export const MEMBER_UPGRADE_LATE_DISCOUNT = 0.2;

/** Upgradeable membership tiers, lowest → highest. Enterprise is excluded. */
const MEMBER_UPGRADE_LADDER = ["pro", "elite"] as const;
export type MemberTierSlug = (typeof MEMBER_UPGRADE_LADDER)[number];

/** The next tier up from a given slug, or null when already at the top. */
export function nextMemberTier(slug: string | null | undefined): MemberTierSlug | null {
  if (!slug) return null;
  const i = MEMBER_UPGRADE_LADDER.indexOf(slug as MemberTierSlug);
  if (i < 0 || i >= MEMBER_UPGRADE_LADDER.length - 1) return null;
  return MEMBER_UPGRADE_LADDER[i + 1];
}

/** Whole days elapsed since an ISO timestamp (never negative). */
export function daysSince(iso: string | null | undefined, now: number = Date.now()): number {
  if (!iso) return Number.POSITIVE_INFINITY;
  const start = new Date(iso).getTime();
  if (Number.isNaN(start)) return Number.POSITIVE_INFINITY;
  return Math.max(0, Math.floor((now - start) / 86_400_000));
}

export type MemberUpgradeKind = "difference" | "discount";

export interface MemberUpgradeInputs {
  /** Current membership tier slug (pro | elite | enterprise | ...). */
  currentSlug: string | null | undefined;
  /** Current tier price for the active interval, USD minor units. */
  currentPriceCents: number;
  /** Next tier price for the active interval, USD minor units. */
  nextPriceCents: number;
  /** ISO membership-start timestamp (subscription period start or lifetime purchase date). */
  startedAtIso: string | null | undefined;
  /** Now, injectable for tests. */
  now?: number;
}

export interface MemberUpgradeOffer {
  /** Slug of the tier we are offering to move up to. */
  nextSlug: MemberTierSlug;
  /** "difference" inside the window, "discount" after it. */
  kind: MemberUpgradeKind;
  /** Amount the member pays now, USD minor units. */
  payCents: number;
  /** Full sticker price of the next tier, USD minor units (for strike-through). */
  fullCents: number;
  /** Amount saved vs. paying full next-tier price, USD minor units. */
  saveCents: number;
  /** Days remaining in the early window (only meaningful when kind === "difference"). */
  daysLeftInWindow: number;
}

/**
 * Compute the single time-gated upgrade offer for an existing member, or null
 * when there is no next tier (already at the top of the ladder, or unknown
 * tier). Pure + deterministic so it is unit-testable; the store renders it and
 * the server confirms the real charge.
 */
export function computeMemberUpgradeOffer(
  inputs: MemberUpgradeInputs,
): MemberUpgradeOffer | null {
  const nextSlug = nextMemberTier(inputs.currentSlug);
  if (!nextSlug) return null;
  if (inputs.nextPriceCents <= 0 || inputs.currentPriceCents < 0) return null;

  const elapsed = daysSince(inputs.startedAtIso, inputs.now);
  const full = inputs.nextPriceCents;

  // Always the pay-only-the-difference proration offer (charged in place via
  // /api/billing/tier-upgrade). The old post-window "20% off via checkout" path
  // was a shown-not-charged bug: its deep-link (`offer=member20`) is never read
  // by checkout and no such coupon exists, so the member was charged full price
  // while the store showed a discount. Proration already credits the member's
  // paid time toward the higher tier at any point, so no separate late discount
  // is needed — and this removes the perverse "wait 14 days to save" incentive.
  const pay = Math.max(0, inputs.nextPriceCents - inputs.currentPriceCents);
  return {
    nextSlug,
    kind: "difference",
    payCents: pay,
    fullCents: full,
    saveCents: Math.max(0, full - pay),
    daysLeftInWindow: Math.max(0, MEMBER_UPGRADE_WINDOW_DAYS - elapsed),
  };
}

/** Late-discount percentage as a whole number for copy ("20% off"). */
export const MEMBER_UPGRADE_LATE_DISCOUNT_PCT = Math.round(
  MEMBER_UPGRADE_LATE_DISCOUNT * 100,
);

/**
 * Checkout deep-link for the late (post-window) discounted upgrade. Uses only
 * params the live checkout already honors (tier/billing/path/step/source +
 * promo as `code`). The early (difference) upgrade does NOT use this — it posts
 * to /api/billing/tier-upgrade for in-place proration.
 */
export function memberUpgradeCheckoutHref(
  locale: string,
  nextSlug: MemberTierSlug,
  billing: "monthly" | "yearly",
  path: CheckoutPath,
): string {
  const tier = nextSlug === "pro" ? "pro" : "elite";
  return `${localePathPrefix(locale)}/checkout?tier=${tier}&billing=${billing}&path=${path}&step=1&source=store-upgrade&offer=member20`;
}

// --- Pricing display -------------------------------------------------------

/** Format USD minor units as a clean dollar string ($49 / $49.50). */
export function formatUsd(cents: number): string {
  const dollars = cents / 100;
  return dollars % 1 === 0 ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

