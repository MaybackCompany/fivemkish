/* ===== Data: paths, diagnostics, pricing, faq, proof ===== */

export const PATHS = [
  {
    id: "builder",
    label: "Builder",
    tagline: "Build paths, templates, beginner roadmap.",
    desc: "For builders who want clear structure before spending money on scripts.",
    bullets: ["Build paths + walkthroughs", "Server templates", "Beginner roadmap", "Community guidance"],
    fit: "Solo builder · starter plan",
    color: "cyan",
  },
  {
    id: "elite",
    label: "Elite",
    tagline: "Roadmap, audits, stack guidance, reviews.",
    desc: "For server owners who want a written roadmap PDF + stack audit and someone who has seen the mistakes before.",
    bullets: ["Personalized roadmap", "Stack recommendations", "Setup reviews", "Launch planning"],
    fit: "Serious server owner · operator access",
    color: "orange",
    recommended: true,
  },
  {
    id: "enterprise",
    label: "Enterprise",
    tagline: "Consulting, monetization, dev workflows.",
    desc: "For serious projects that need a Discord review lane + strategy call and scoped implementation hours + Server X-Ray review.",
    bullets: ["Advanced consulting", "Monetization systems", "Dev workflow", "Hands-on execution"],
    fit: "Operator-led · team work",
    color: "orange",
  },
] as const;

export const DIAGNOSTICS = [
  { id: "economy",      label: "Economy Balance",     value: 28, status: "danger" as const,  note: "Needs structure" },
  { id: "stack",        label: "Stack Compatibility", value: 42, status: "warn"   as const,  note: "Conflicting resources" },
  { id: "optimization", label: "Optimization",        value: 22, status: "danger" as const,  note: "High risk" },
  { id: "retention",    label: "Retention Systems",   value: 36, status: "warn"   as const,  note: "Weak loop" },
  { id: "monetization", label: "Monetization",        value: 18, status: "danger" as const,  note: "Not ready" },
  { id: "launch",       label: "Launch Readiness",    value: 51, status: "warn"   as const,  note: "Plan incomplete" },
] as const;

export const FAILURES = [
  "Random script stacking",
  "Broken economy",
  "Bad framework choice",
  "No player onboarding",
  "Unoptimized resources",
  "No Tebex structure",
  "No retention loop",
  "No dev workflow",
] as const;

export const SYSTEM_CARDS = [
  { id: "roadmap",      icon: "Map",      title: "Roadmap",      body: "We map your server direction, framework, stack, and priorities, before you spend on scripts." },
  { id: "learning",     icon: "Book",     title: "Build paths",     body: "Step-by-step build paths, templates, and implementation guidance you can actually follow." },
  { id: "guidance",     icon: "Headset",  title: "Guidance",     body: "Support, audits, and decision-making help when you hit the next wall." },
  { id: "execution",    icon: "Wrench",   title: "Execution",    body: "Higher plans get implementation help and dev workflow setup, not just advice." },
  { id: "monetization", icon: "Coin",     title: "Monetization", body: "Tebex strategy, pricing, perks, retention, and player value, without the slot-machine vibe." },
  { id: "optimization", icon: "Gauge",    title: "Optimization", body: "Performance, resource cleanup, compatibility, and scaling for real player counts." },
] as const;

export const STACK_QUESTIONS = [
  { id: "type",      label: "What are you building?",            options: ["Serious RP", "Economy RP", "Gang RP", "Text RP", "Beginner server", "High realism"] },
  { id: "framework", label: "Choose your framework",             options: ["QBCore", "Qbox", "ESX", "Not sure yet"] },
  { id: "problem",   label: "What is your current problem?",     options: ["No roadmap", "Broken scripts", "Bad performance", "No players", "Need monetization", "Need dev help"] },
] as const;

export const ROADMAP_ITEMS = [
  { label: "Framework audit",          ms: 0 },
  { label: "Economy structure",        ms: 120 },
  { label: "Stack compatibility",      ms: 240 },
  { label: "Launch checklist",         ms: 360 },
  { label: "Monetization plan",        ms: 480 },
  { label: "Optimization priorities",  ms: 600 },
] as const;

export const ONBOARDING = [
  { n: "01", title: "Diagnose", body: "We review your goal, framework, stack, and current server state." },
  { n: "02", title: "Plan",     body: "You get a roadmap, priorities, and recommended next steps." },
  { n: "03", title: "Build",    body: "Follow your build path with support, reviews, and guidance based on your plan." },
  { n: "04", title: "Launch",   body: "Improve performance, monetization, retention, and community systems." },
] as const;

export const MICRO_PROOF = [
  { quote: "Stop wasting money on incompatible scripts.",   label: "Stack fixed" },
  { quote: "Understand what your server actually needs.",   label: "Roadmap clarity" },
  { quote: "Launch with less chaos.",                       label: "Structured build" },
  { quote: "Trade random tutorials for a written roadmap PDF + stack audit.",       label: "Guided execution" },
  { quote: "Cut server hitches before beta.",               label: "Performance" },
  { quote: "Make your Tebex page actually convert.",        label: "Monetization" },
] as const;

/* Canonical guarantee, single source of truth (locked by founder; Elite scope
   reworded 2026-07-24 per PR-1 founder decision: Elite = guidance commitments,
   never open-ended execution; Enterprise keeps the delivery promise).
   Rendered VERBATIM everywhere a guarantee appears: landing pricing card,
   checkout summary seal, sticky buy bar, checkout submit caption, /compare/*.
   NO CASH REFUNDS in marketing/checkout copy. hands_on applies to Elite +
   Enterprise only; builder_promise is the Builder tier promise (not a guarantee). */
export interface ShipItGuarantee {
  name: "Ship It Guarantee";
  hands_on: string;
  builder_promise: string;
}

export const SHIP_IT_GUARANTEE: ShipItGuarantee = {
  name: "Ship It Guarantee",
  hands_on:
    "Elite backs your build with your roadmap, reviews, and direct answers at set response times. Enterprise builds until the agreed scope is delivered, at no extra cost if delivery slips on our side. Your part is simple: show up and do the agreed steps.",
  builder_promise:
    "Cancel anytime, no lock-in. All sales final, no cash refunds.",
};

/** Real founding-price-lock. Rendered on all three tiers. No deadline, no fake
 *  cohort: lock today's rate and it stays your rate while you keep your plan. */
export const FOUNDING_PRICE_LOCK =
  "Founding price. Lock this rate now and it stays your rate for as long as you keep your plan." as const;

