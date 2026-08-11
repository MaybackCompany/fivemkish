// ─── Mystery-wheel prize metadata (non-secret) ───────────────────────────────
// Shared by the client wheel (rendering) and the server route (rolling + minting).
//
// SECURITY: this module holds ONLY non-secret display data — labels, the visible
// percentages, colors, and pick weights. It deliberately carries NO promo codes.
// The real Stripe codes are minted per-win, server-side, in /api/wheel/claim and
// are never shipped to the browser. Coupon ids also live only in that route.
//
// This is why importing this file into a "use client" component is safe: nothing
// here leaks via View-Source, the JS bundle, or the RSC payload.

export type WheelPrizeKind = "discount" | "guide";

export interface WheelPrize {
  id: string;
  short: string;
  label: string;
  detail: string;
  kind: WheelPrizeKind;
  weight: number;
  color: string;
}

// Colors: on-brand, not casino. A two-tone electric-blue pinwheel (the brand
// accent, #0091FF) alternates deep navy and bright blue for rhythm; the guide
// slice is a muted slate so it reads as "not a discount"; and the single 100%
// jackpot wedge is the lone gold accent. Tones tuned so adjacent slices read distinct.
const BLUE_DEEP = "oklch(0.40 0.13 256)";
const BLUE_BRIGHT = "oklch(0.63 0.17 256)";
const GUIDE_SLATE = "oklch(0.46 0.07 250)";
const JACKPOT_GOLD = "oklch(0.80 0.145 88)";

// Weighted to PRIORITIZE discounts over guides. The wheel is ROLLED SERVER-SIDE
// (see /api/wheel/claim) using these weights, so the outcome cannot be forced by
// a crafted client request. 30%/80% stay hyper-rare; 100% is the rare jackpot.
export const WHEEL_PRIZES: WheelPrize[] = [
  {
    id: "server-guide",
    short: "Guide",
    label: "Server launch guide",
    detail:
      "Framework, hosting, Discord, scripts, and the exact launch order. Go live without the guesswork.",
    kind: "guide",
    weight: 14,
    color: GUIDE_SLATE,
  },
  {
    id: "qa10",
    short: "10%",
    label: "10% Academy bonus",
    detail: "A solid checkout boost for making your first move now.",
    kind: "discount",
    weight: 30,
    color: BLUE_BRIGHT,
  },
  {
    id: "qa15",
    short: "15%",
    label: "15% Academy bonus",
    detail: "A strong bonus for builders ready to commit to a plan.",
    kind: "discount",
    weight: 20,
    color: BLUE_DEEP,
  },
  {
    id: "qa20",
    short: "20%",
    label: "20% Academy bonus",
    detail: "The top realistic roll. Our biggest everyday checkout bonus.",
    kind: "discount",
    weight: 10,
    color: BLUE_BRIGHT,
  },
  {
    id: "qa30",
    short: "30%",
    label: "30% rare bonus",
    detail: "A rare launch-window boost. Almost nobody lands this one.",
    kind: "discount",
    weight: 0.00001,
    color: BLUE_DEEP,
  },
  {
    id: "qa80",
    short: "80%",
    label: "80% mythic bonus",
    detail:
      "The mythic roll. The odds are basically zero. If it lands, it is really your lucky day.",
    kind: "discount",
    weight: 0.00001,
    color: BLUE_BRIGHT,
  },
  {
    id: "qa100",
    short: "100%",
    label: "100% jackpot, your plan, on us",
    detail:
      "The real jackpot. Rare, but people do land it. Your first plan, completely free. Limited number available.",
    kind: "discount",
    weight: 0.5,
    color: JACKPOT_GOLD,
  },
];

// Weighted random pick. Called SERVER-SIDE only (uses Math.random on the server
// where the client can't influence it). Total weight is derived, never hardcoded.
export function pickWeightedPrize(): WheelPrize {
  const total = WHEEL_PRIZES.reduce((sum, prize) => sum + prize.weight, 0);
  let cursor = Math.random() * total;
  for (const prize of WHEEL_PRIZES) {
    cursor -= prize.weight;
    if (cursor <= 0) return prize;
  }
  return WHEEL_PRIZES[0];
}

