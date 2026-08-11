/**
 * Internal-only north-star preview configuration.
 *
 * This module is intentionally independent from production pricing, billing,
 * checkout, entitlement, and customer-data modules. Nothing exported here is
 * approved commercial truth.
 */

export const NORTH_STAR_UPDATED_AT = "2026-08-10" as const;

export const NORTH_STAR_PREVIEW_ROUTES = [
  {
    href: "/admin/north-star",
    approval: "internal-draft",
    status: "Review control",
    assumptions: [
      "The Phase-1 X-Ray gate remains authoritative for public homepage and commercial changes.",
    ],
    unresolvedDecisions: [
      "Which candidate earns the first promotion review after Phase-1 evidence is reported?",
    ],
    lastUpdated: NORTH_STAR_UPDATED_AT,
  },
  {
    href: "/admin/north-star/server-owners",
    approval: "internal-draft",
    status: "Default first candidate",
    assumptions: [
      "Server Owner remains the first route unless measured buyer evidence favors another audience.",
    ],
    unresolvedDecisions: [
      "Which promise, evidence, fulfillment terms, and commercial offer will be approved after the gate?",
    ],
    lastUpdated: NORTH_STAR_UPDATED_AT,
  },
  {
    href: "/admin/north-star/developers",
    approval: "internal-draft",
    status: "Draft candidate",
    assumptions: [
      "The route is for people completing release-ready resources, not established store operators.",
    ],
    unresolvedDecisions: [
      "Does Phase-1 buyer evidence justify promoting this route before or after Server Owner?",
    ],
    lastUpdated: NORTH_STAR_UPDATED_AT,
  },
  {
    href: "/admin/north-star/tebex-stores",
    approval: "internal-draft",
    status: "Draft candidate",
    assumptions: [
      "Visitors already have a product, catalogue, store, or demonstrated creation capability.",
    ],
    unresolvedDecisions: [
      "What qualification threshold and approved commercial evidence should govern this route?",
    ],
    lastUpdated: NORTH_STAR_UPDATED_AT,
  },
  {
    href: "/admin/north-star/pricing",
    approval: "internal-draft",
    status: "Hypothesis model",
    assumptions: [
      "Role and desired help level should produce one recommendation and at most two alternatives.",
    ],
    unresolvedDecisions: [
      "Prices, fulfillment capacity, plan migration, guarantees, and AI allowances require validation and approval.",
    ],
    lastUpdated: NORTH_STAR_UPDATED_AT,
  },
] as const;

export type NorthStarAudience = "server" | "developer" | "store";
export type NorthStarHelpLevel =
  | "plan"
  | "independent"
  | "guided"
  | "advisory"
  | "implementation";

export const NORTH_STAR_DEFAULT_HELP_BY_AUDIENCE: Readonly<
  Record<NorthStarAudience, NorthStarHelpLevel>
> = {
  server: "guided",
  developer: "guided",
  store: "advisory",
};

type PreviewOnlyAction = Readonly<{
  kind: "preview-only";
  label: `Preview action: ${string}`;
  note: "No checkout, form, payment, or production mutation is connected.";
}>;

export interface NorthStarOfferHypothesis {
  readonly id: string;
  readonly level: string;
  readonly name: string;
  readonly approval: "hypothesis";
  readonly audiences: readonly NorthStarAudience[];
  readonly helpLevel: NorthStarHelpLevel;
  readonly price: Readonly<{
    display: string;
    cadence: string;
    label: "Pricing hypothesis";
  }>;
  readonly benefitsLabel: "Benefits hypothesis";
  readonly benefits: readonly string[];
  readonly guarantee: Readonly<{
    label: "Guarantee hypothesis";
    text: string;
  }>;
  readonly action: PreviewOnlyAction;
}

const PREVIEW_ACTION_NOTE =
  "No checkout, form, payment, or production mutation is connected." as const;

function previewAction(label: `Preview action: ${string}`): PreviewOnlyAction {
  return { kind: "preview-only", label, note: PREVIEW_ACTION_NOTE };
}

/**
 * Proposed offer ladder for internal evaluation only.
 *
 * Amounts and inclusions are copied from the north-star brief so the team can
 * evaluate a coherent candidate. They are deliberately not connected to the
 * production pricing matrix, product rows, billing IDs, or entitlement model.
 */
export const NORTH_STAR_OFFER_HYPOTHESES: readonly NorthStarOfferHypothesis[] = [
  {
    id: "project-checkup",
    level: "Level 0",
    name: "FiveM Project Checkup",
    approval: "hypothesis",
    audiences: ["server", "developer", "store"],
    helpLevel: "plan",
    price: { display: "Free", cadence: "one checkup", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "Identify the project type and stage",
      "Name one likely constraint",
      "Recommend one route and next action",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "No full personalized roadmap or completion promise is proposed at this level.",
    },
    action: previewAction("Preview action: Start a route-specific checkup"),
  },
  {
    id: "project-xray",
    level: "Level 1",
    name: "FiveM Project X-Ray",
    approval: "hypothesis",
    audiences: ["server", "developer", "store"],
    helpLevel: "plan",
    price: { display: "EUR 149", cadence: "one time", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "Identify the main constraint",
      "Prioritize the next three actions",
      "Sequence the next 30 days",
      "Define what done means",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "A delivery term and work-based remedy require final owner approval. No cash or credit remedy is proposed here.",
    },
    action: previewAction("Preview action: Select the route-specific X-Ray"),
  },
  {
    id: "lab-monthly",
    level: "Level 2",
    name: "FiveMCoach Lab Monthly",
    approval: "hypothesis",
    audiences: ["server", "developer", "store"],
    helpLevel: "independent",
    price: { display: "EUR 99", cadence: "per month", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "One specialized route and one active project",
      "Milestone-selected courses, templates, and community",
      "Weekly Ship Room and monthly rotating clinic",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "Independent execution is proposed with no private coaching or completion guarantee.",
    },
    action: previewAction("Preview action: Choose Lab Monthly"),
  },
  {
    id: "lab-90-day",
    level: "Level 2",
    name: "FiveMCoach Lab 90-Day",
    approval: "hypothesis",
    audiences: ["server", "developer", "store"],
    helpLevel: "independent",
    price: { display: "EUR 249", cadence: "per 90-day cycle", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "One defined 90-day outcome",
      "Milestone roadmap and group kickoff",
      "One structured group expert review",
      "End-of-cycle review",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "The cycle structure is proposed, but completion still depends on customer execution.",
    },
    action: previewAction("Preview action: Choose Lab 90-Day"),
  },
  {
    id: "lab-annual",
    level: "Level 2",
    name: "FiveMCoach Lab Annual",
    approval: "hypothesis",
    audiences: ["server", "developer", "store"],
    helpLevel: "independent",
    price: { display: "EUR 799", cadence: "per year", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "Four 90-day cycles across all customer paths",
      "One structured expert review per quarter",
      "Complete recording archive",
      "Two seats where technically practical",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "Annual access and review cadence are proposed without a guaranteed business outcome.",
    },
    action: previewAction("Preview action: Choose Lab Annual"),
  },
  {
    id: "elite-monthly",
    level: "Level 3",
    name: "Elite Guided Coaching Monthly",
    approval: "hypothesis",
    audiences: ["server", "developer", "store"],
    helpLevel: "guided",
    price: { display: "EUR 349", cadence: "per month", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "One specialized coaching project",
      "One private 45-minute instructor session",
      "One structured project review",
      "Maximum two asynchronous help requests per week",
      "24 to 48 business-hour response target",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "Instructor access is bounded. Implementation, emergency support, and unlimited debugging are excluded.",
    },
    action: previewAction("Preview action: Choose Elite Monthly"),
  },
  {
    id: "elite-90-day",
    level: "Level 3",
    name: "Elite Guided Coaching 90-Day",
    approval: "hypothesis",
    audiences: ["server", "developer", "store"],
    helpLevel: "guided",
    price: { display: "EUR 899", cadence: "per 90-day cycle", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "Private diagnostic and personalized roadmap",
      "One defined 90-day outcome",
      "Three private sessions and three structured reviews",
      "Final milestone review",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "If the customer completes the agreed written actions and attends the three required reviews but misses the written milestone, continue group coaching at no extra cost until the written milestone is reached. No additional private sessions are included.",
    },
    action: previewAction("Preview action: Choose Elite 90-Day"),
  },
  {
    id: "elite-annual",
    level: "Level 3",
    name: "Elite Guided Coaching Annual",
    approval: "hypothesis",
    audiences: ["server", "developer", "store"],
    helpLevel: "guided",
    price: { display: "EUR 2,999", cadence: "per year", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "Four coached 90-day cycles",
      "One private session and structured review per month",
      "Quarterly roadmap refresh",
      "Annual progress and strategy review",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "Annual coaching capacity and service boundaries require fulfillment validation.",
    },
    action: previewAction("Preview action: Choose Elite Annual"),
  },
  {
    id: "vip-90-day",
    level: "Level 4",
    name: "VIP Operator and Store Council 90-Day",
    approval: "hypothesis",
    audiences: ["server", "store"],
    helpLevel: "advisory",
    price: { display: "EUR 2,500", cadence: "per 90-day cycle", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "Senior diagnostic and private kickoff",
      "One commercial or operating objective",
      "Monthly advisor review and defined decision reviews",
      "Three proposed seats",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "VIP is proposed as application-only senior judgment, not a guaranteed commercial result.",
    },
    action: previewAction("Preview action: Apply for VIP 90-Day"),
  },
  {
    id: "vip-annual",
    level: "Level 4",
    name: "VIP Operator and Store Council Annual",
    approval: "hypothesis",
    audiences: ["server", "store"],
    helpLevel: "advisory",
    price: { display: "EUR 8,000", cadence: "per year", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "Four operating cycles and connected objectives",
      "Monthly advisor and decision reviews",
      "Four private operating reviews",
      "Five proposed seats",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "Annual operating capacity and advisor availability require validation before approval.",
    },
    action: previewAction("Preview action: Apply for VIP Annual"),
  },
  {
    id: "vip-continuation",
    level: "Level 4",
    name: "VIP Monthly Continuation",
    approval: "hypothesis",
    audiences: ["server", "store"],
    helpLevel: "advisory",
    price: { display: "EUR 900", cadence: "per month after graduation", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "Continuation only after a completed VIP 90-Day cycle",
      "Ongoing advisor and decision-review cadence",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "This continuation is not proposed for new customers and has no guaranteed commercial outcome.",
    },
    action: previewAction("Preview action: Continue after VIP graduation"),
  },
  {
    id: "implementation-desk",
    level: "Level 5",
    name: "Implementation Desk",
    approval: "hypothesis",
    audiences: ["server", "developer", "store"],
    helpLevel: "implementation",
    price: { display: "Scoped after review", cadence: "written project scope", label: "Pricing hypothesis" },
    benefitsLabel: "Benefits hypothesis",
    benefits: [
      "Paid scoping with written acceptance criteria",
      "Defined milestones and limited revisions",
      "Separately priced change orders",
    ],
    guarantee: {
      label: "Guarantee hypothesis",
      text: "Only written scope and acceptance criteria are proposed. Unlimited development and emergency support are excluded.",
    },
    action: previewAction("Preview action: Request implementation review"),
  },
] as const;

export type NorthStarAiCadence =
  | "monthly"
  | "90-day"
  | "annual"
  | "continuation";

export interface NorthStarAiEntitlementHypothesis {
  readonly offerId: string;
  readonly approval: "hypothesis";
  readonly status: "not-shipped";
  readonly label: "AI entitlement hypothesis - not available";
  readonly cadence: NorthStarAiCadence;
  readonly capacity: "standard" | "expanded";
  readonly activeProjects: number;
  readonly workflowsPerMonth: number;
  readonly memory: "current cycle only" | "full year";
  readonly rollover: false;
}

/**
 * Configuration-only AI allowance hypotheses. No AI product, usage ledger,
 * project quota, or server-side enforcement exists yet, so every row is
 * explicitly unavailable regardless of its proposed numeric allowance.
 */
export const NORTH_STAR_AI_ENTITLEMENT_HYPOTHESES: readonly NorthStarAiEntitlementHypothesis[] = [
  {
    offerId: "lab-monthly",
    approval: "hypothesis",
    status: "not-shipped",
    label: "AI entitlement hypothesis - not available",
    cadence: "monthly",
    capacity: "standard",
    activeProjects: 1,
    workflowsPerMonth: 25,
    memory: "current cycle only",
    rollover: false,
  },
  {
    offerId: "lab-90-day",
    approval: "hypothesis",
    status: "not-shipped",
    label: "AI entitlement hypothesis - not available",
    cadence: "90-day",
    capacity: "standard",
    activeProjects: 1,
    workflowsPerMonth: 25,
    memory: "current cycle only",
    rollover: false,
  },
  {
    offerId: "lab-annual",
    approval: "hypothesis",
    status: "not-shipped",
    label: "AI entitlement hypothesis - not available",
    cadence: "annual",
    capacity: "expanded",
    activeProjects: 3,
    workflowsPerMonth: 150,
    memory: "full year",
    rollover: false,
  },
  {
    offerId: "elite-monthly",
    approval: "hypothesis",
    status: "not-shipped",
    label: "AI entitlement hypothesis - not available",
    cadence: "monthly",
    capacity: "standard",
    activeProjects: 2,
    workflowsPerMonth: 75,
    memory: "current cycle only",
    rollover: false,
  },
  {
    offerId: "elite-90-day",
    approval: "hypothesis",
    status: "not-shipped",
    label: "AI entitlement hypothesis - not available",
    cadence: "90-day",
    capacity: "standard",
    activeProjects: 2,
    workflowsPerMonth: 75,
    memory: "current cycle only",
    rollover: false,
  },
  {
    offerId: "elite-annual",
    approval: "hypothesis",
    status: "not-shipped",
    label: "AI entitlement hypothesis - not available",
    cadence: "annual",
    capacity: "expanded",
    activeProjects: 5,
    workflowsPerMonth: 300,
    memory: "full year",
    rollover: false,
  },
  {
    offerId: "vip-90-day",
    approval: "hypothesis",
    status: "not-shipped",
    label: "AI entitlement hypothesis - not available",
    cadence: "90-day",
    capacity: "standard",
    activeProjects: 3,
    workflowsPerMonth: 200,
    memory: "current cycle only",
    rollover: false,
  },
  {
    offerId: "vip-continuation",
    approval: "hypothesis",
    status: "not-shipped",
    label: "AI entitlement hypothesis - not available",
    cadence: "continuation",
    capacity: "standard",
    activeProjects: 3,
    workflowsPerMonth: 200,
    memory: "current cycle only",
    rollover: false,
  },
  {
    offerId: "vip-annual",
    approval: "hypothesis",
    status: "not-shipped",
    label: "AI entitlement hypothesis - not available",
    cadence: "annual",
    capacity: "expanded",
    activeProjects: 10,
    workflowsPerMonth: 500,
    memory: "full year",
    rollover: false,
  },
] as const;

const RECOMMENDATION_IDS: Readonly<
  Record<NorthStarAudience, Readonly<Record<NorthStarHelpLevel, string>>>
> = {
  server: {
    plan: "project-xray",
    independent: "lab-90-day",
    guided: "elite-90-day",
    advisory: "vip-90-day",
    implementation: "implementation-desk",
  },
  developer: {
    plan: "project-xray",
    independent: "lab-90-day",
    guided: "elite-90-day",
    advisory: "elite-90-day",
    implementation: "implementation-desk",
  },
  store: {
    plan: "project-xray",
    independent: "lab-90-day",
    guided: "elite-90-day",
    advisory: "vip-90-day",
    implementation: "implementation-desk",
  },
};

const ADJACENT_OFFER_IDS: Readonly<Record<string, readonly string[]>> = {
  "project-xray": ["lab-90-day", "elite-90-day"],
  "lab-90-day": ["project-xray", "elite-90-day"],
  "elite-90-day": ["lab-90-day", "vip-90-day", "implementation-desk"],
  "vip-90-day": ["elite-90-day", "implementation-desk"],
  "implementation-desk": ["vip-90-day", "elite-90-day", "project-xray"],
};

export interface NorthStarOfferRecommendation {
  readonly recommended: NorthStarOfferHypothesis;
  readonly alternatives: readonly NorthStarOfferHypothesis[];
}

function offerById(id: string): NorthStarOfferHypothesis {
  const offer = NORTH_STAR_OFFER_HYPOTHESES.find((candidate) => candidate.id === id);
  if (!offer) throw new Error(`Missing north-star offer hypothesis: ${id}`);
  return offer;
}

/** Return one draft recommendation and no more than two adjacent draft fits. */
export function recommendNorthStarOffers(
  audience: NorthStarAudience,
  helpLevel: NorthStarHelpLevel,
): NorthStarOfferRecommendation {
  const recommended = offerById(RECOMMENDATION_IDS[audience][helpLevel]);
  const alternatives = (ADJACENT_OFFER_IDS[recommended.id] ?? [])
    .map(offerById)
    .filter((offer) => offer.audiences.includes(audience))
    .slice(0, 2);

  return { recommended, alternatives };
}

