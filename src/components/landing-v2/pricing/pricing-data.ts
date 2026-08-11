import type * as React from "react";
import {
  BookOpen,
  Building2,
  Clock,
  Code2,
  Database,
  FileCode,
  Headset,
  MessageSquare,
  Package,
  Gift,
  Map,
  Percent,
  RefreshCw,
  ServerCog,
  ShieldCheck,
  Store,
  UserRound,
  Users,
  Video,
  Wrench,
  XCircle,
} from "lucide-react";

/* ---------------------------------------------------------------------------
   Pricing section structure and iconography.

   Ported 2026-07-26 from MaybackCompany/pricing. Two deliberate differences
   from upstream:

   1. NO STRINGS HERE. Upstream keeps the copy in this file; this project ships
      en/es/fr through next-intl, so every row carries a message KEY and the
      component resolves it. Editing copy means editing src/messages/*.json.
   2. NO PRICES HERE. Upstream hardcodes USD figures. Every amount on this
      surface derives from resolvePrice (ADR 0002) so the shown price is the
      charged price in all four currencies, and src/__tests__/no-price-literals
      keeps it that way.

   Copy formula it was written to, kept for whoever edits the messages next:
   quantifier + specific noun + enumerated specifics; Whop rhythm, fragments of
   4 to 15 words, sentence case. Every line answers "how much" or "what
   exactly". No line may promise something we cannot deliver every month.
--------------------------------------------------------------------------- */

/** Any 24-grid icon: lucide's components and our own marks both satisfy this,
    so the two mix in one list without casting. */
export type FcIcon = React.ComponentType<{ className?: string }>;

/** Our canonical plan ids, unchanged — checkout, entitlements and the message
    catalogue are all keyed on these. */
export type FcPlanId = "learn" | "build" | "scale";
export type FcTierKey = "pro" | "elite" | "enterprise";

export interface FcFeature {
  icon: FcIcon;
  /** Key under pricingPaths.fc.plans.<planId>.features */
  key: string;
  /** false renders the muted "you do not get this" row. */
  included: boolean;
}

export interface FcChip {
  icon: FcIcon;
  /** Key under pricingPaths.fc.plans.<planId>.chips */
  key: string;
  /** The one chip that states who does the work. */
  primary?: boolean;
}

export interface FcIncludedRow {
  icon: FcIcon;
  /** Key under pricingPaths.fc.included */
  key: string;
  /** Key under pricingPaths.fc.badges */
  badgeKey: string;
  tone: "yes" | "soft" | "none";
}

/** One Enterprise scope stop. Prices come from resolveEnterprisePackage by
    slug, never from this file. */
export interface FcScope {
  slug: "base" | "branded" | "custom";
  /** Key under pricingPaths.fc.scopes */
  key: string;
}

/** Buyer goal. Same vocabulary as @/lib/hero-path, so the toggle can write it
    straight through to checkout as `path`. */
export type FcAudience = "owners" | "devs";

export interface FcTier {
  id: FcPlanId;
  tier: FcTierKey;
  featured?: boolean;
  /** Enterprise only: the price follows the selected scope. */
  scopes?: readonly FcScope[];
  chips: readonly FcChip[];
  features: readonly FcFeature[];
  /** Developer-audience overrides. Only the rows that actually differ are
      listed; anything absent falls back to the owner row above, so the two
      audiences cannot drift apart on the lines they share. */
  chipsDev?: readonly FcChip[];
  featuresDev?: readonly FcFeature[];
  included: readonly FcIncludedRow[];
}

/**
 * Two separate benefits, deliberately shown as two rows:
 *
 *  - Quasar Store scripts: a flat 15% for EVERY paying tier, redeemed with a
 *    code issued in Discord. One rate, passed to no parameter, because the old
 *    per-tier version is exactly what broke — en printed 5/15/15 while es and
 *    fr printed 5/10/10, three numbers for one promise (owner confirmed 15%
 *    for all paying members, 2026-08-06; see src/lib/offer-stack.ts).
 *  - Member pricing on OUR store: genuinely per-tier, so the badge key is
 *    passed in, and it must stay in step with MEMBER_RATES in
 *    src/lib/cart-pricing.ts, which is what the cart actually applies.
 */
const storeRows = (services: string): FcIncludedRow[] => [
  { icon: Percent, key: "quasarScripts", badgeKey: "off15", tone: "soft" },
  { icon: Store, key: "memberStore", badgeKey: services, tone: "soft" },
];

export const FC_SCOPES: readonly FcScope[] = [
  { slug: "base", key: "base" },
  { slug: "branded", key: "branded" },
  { slug: "custom", key: "custom" },
];

export const FC_TIERS: readonly FcTier[] = [
  {
    id: "learn",
    tier: "pro",
    chips: [
      { icon: UserRound, key: "youBuild", primary: true },
      { icon: Clock, key: "replies48" },
    ],
    features: [
      { icon: BookOpen, key: "guides", included: true },
      { icon: Database, key: "coreSetup", included: true },
      { icon: Package, key: "cityContent", included: true },
      { icon: MessageSquare, key: "devHelp", included: true },
      { icon: XCircle, key: "noPlan", included: false },
    ],
    chipsDev: [
      { icon: UserRound, key: "youShip", primary: true },
      { icon: Clock, key: "replies48" },
      { icon: Store, key: "firstListing" },
    ],
    featuresDev: [
      { icon: Code2, key: "exportsConfig", included: true },
      { icon: Store, key: "tebexListing", included: true },
      { icon: BookOpen, key: "guides", included: true },
      { icon: MessageSquare, key: "devHelp", included: true },
      { icon: XCircle, key: "noCodeReview", included: false },
    ],
    included: [
      ...storeRows("off5"),
      { icon: Gift, key: "giveaway", badgeKey: "entered", tone: "yes" },
    ],
  },
  {
    id: "build",
    tier: "elite",
    featured: true,
    chips: [
      { icon: Map, key: "wePlan", primary: true },
      { icon: Clock, key: "replies24" },
    ],
    features: [
      /* The 1:1 (owner 2026-07-26). Deliberately the ONBOARDING call, once, not
         a recurring 1:1 — recurring mentoring is sold in the store and the
         2026-07-03 lock keeps it there. This renames a call we already run
         rather than adding a deliverable we would owe every member monthly. */
      { icon: UserRound, key: "onboarding1to1", included: true },
      { icon: MessageSquare, key: "under24h", included: true },
      { icon: Video, key: "liveSession", included: true },
      { icon: RefreshCw, key: "roadmapRefresh", included: true },
      { icon: XCircle, key: "youStillBuild", included: false },
    ],
    chipsDev: [
      { icon: Code2, key: "weReview", primary: true },
      { icon: Clock, key: "replies24" },
      { icon: Store, key: "shipFaster" },
    ],
    featuresDev: [
      { icon: UserRound, key: "onboarding1to1", included: true },
      { icon: FileCode, key: "codeReview", included: true },
      { icon: MessageSquare, key: "under24h", included: true },
      { icon: RefreshCw, key: "roadmapRefresh", included: true },
      { icon: XCircle, key: "youStillCode", included: false },
    ],
    included: [
      ...storeRows("off10"),
      { icon: Gift, key: "giveaway", badgeKey: "entered", tone: "yes" },
    ],
  },
  {
    id: "scale",
    tier: "enterprise",
    scopes: FC_SCOPES,
    chips: [
      { icon: Wrench, key: "weBuild", primary: true },
      { icon: RefreshCw, key: "revisions3" },
    ],
    features: [
      { icon: ServerCog, key: "installTest", included: true },
      { icon: Users, key: "namedDev", included: true },
      { icon: MessageSquare, key: "weeklyFollowups", included: true },
      { icon: Headset, key: "support30", included: true },
      /* Replaced at render time by the selected scope's deliverable, so the
         feature block keeps the same height across all three cards. */
      { icon: Building2, key: "scopePlaceholder", included: true },
    ],
    /* Enterprise keeps the owner framing in both audiences: it is a
       done-for-you build either way, so only the middle row changes to name
       what a developer actually receives. */
    featuresDev: [
      { icon: ServerCog, key: "installTest", included: true },
      { icon: FileCode, key: "sourceYours", included: true },
      { icon: MessageSquare, key: "weeklyFollowups", included: true },
      { icon: Headset, key: "support30", included: true },
      { icon: Building2, key: "scopePlaceholder", included: true },
    ],
    included: [
      ...storeRows("off10"),
      { icon: ShieldCheck, key: "anticheat", badgeKey: "included", tone: "yes" },
    ],
  },
];

/** Billing periods, in increasing commitment — the order the slider walks. */
export const FC_PERIODS = [
  { value: "monthly" as const, key: "monthly" },
  { value: "yearly" as const, key: "yearly" },
  { value: "lifetime" as const, key: "lifetime" },
];

export type FcPeriod = (typeof FC_PERIODS)[number]["value"];

