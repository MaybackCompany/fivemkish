// Shared data for the retained "FiveM server cost" lead-capture workflow.
// Pure data (no React / no lucide) so it can be imported by the client page,
// the API route, and the email template without pulling UI deps server-side.
//
// Honesty rules (project-locked):
//  - ZERO income/earnings claims. This tool prices COST only, never returns.
//  - Legacy numeric assumptions remain internal inputs only. They are not
//    publishable until a dated source review is attached to the evidence ledger.
//  - No emoji, no em-dashes in any user-facing string.
//
// Do not render these legacy assumptions as current vendor pricing.

import { publicPlanFeatureSummary } from "@/lib/offer-pages";

export type CostPeriod = "once" | "monthly";

export interface CostItem {
  /** 1-based id; also the value stored in the lead's `items` array. */
  id: number;
  /** Lucide icon name, mapped to a component in the client. */
  icon: string;
  /** Short piece name. */
  name: string;
  /** One-line "what it is", makes the estimate legible. No hype. */
  note: string;
  /** Low estimate, whole EUR. */
  lowEur: number;
  /** High estimate, whole EUR. */
  highEur: number;
  period: CostPeriod;
  /** Default-on. The pieces almost every server needs to go live. */
  essential: boolean;
  /** Where you actually get this piece (buyer-facing, one line). */
  getIt: string;
}

// ---- COST ITEMS ---------------------------------------------------------
// The low/high fields are retained only for compatibility with the archived
// calculator contract. Public output must fail closed until provenance exists.
export const COST_ITEMS: readonly CostItem[] = [
  {
    id: 1,
    icon: "Boxes",
    name: "Core scripts",
    note: "Jobs, police, gangs, housing, inventory. The systems that make a city playable.",
    lowEur: 100,
    highEur: 350,
    period: "once",
    essential: true,
    getIt: "Compare current vendors and confirm license and support terms.",
  },
  {
    id: 2,
    icon: "Shirt",
    name: "Clothing and EUP",
    note: "Custom outfits and uniforms so your server does not look stock.",
    lowEur: 10,
    highEur: 40,
    period: "once",
    essential: false,
    getIt: "Buy a pack, or we source and install it.",
  },
  {
    id: 3,
    icon: "Building2",
    name: "MLO interiors",
    note: "Custom building interiors: clubs, stations, shops players can walk into.",
    lowEur: 15,
    highEur: 80,
    period: "once",
    essential: false,
    getIt: "Buy per interior, or we fit them to your map.",
  },
  {
    id: 4,
    icon: "Car",
    name: "Custom vehicles",
    note: "Add-on cars and emergency vehicles beyond the base game.",
    lowEur: 15,
    highEur: 50,
    period: "once",
    essential: false,
    getIt: "Buy per pack, or we handle the vehicle setup.",
  },
  {
    id: 5,
    icon: "KeyRound",
    name: "FiveM Element Club",
    note: "Cfx.re tier for higher player slots and custom asset streaming.",
    lowEur: 13,
    highEur: 44,
    period: "monthly",
    essential: true,
    getIt: "Paid to Cfx.re. We advise the right tier on your call.",
  },
  {
    id: 6,
    icon: "Server",
    name: "Hosting (VPS)",
    note: "The machine your server runs on. Budget shared box up to a real VPS.",
    lowEur: 5,
    highEur: 45,
    period: "monthly",
    essential: true,
    getIt: "Your host, or we provision it for you.",
  },
  {
    id: 7,
    icon: "Globe",
    name: "Website",
    note: "A home for rules, applications, and your store.",
    lowEur: 0,
    highEur: 40,
    period: "monthly",
    essential: false,
    getIt: "Self-host free, use fragmentor.io for easy, or we build a custom one.",
  },
  {
    id: 8,
    icon: "MessageSquare",
    name: "Discord",
    note: "Your community hub. Free to run; boosts are optional.",
    lowEur: 0,
    highEur: 15,
    period: "monthly",
    essential: false,
    getIt: "Free to set up, or we build and structure it for you.",
  },
  {
    id: 9,
    icon: "Code2",
    name: "Custom scripts",
    note: "A feature only your server has, built from scratch. Priced from our Script Builds.",
    lowEur: 200,
    highEur: 1200,
    period: "once",
    essential: false,
    getIt: "Custom work scoped through FiveMCoach, with source ownership defined in writing.",
  },
] as const;

// ---- BUILD PATHS (who does the work) ------------------------------------
// The one-time/monthly piece totals answer "what it costs". These answer
// "who builds it", and route to the matching Quasar offer.
export interface BuildPath {
  id: "diy" | "guided" | "dfy";
  icon: string;
  /** Path name (verb-first). */
  name: string;
  /** Which Quasar offer this maps to. */
  tier: string;
  /** Exact price label. */
  price: string;
  /** One honest line on what you get. No income claims. */
  blurb: string;
  /** CTA label + in-app href (locale is prefixed by the client). */
  ctaLabel: string;
  href: string;
}

export const BUILD_PATHS: readonly BuildPath[] = [
  {
    id: "diy",
    icon: "GraduationCap",
    name: "Do it yourself",
    tier: "Membership",
    price: "€49/month or €399/year",
    blurb: `${publicPlanFeatureSummary("membership", 5)} while you do the work.`,
    ctaLabel: "See Membership",
    href: "/plans/membership",
  },
  {
    id: "guided",
    icon: "Users",
    name: "Get guided",
    tier: "VIP",
    price: "€199/month or €1,669/year",
    blurb:
      "Add private onboarding, a personal roadmap, two mentorship calls per month, recurring reviews, and priority guidance.",
    ctaLabel: "See VIP",
    href: "/plans/vip",
  },
  {
    id: "dfy",
    icon: "Rocket",
    name: "Done for you",
    tier: "Enterprise",
    price: "from EUR 590",
    blurb:
      "We install, configure, and launch it. One payment, no subscription, and we work until the agreed build is delivered. You focus on running the server.",
    ctaLabel: "See done-for-you",
    href: "/services",
  },
] as const;

export interface CostTotals {
  onceLow: number;
  onceHigh: number;
  monthlyLow: number;
  monthlyHigh: number;
}

/** Sum the selected items into one-time and monthly low-high totals. */
export function totalsFor(selectedIds: readonly number[]): CostTotals {
  const set = new Set(selectedIds);
  return COST_ITEMS.reduce<CostTotals>(
    (t, item) => {
      if (!set.has(item.id)) return t;
      if (item.period === "once") {
        return { ...t, onceLow: t.onceLow + item.lowEur, onceHigh: t.onceHigh + item.highEur };
      }
      return { ...t, monthlyLow: t.monthlyLow + item.lowEur, monthlyHigh: t.monthlyHigh + item.highEur };
    },
    { onceLow: 0, onceHigh: 0, monthlyLow: 0, monthlyHigh: 0 },
  );
}

/** Default selection: the essential pieces, pre-checked. */
export const DEFAULT_SELECTION: readonly number[] = COST_ITEMS.filter((i) => i.essential).map((i) => i.id);

/** Look up a cost item by id. */
export function costItemById(id: number): CostItem | undefined {
  return COST_ITEMS.find((i) => i.id === id);
}

/** Stable slug used as the lead's `leadMagnet` value + analytics id. */
export const SERVER_COST_MAGNET_SLUG = "fivem-server-cost";
