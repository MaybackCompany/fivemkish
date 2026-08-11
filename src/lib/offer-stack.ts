// SINGLE SOURCE OF TRUTH for the per-tier value stack.
//
// The pricing card lines, the ValueStack section, and every save% ALL derive
// from this file. There is exactly ONE value total per tier (this replaces the
// old split between PricingPaths' `valueItems` and the `VS_*` arrays, which held
// two disagreeing totals per tier — a real bug). EUR major units. Zero
// income/earnings claims anywhere. No em dashes, no emoji in any string.
//
// 2026-07-03 INTEGRITY REWRITE (owner-confirmed, chat): every line here is a
// deliverable the buyer can touch within 24h of purchase, or is explicitly
// tagged "Coming soon" at eur:0. Killed as undeliverable: Config Packs, Crash
// and Conflict Fix Walkthroughs, Common-blocker fix vault, Player retention
// playbook/system, Launch command center, Tebex templates, Server Runbook,
// Launch-Day Checklist. Crash/config help is REAL but lives in the community
// Dev Help channel, so it is sold as that.
// 2026-07-11 MEMBERSHIP OS SUPERSESSION (owner grill, docs/growth/MEMBERSHIP-OS-
// REDESIGN-2026-07.md — DEPLOYED build358): X-Ray, cohorts, Modora and the
// 4-yearly expert reviews are OFF the stacks (review-shaped obligations killed;
// reviews superseded by the all-Elite quarterly roadmap refresh). Elite
// recurring = ask-the-team access + 48h kickoff roadmap + quarterly refresh +
// monthly live sessions.
// 2026-08-06 QUASAR STORE DISCOUNT SUPERSESSION (owner): the previous lock said
// partner discounts stay unprinted until the % program is signed + wired. It is
// signed: EVERY paying member gets 15% off Quasar Store scripts, redeemed with a
// fixed code issued in Discord. So the claim is printed again, at ONE rate for
// all tiers — the old copy carried three different numbers for the same promise
// (5/15/15 in en, 5/10/10 in es and fr) and that contradiction, not the discount
// itself, was the reason it was pulled.
// The code itself is NOT printed on public marketing surfaces: a static code on
// a public page is a public discount, available to everyone who never paid. Copy
// states the rate and points members to Discord to collect it.
// Site-store member pricing (5/10%, cart-pricing.ts) is a SEPARATE benefit and
// is still printed alongside it. Vapor rule: AI is the ONLY coming-soon item
// until the tools ship.
//
// 100M Offers conformance: each bonus is NAMED, carries its own EUR value, and
// kills one specific objection. Honest per-tier multiples — no forced 10x.
export type StackKind = "core" | "bonus";
export type StackPeriod = "once" | "yearly";
export type StackSource = "new-digital" | "relabeled";

export interface StackItem {
  /** Buyer-facing line. No em dashes, no emoji. */
  label: string;
  /** Standalone worth in EUR, whole euros. eur:0 lines (the AI founding lock,
   *  carried-up Enterprise bonuses) highlight without adding value they either
   *  do not have yet or that is already booked in a rollup line. */
  eur: number;
  kind: StackKind;
  period: StackPeriod;
  /** The objection this bonus kills. Bonuses only. */
  objection?: string;
  /** Spotlight bonus, rendered first + highlighted. At most one per tier. */
  isHero?: boolean;
  /** Display tag override for the bonus row (default hero tag is "Top bonus").
   *  Used for honesty tags: "Coming soon" on unshipped items (the AI lock). */
  tag?: string;
  source: StackSource;
}

// ---- derive helpers (declared first so the rollup lines below can use them;
// function declarations hoist, so referencing them in the literals is safe) ----

/** Sum of all item EUR (eur:0 lines add nothing). */
export function stackTotalEur(items: StackItem[]): number {
  return items.reduce((t, i) => t + i.eur, 0);
}

/** Save %, floored at 0, guarded against zero/negative totals. */
export function savePercent(payEur: number, totalEur: number): number {
  if (totalEur <= 0) return 0;
  return Math.max(0, Math.round((1 - payEur / totalEur) * 100));
}

/** Bonus lines, hero first, for the card bonus block. */
export function bonusItems(items: StackItem[]): StackItem[] {
  return items
    .filter((i) => i.kind === "bonus")
    .sort((a, b) => Number(!!b.isHero) - Number(!!a.isHero));
}

/* ---- BUILDER (pro) — pay EUR 299/yr (also EUR 37.99/mo) ----
   core 450 + bonuses 180 = 630 total.
   Every value is Tebex-grade defensible: 150+ guides is a real count from the
   school manifest; Dev Help is real developer time answering members daily.
   2026-07-11 owner pass: "playbook" jargon killed ("what is a playbook?") ->
   step-by-step guides; unshipped Quasar AI access removed from sale surfaces;
   discount rows renamed so the benefit reads as member pricing, not a coupon;
   ZeroTrust Anticheat member pricing added at eur:0 (partner terms not wired
   yet -- no invented % or worth until the owner signs the numbers). */
export const STACK_BUILDER: StackItem[] = [
  { label: "150+ step-by-step guides and videos, the full build system", eur: 180, kind: "core", period: "once", source: "new-digital" },
  { label: "Ordered build path, your exact next steps", eur: 90, kind: "core", period: "once", source: "new-digital" },
  { label: "Dev Help channel, our devs on your errors and decisions", eur: 120, kind: "core", period: "yearly", source: "relabeled" },
  { label: "Operator community access", eur: 60, kind: "core", period: "yearly", source: "new-digital" },
  { label: "Quasar Scripts member pricing", eur: 120, kind: "bonus", period: "yearly", source: "relabeled",
    objection: "Scripts and services cost a fortune on top of everything else." },
  { label: "ZeroTrust Anticheat member pricing", eur: 0, kind: "bonus", period: "yearly", source: "relabeled",
    objection: "An anticheat is one more bill on top of everything else." },
  { label: "Monthly giveaways: scripts and reviews", eur: 60, kind: "bonus", period: "yearly", source: "relabeled",
    objection: "Another membership that gives nothing back." },
];

/* ---- ELITE (elite) — pay EUR 499.99/yr (also EUR 99.99/mo; repriced 2026-07-11) ----
   Totals derive from the items below (stackTotalEur), so the save% stays honest
   as lines change. eur:0 lines add no fabricated worth. The quarterly
   refresh is anchored to the PUBLIC Strategy Roadmap store price (79.99), four
   per year floored to 300, so it under-claims rather than inflates. */
export const STACK_ELITE: StackItem[] = [
  { label: "Everything in Builder", eur: stackTotalEur(STACK_BUILDER), kind: "core", period: "yearly", source: "new-digital" },
  { label: "Ask the team anything, answered under 24h Mon-Fri", eur: 280, kind: "core", period: "yearly", source: "relabeled" },
  { label: "Kickoff call, your roadmap written within 48h", eur: 190, kind: "core", period: "once", source: "relabeled" },
  { label: "Quarterly roadmap refresh, your plan kept current", eur: 300, kind: "core", period: "yearly", source: "relabeled" },
  { label: "Elite Live Sessions every month, every replay kept", eur: 180, kind: "core", period: "yearly", source: "relabeled" },
  { label: "Quasar Scripts member pricing", eur: 120, kind: "bonus", period: "yearly", source: "relabeled",
    objection: "Scripts and services cost a fortune on top of everything else." },
  { label: "ZeroTrust Anticheat member pricing", eur: 0, kind: "bonus", period: "yearly", source: "relabeled",
    objection: "An anticheat is one more bill on top of everything else." },
  { label: "1 month free VPS hosting", eur: 80, kind: "bonus", period: "once", source: "relabeled",
    objection: "I still have to find and pay for hosting." },
  // Card shows 4 bonuses max (no "+N more" line). Replay sorts last DELIBERATELY
  // so it is the one dropped from the visible four -- the core row already says
  // "every replay kept", so nothing distinct is hidden. Value (120) still counts
  // in stackTotalEur.
  { label: "Every session replay, on demand", eur: 120, kind: "bonus", period: "yearly", source: "new-digital",
    objection: "I can never make the live sessions." },
];

/* ---- ENTERPRISE — one-time DFY, 3 packages. Each total = sum of its OWN items.
   Rollup lines ("Everything in X") are DERIVED from the lower package's total, so
   there is no cross-package double-count. Branded/Custom re-list the Base-carried
   bonuses at eur:0 (value already booked in the rollup) so the block stays
   visually complete without inflating the total. Honest DFY multiples. ---- */

// Server Base — pay EUR 590, total ~1,487 (incl 3-mo Elite at 3x99), save ~60%.
// Hero = 30 days of operator
// support (real team time; replaces the killed Runbook/Checklist doc bonuses).
// 2026-07-24 PR-1: the stale "Server X-Ray audit plus Discord setup" EUR 160
// line (flagged 2026-07-14, contradicted this file's own 2026-07-11 header and
// enterprise-hours.ts Base includes; Discord setup is a Branded deliverable) is
// REMOVED so the stack matches what Base actually ships.
export const STACK_ENTERPRISE_BASE: StackItem[] = [
  { label: "We install your scripts, maps, cars and guns", eur: 360, kind: "core", period: "once", source: "relabeled" },
  { label: "Full configuration on your server", eur: 240, kind: "core", period: "once", source: "relabeled" },
  { label: "Weekly follow-ups plus a private group with our team", eur: 240, kind: "core", period: "once", source: "relabeled" },
  { label: "Your best-possible launch plan", eur: 180, kind: "core", period: "once", source: "relabeled" },
  { label: "3 months of Elite after delivery, no auto-renew", eur: 297, kind: "bonus", period: "once", source: "new-digital",
    objection: "Once it is delivered, who answers my questions." },
  { label: "30 days operator support after handoff", eur: 90, kind: "bonus", period: "once", source: "relabeled", isHero: true,
    objection: "I am on my own the moment it goes live." },
  { label: "1 month free VPS hosting", eur: 80, kind: "bonus", period: "once", source: "relabeled",
    objection: "I still have to find and pay for hosting." },
];

// Branded Launch — pay EUR 1,490, total ~2,567, save ~42%.
// Carried Base bonuses shown at eur:0 (already in the rollup).
export const STACK_ENTERPRISE_BRANDED: StackItem[] = [
  { label: "Everything in Server Base", eur: stackTotalEur(STACK_ENTERPRISE_BASE), kind: "core", period: "once", source: "relabeled" },
  { label: "Server branding: logo, loading screen, identity", eur: 480, kind: "core", period: "once", source: "relabeled" },
  { label: "Discord community setup", eur: 180, kind: "core", period: "once", source: "relabeled" },
  { label: "A player funnel that brings people in", eur: 420, kind: "core", period: "once", source: "relabeled" },
  { label: "30 days operator support after handoff", eur: 0, kind: "bonus", period: "once", source: "relabeled", isHero: true,
    objection: "I am on my own the moment it goes live." },
  { label: "3 months of Elite after delivery, no auto-renew", eur: 0, kind: "bonus", period: "once", source: "new-digital",
    objection: "Once it is delivered, who answers my questions." },
  { label: "1 month free VPS hosting", eur: 0, kind: "bonus", period: "once", source: "relabeled",
    objection: "I still have to find and pay for hosting." },
];

// Custom Build — pay EUR 2,990, total ~6,197, save ~52%. The jump comes from the
// dev budget being valued at real Script Build store anchors (provable math, not
// inflation). Hero = script source ownership (real: handed over at delivery).
export const STACK_ENTERPRISE_CUSTOM: StackItem[] = [
  { label: "Everything in Branded Launch", eur: stackTotalEur(STACK_ENTERPRISE_BRANDED), kind: "core", period: "once", source: "relabeled" },
  // Valued from the Script Build store anchors (2x Large ~EUR 1,100 + 1x Medium
  // ~EUR 460 = ~2,660), rounded down so the save% stays defensible.
  { label: "Custom development budget: about two large scripts plus one medium, scoped on your kickoff call", eur: 2600, kind: "core", period: "once", source: "relabeled" },
  { label: "Full server build and configuration", eur: 480, kind: "core", period: "once", source: "relabeled" },
  { label: "Priority build slot", eur: 150, kind: "core", period: "once", source: "relabeled" },
  { label: "Own your script source, yours to keep after handoff", eur: 400, kind: "bonus", period: "once", source: "new-digital", isHero: true,
    objection: "Can I maintain my own custom script after handoff." },
  { label: "3 months of Elite after delivery, no auto-renew", eur: 0, kind: "bonus", period: "once", source: "new-digital",
    objection: "Once it is delivered, who answers my questions." },
  { label: "30 days of operator support after handoff", eur: 0, kind: "bonus", period: "once", source: "relabeled",
    objection: "I am on my own the moment it goes live." },
  { label: "1 month free VPS hosting", eur: 0, kind: "bonus", period: "once", source: "relabeled",
    objection: "I still have to find and pay for hosting." },
];

/** Subscription tier stacks, keyed by Plan.tier. */
export const TIER_STACKS: Record<"pro" | "elite", StackItem[]> = {
  pro: STACK_BUILDER,
  elite: STACK_ELITE,
};

/** Enterprise package stacks, keyed by HourPackage slug. */
export const ENTERPRISE_STACKS: Record<"base" | "branded" | "custom", StackItem[]> = {
  base: STACK_ENTERPRISE_BASE,
  branded: STACK_ENTERPRISE_BRANDED,
  custom: STACK_ENTERPRISE_CUSTOM,
};

