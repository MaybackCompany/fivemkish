// Shared data for the "How much does a FiveM server cost to launch" lead magnet.
// Pure data (no React / no lucide) so it can be imported by the client page,
// the API route, and the email template without pulling UI deps server-side.
//
// Honesty rules (project-locked):
//  - ZERO income/earnings claims. This tool prices COST only, never returns.
//  - Third-party figures are LABELED ESTIMATE RANGES (low-high). Our own prices
//    (Script Builds, memberships, Enterprise) are EXACT.
//  - No emoji, no em-dashes in any user-facing string.
//
// Every range below is a realistic low-high a new-to-mid FiveM owner would pay.
// Third-party ranges last verified 2026-07-12 (see docs/DECISIONS.md); refresh
// when they drift. Our prices come from enterprise-hours.ts / the Script Builds
// catalogue and must stay in sync with them.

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
// Third-party ranges verified 2026-07-12 (research-scout, 1 USD = 0.875 EUR,
// VAT excluded). Element Club: Argentum ~13 / Aurum ~22 / Platinum ~44 EUR/mo.
// Hosting: budget shared ~4 up to a solid 32-64 slot VPS ~44. Our Script Builds
// price (item 9) is EXACT. See docs/DECISIONS.md for the source list.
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
    getIt: "Buy on Quasar Store, or included when we build it for you.",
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
    getIt: "Built by the Quasar team, yours to keep.",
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
    tier: "Builder membership",
    price: "EUR 37.99/mo",
    blurb:
      "Learn to build it right with 150+ step-by-step guides, an ordered build path, and our devs on your errors. 15% off Quasar Store scripts.",
    ctaLabel: "See Builder",
    href: "/pricing",
  },
  {
    id: "guided",
    icon: "Users",
    name: "Get guided",
    tier: "Elite membership",
    price: "EUR 99.99/mo",
    blurb:
      "The team plans it with you. Kickoff roadmap in 48h, ask us anything answered under 24h, monthly live sessions. 15% off Quasar Store scripts.",
    ctaLabel: "Book a free call",
    href: "cal",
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

