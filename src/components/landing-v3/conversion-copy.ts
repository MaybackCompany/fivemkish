export const HELP_LEVELS = [
  {
    id: "membership",
    eyebrow: "Membership",
    title: "I build it myself.",
    body: "Use the paths, School, practical resources, community, and standard support to keep ownership of the work.",
    href: "/plans/membership",
    cta: "Explore Membership",
  },
  {
    id: "vip",
    eyebrow: "VIP",
    title: "I build it with FiveMCoach.",
    body: "Keep ownership while adding private onboarding, recurring calls, structured reviews, and project context.",
    href: "/plans/vip",
    cta: "Explore VIP",
  },
  {
    id: "enterprise",
    eyebrow: "Enterprise",
    title: "FiveMCoach builds it for me.",
    body: "Qualify a defined project for hands-on implementation with agreed scope, deliverables, access, timeline, and price.",
    href: "/plans/enterprise",
    cta: "Explore Enterprise",
  },
] as const;

export const METHOD_STEPS = [
  ["Diagnose", "Identify the real blocker, stage, stack, and constraints."],
  ["Prioritize", "Choose the next action that removes the most uncertainty."],
  ["Build", "Use the relevant lesson, checklist, playbook, or project guidance."],
  ["Escalate", "Bring in community context, private review, or scoped implementation when needed."],
  ["Ship", "Validate the work, document the decision, and move to the next milestone."],
] as const;

export const TRUST_POINTS = [
  [
    "Operator",
    "FiveMCoach provides education, guidance and scoped implementation under KGA TECH FZ LLC.",
  ],
  [
    "Billing",
    "Prices, billing periods, cancellation terms, and refund boundaries are shown before payment.",
  ],
  [
    "Support",
    "Membership includes standard support. VIP adds recurring private guidance. Neither includes unlimited development.",
  ],
  [
    "Implementation",
    "Enterprise work starts only after qualification and an agreed written scope.",
  ],
  [
    "AI + CLI",
    "FiveMCoach AI handles routine questions. Project-specific decisions still need human context and review.",
  ],
  [
    "Outcomes",
    "We do not promise players, revenue, rankings, sales, or instant results.",
  ],
] as const;
