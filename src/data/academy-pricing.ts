import { formatMinorUnits, PRICING } from "@/lib/pricing-matrix";

export type BillingInterval = "monthly" | "yearly" | "lifetime";

export type PlanId = "pro" | "elite" | "enterprise";

export type FeatureAvailability =
  | "included"
  | "not_included"
  | "guidance_only"
  | "when_scoped"
  | "addon"
  | "if_applicable"
  | "custom_work_only";

export interface BillingOption {
  id: BillingInterval;
  label: string;
  badge?: string;
  helper: string;
}

export interface PlanPrice {
  monthlyEquivalentCents: number;
  billedCents: number;
  billedLabel: string;
  savingsLabel?: string;
}

export interface PricingPlan {
  id: PlanId;
  name: string;
  positioning: string;
  badge?: string;
  bestFor: string;
  outcome: string;
  cta: string;
  secondaryCta: string;
  boundary: string;
  features: string[];
  route: string;
  secondaryRoute: string;
  highlighted?: boolean;
  legalNote?: string;
  prices: Record<BillingInterval, PlanPrice>;
}

/**
 * Build a plan's display prices from the pricing-matrix USD base (single
 * source of truth). PricingSection passes these minor-unit amounts through
 * the CurrencyProvider's `format()`, which converts USD → the viewer's
 * currency, so checkout, landing, and pricing pages always agree.
 *
 * `monthlyEquivalentCents` is the per-month figure shown on the card;
 * `billedCents` is the total charged for the interval. Enterprise has no
 * lifetime row in the matrix, so its lifetime falls back to the yearly total.
 */
function derivePlanPrices(plan: PlanId): Record<BillingInterval, PlanPrice> {
  const matrix = PRICING[plan];
  const monthly = matrix.monthly.USD;
  const yearly = matrix.yearly.USD;
  const lifetime = matrix.lifetime?.USD ?? yearly;

  const yearlySavingsPct = Math.round(((monthly * 12 - yearly) / (monthly * 12)) * 100);

  return {
    monthly: {
      monthlyEquivalentCents: monthly,
      billedCents: monthly,
      billedLabel: "Billed monthly",
    },
    yearly: {
      monthlyEquivalentCents: Math.round(yearly / 12),
      billedCents: yearly,
      billedLabel: "Billed yearly",
      ...(yearlySavingsPct > 0 ? { savingsLabel: `Save ${yearlySavingsPct}%` } : {}),
    },
    lifetime: {
      monthlyEquivalentCents: lifetime,
      billedCents: lifetime,
      billedLabel: "One-time payment",
    },
  };
}

export const pricingRoutes = {
  quiz: "/quiz",
  pricing: "#pricing",
  proCheckout: "/checkout?tier=pro&billing=yearly&path=server_owner",
  eliteCheckout: "/checkout?tier=elite&billing=yearly&path=server_owner",
  enterpriseCheckout: "/checkout?tier=enterprise&billing=monthly&path=server_owner",
  enterpriseQuestion: "/contact?topic=enterprise",
  lifetimeOptions: "#lifetime-options",
  addOns: "/addons",
} as const;

export const billingIntervals: BillingOption[] = [
  {
    id: "monthly",
    label: "Monthly",
    helper: "Flexible entry. Best if you want to test the Academy before committing longer.",
  },
  {
    id: "yearly",
    label: "Yearly",
    badge: "Best value",
    helper: "Best value for serious creators who want consistent guidance while building properly.",
  },
  {
    id: "lifetime",
    label: "Lifetime",
    helper: "One payment for long-term access. Best if you want the Academy as a permanent build resource.",
  },
];

export const pricingPlans: PricingPlan[] = [
  {
    id: "pro",
    name: "Builder",
    positioning: "Learn it yourself.",
    bestFor:
      "For builders who want the system without consultancy.",
    outcome:
      "Self-serve access to the FiveM Coach by Quasar Vault, paths, templates, and resources.",
    cta: "Start Builder",
    secondaryCta: "Want guidance? See Elite",
    boundary:
      "Self-serve only. No reviews, private guidance, or implementation work.",
    route: pricingRoutes.proCheckout,
    secondaryRoute: "#elite-plan",
    features: [
      "FiveM Coach by Quasar Vault access",
      "Structured FiveM learning paths",
      "Build templates and checklists",
      "Resource library and cheat sheets",
      "Community access",
      "Quasar Store member benefits",
    ],
    prices: derivePlanPrices("pro"),
  },
  {
    id: "elite",
    name: "Elite",
    badge: "Best for serious builders",
    positioning: "Get guided by Quasar.",
    bestFor:
      "For serious server owners who want direction.",
    outcome:
      "Less than one bad script purchase. Built to help you avoid many.",
    cta: "Go Elite",
    secondaryCta: "Need execution? See Enterprise",
    boundary: "Guidance, not done-for-you implementation.",
    route: pricingRoutes.eliteCheckout,
    secondaryRoute: "#enterprise-plan",
    highlighted: true,
    features: [
      "Everything in Builder",
      "Project reviews and feedback",
      "Group guidance sessions",
      "Personal roadmap direction",
      "Priority Q&A",
      "Discounted Powerups",
      "Quarterly X-Ray or review (limited)",
    ],
    prices: derivePlanPrices("elite"),
  },
  {
    id: "enterprise",
    name: "Enterprise",
    positioning: "Get Quasar to help implement.",
    bestFor:
      "For owners who want Quasar involved in execution, not just advice.",
    outcome:
      "Elite plus 8 scoped implementation hours every month. Quasar in the room, not just in the comments.",
    cta: "Start Enterprise",
    secondaryCta: "Ask a project question",
    boundary:
      "Monthly retainer. No unlimited development, no full server rebuild inside 8 hours, no emergency same-day guarantee, no unlimited revisions, and no revenue or player guarantees.",
    legalNote:
      "Extra work beyond the 8 monthly hours is quoted separately. You own custom code created specifically for your Enterprise project. Third-party scripts, frameworks, and licensed resources remain under their own licenses.",
    route: pricingRoutes.enterpriseCheckout,
    secondaryRoute: pricingRoutes.enterpriseQuestion,
    features: [
      "Everything in Elite",
      "8 scoped implementation hours per month",
      "Priority queue and dedicated Enterprise channel",
      "Monthly build planning session",
      "Priority Powerups access",
      "Intake → scope confirmation → execution flow",
      "Extra hours quoted separately",
    ],
    prices: derivePlanPrices("enterprise"),
  },
];

export const lifetimeOptions = [
  {
    plan: "Builder Lifetime",
    priceLabel: formatMinorUnits(PRICING.pro.lifetime.USD, "USD"),
    includes:
      "Own the FiveM Coach by Quasar Vault forever, paths, templates, resources, and community.",
    boundary: "No private guidance, no reviews, no implementation work, no future paid add-ons.",
  },
  {
    plan: "Elite Lifetime",
    priceLabel: formatMinorUnits(PRICING.elite.lifetime.USD, "USD"),
    includes:
      "Lifetime Vault access plus 12 months of Elite guidance, reviews, and group support.",
    boundary: "After 12 months, Elite guidance renews monthly. Lifetime does not mean unlimited private support.",
  },
];

export const addOns = [
  {
    name: "1:1 Strategy Call",
    outcome: "Direct feedback on a roadmap, store, or technical blocker.",
    availability: "Available during checkout or after joining",
  },
  {
    name: "Server Audit Sprint",
    outcome: "Review framework, scripts, dependencies, and launch readiness.",
    availability: "Elite and Enterprise",
  },
  {
    name: "Tebex Store Review",
    outcome: "Review packages, pricing logic, product pages, support terms, and launch plan.",
    availability: "Elite and Enterprise",
  },
  {
    name: "Script Installation Sprint",
    outcome: "Scoped help installing or configuring selected resources.",
    availability: "Enterprise or approved scoped work",
  },
  {
    name: "Extra Development Block",
    outcome: "Additional execution capacity for scoped technical work.",
    availability: "Enterprise",
  },
  {
    name: "Discord Setup Review",
    outcome: "Review channels, roles, tickets, staff structure, and onboarding.",
    availability: "Elite and Enterprise",
  },
];

export const comparisonSections: Array<{
  title: string;
  rows: Array<[string, FeatureAvailability, FeatureAvailability, FeatureAvailability]>;
}> = [
  {
    title: "Learning",
    rows: [
      ["120+ FiveM courses", "included", "included", "included"],
      ["Course recordings", "included", "included", "included"],
      ["Weekly public events", "included", "included", "included"],
      ["Resource page", "included", "included", "included"],
      ["Cheat sheets", "included", "included", "included"],
      ["Script installation guides", "included", "included", "included"],
    ],
  },
  {
    title: "Guidance",
    rows: [
      ["Private support ticket", "not_included", "included", "included"],
      ["Personal roadmap guidance", "not_included", "included", "included"],
      ["Project analysis", "not_included", "included", "included"],
      ["Bottleneck review", "not_included", "included", "included"],
      ["Access to Quasar team guidance", "not_included", "included", "included"],
    ],
  },
  {
    title: "Perks and templates",
    rows: [
      ["Tebex website templates", "not_included", "included", "included"],
      ["Script templates", "not_included", "included", "included"],
      ["Quickleaf VPS perk", "not_included", "included", "included"],
      ["Modora Discord bot perk", "not_included", "included", "included"],
      ["Trusted creator contacts", "not_included", "included", "included"],
      ["Quasar Store member savings", "not_included", "included", "included"],
    ],
  },
  {
    title: "Execution",
    rows: [
      ["Done-for-you installation", "not_included", "not_included", "when_scoped"],
      ["Script configuration", "not_included", "guidance_only", "when_scoped"],
      ["Custom development", "not_included", "not_included", "included"],
      ["Project management", "not_included", "not_included", "included"],
      ["Execution hours", "not_included", "not_included", "included"],
      ["Custom code ownership", "not_included", "not_included", "custom_work_only"],
    ],
  },
  {
    title: "Boundaries",
    rows: [
      ["Support level", "addon", "guidance_only", "when_scoped"],
      ["Private implementation", "not_included", "not_included", "when_scoped"],
      ["Unlimited development", "not_included", "not_included", "not_included"],
      ["Guaranteed players or revenue", "not_included", "not_included", "not_included"],
    ],
  },
];

export const pricingFaq = [
  {
    question: "Which plan should I choose?",
    answer:
      "Choose Builder if you prefer learning independently. Choose Elite if you want a personal roadmap and project feedback. Choose Enterprise if you want Quasar to handle scoped implementation work each month.",
  },
  {
    question: "Is Elite done-for-you?",
    answer:
      "No. Elite is guidance, reviews, and roadmap direction. Done-for-you implementation work belongs to Enterprise.",
  },
  {
    question: "What does Enterprise include?",
    answer:
      "Enterprise includes everything in Elite plus 8 scoped implementation hours per month, a dedicated channel, monthly build planning, and a priority queue. Extra hours beyond 8 are quoted separately.",
  },
  {
    question: "Do you offer Lifetime access?",
    answer:
      "Yes. Builder Lifetime is a one-time payment for permanent Vault access. Elite Lifetime includes lifetime Vault plus 12 months of Elite guidance. Enterprise is monthly retainer only.",
  },
  {
    question: "Do you guarantee players or revenue?",
    answer:
      "No. We help with roadmap, technical direction, education, project review, and execution depending on plan. We do not guarantee player count, income, Tebex sales, or server popularity.",
  },
  {
    question: "Can I start on Builder and upgrade later?",
    answer:
      "Yes. Start where you are. Upgrade to Elite when you need direction, or to Enterprise when you need scoped implementation hours from the Quasar team.",
  },
];

