import {
  APPROVED_AUDIENCE_PATHS,
  type AudiencePath,
} from "@/lib/audience-path";
import { PUBLIC_EUR_PRICING } from "@/lib/pricing-matrix";

export type PublicPlanId = "membership" | "vip" | "enterprise";
export type PublicOfferName = "Membership" | "VIP" | "Enterprise";
export { APPROVED_AUDIENCE_PATHS } from "@/lib/audience-path";
export type { AudiencePath } from "@/lib/audience-path";

export interface PublicPlanPrice {
  monthlyMinor?: number;
  annualMinor?: number;
  annualEquivalentMonthlyMinor?: number;
  annualSavingMinor?: number;
}

export interface PublicPlanFaq {
  question: string;
  answer: string;
}

export interface PublicPlanPage {
  id: PublicPlanId;
  publicName: PublicOfferName;
  checkoutTier: "pro" | "elite" | "enterprise";
  legacyAliases: readonly string[];
  allowedAudiences: readonly AudiencePath[];
  path: `/plans/${PublicPlanId}`;
  eyebrow: string;
  title: string;
  highlightedTitle: string;
  description: string;
  cardTitle: string;
  cardDescription: string;
  decisionLine: string;
  price: PublicPlanPrice | null;
  ctaLabel: string;
  monthlyDestination?: string;
  annualDestination?: string;
  customDestination?: string;
  billingNote: string;
  features: readonly string[];
  boundaries: readonly string[];
  bestFor: readonly string[];
  nextSteps: readonly string[];
  faqs: readonly PublicPlanFaq[];
  evidenceIds: readonly (keyof typeof import("@/lib/brand").PUBLIC_CLAIM_EVIDENCE)[];
}

export const PUBLIC_PLAN_PAGES: Record<PublicPlanId, PublicPlanPage> = {
  membership: {
    id: "membership",
    publicName: "Membership",
    checkoutTier: "pro",
    legacyAliases: ["basic", "builder", "pro", "membership"],
    allowedAudiences: APPROVED_AUDIENCE_PATHS,
    path: "/plans/membership",
    eyebrow: "FIVEMCOACH MEMBERSHIP",
    title: "Stop rebuilding every decision from scratch.",
    highlightedTitle: "Build with a clear path.",
    description:
      "Use the Server Owner and Developer paths, practical playbooks, community context, and support to keep your project moving.",
    cardTitle: "FiveMCoach Membership",
    cardDescription:
      "The complete self-directed system for builders who want reliable next steps without private mentorship.",
    decisionLine: "Choose the monthly path or commit for the year and save.",
    price: {
      monthlyMinor: PUBLIC_EUR_PRICING.pro.monthly,
      annualMinor: PUBLIC_EUR_PRICING.pro.yearly,
      annualEquivalentMonthlyMinor: Math.round(PUBLIC_EUR_PRICING.pro.yearly / 12),
      annualSavingMinor:
        PUBLIC_EUR_PRICING.pro.monthly * 12 - PUBLIC_EUR_PRICING.pro.yearly,
    },
    ctaLabel: "Join FiveMCoach",
    monthlyDestination:
      "/checkout?tier=pro&billing=monthly&path=server_owner&source=plan-membership",
    annualDestination:
      "/checkout?tier=pro&billing=yearly&path=server_owner&source=plan-membership",
    billingNote: "Both Server Owner and Developer paths are included.",
    features: [
      "Server Owner and Developer learning paths",
      "Practical resources and playbooks",
      "Core FiveM School lessons",
      "Community access and project context",
      "Standard support when progress stops",
    ],
    boundaries: [
      "Private mentorship calls are not included",
      "Implementation inside your project is scoped separately",
    ],
    bestFor: [
      "Builders who want to learn and execute themselves",
      "Projects that need structure, resources, and reliable context",
      "Owners or developers who want one place to ask what applies next",
    ],
    nextSteps: [
      "Choose monthly or annual billing",
      "Complete checkout securely",
      "Enter the path that matches what you are building",
    ],
    faqs: [
      {
        question: "Is FiveMCoach Membership only for server owners?",
        answer:
          "No. One membership includes both the Server Owner and Developer paths, so you can use the material that matches your current work.",
      },
      {
        question: "What is different about the annual option?",
        answer:
          "Annual billing costs €399 for the year, which is equivalent to €33.25 per month and saves €189 compared with twelve monthly payments.",
      },
      {
        question: "Does Membership include private calls?",
        answer:
          "No. Private onboarding, roadmap work, and mentorship calls are part of FiveMCoach VIP.",
      },
      {
        question: "Can FiveMCoach build inside my project?",
        answer:
          "Done-for-you implementation is not part of Membership. That work is scoped through the Enterprise plan.",
      },
    ],
    evidenceIds: ["offer-contract", "pricing-matrix"],
  },
  vip: {
    id: "vip",
    publicName: "VIP",
    checkoutTier: "elite",
    legacyAliases: ["elite", "vip"],
    allowedAudiences: APPROVED_AUDIENCE_PATHS,
    path: "/plans/vip",
    eyebrow: "FIVEMCOACH VIP",
    title: "Make important project decisions with someone in your corner.",
    highlightedTitle: "Get personal guidance.",
    description:
      "Combine the complete FiveMCoach Membership with private onboarding, a personal roadmap, mentorship calls, and closer project context.",
    cardTitle: "FiveMCoach VIP",
    cardDescription:
      "Done-with-you guidance for builders who want to keep ownership of the work without making every decision alone.",
    decisionLine: "Use VIP when the cost of a wrong decision is higher than the cost of guidance.",
    price: {
      monthlyMinor: PUBLIC_EUR_PRICING.elite.monthly,
      annualMinor: PUBLIC_EUR_PRICING.elite.yearly,
      annualEquivalentMonthlyMinor: Math.round(PUBLIC_EUR_PRICING.elite.yearly / 12),
      annualSavingMinor:
        PUBLIC_EUR_PRICING.elite.monthly * 12 - PUBLIC_EUR_PRICING.elite.yearly,
    },
    ctaLabel: "Join FiveMCoach VIP",
    monthlyDestination:
      "/checkout?tier=elite&billing=monthly&path=server_owner&source=plan-vip",
    annualDestination:
      "/checkout?tier=elite&billing=yearly&path=server_owner&source=plan-vip",
    billingNote: "Membership access is included for the selected VIP period.",
    features: [
      "Everything in FiveMCoach Membership",
      "Private onboarding",
      "A personal project roadmap",
      "Two private mentorship calls per month",
      "Project reviews and closer context",
      "Priority guidance for important blockers",
    ],
    boundaries: [
      "Unused calls do not roll over",
      "Hands-on implementation is scoped separately",
    ],
    bestFor: [
      "Builders making framework, architecture, launch, or offer decisions",
      "Projects where generic answers are no longer enough",
      "Owners and developers who want accountability while they execute",
    ],
    nextSteps: [
      "Choose monthly or annual billing",
      "Complete checkout securely",
      "Book onboarding and prepare your current project context",
    ],
    faqs: [
      {
        question: "Does VIP include FiveMCoach Membership?",
        answer:
          "Yes. VIP includes the complete Membership for the period you select, plus private guidance and roadmap support.",
      },
      {
        question: "How many private calls are included?",
        answer:
          "VIP includes two private mentorship calls per month. Unused calls do not roll over.",
      },
      {
        question: "Will you implement changes inside my project?",
        answer:
          "VIP is a done-with-you offer. Hands-on implementation and custom delivery are scoped through Enterprise.",
      },
      {
        question: "Who is VIP for?",
        answer:
          "VIP is for server owners and developers who can execute the work but want personal context for high-impact decisions and blockers.",
      },
    ],
    evidenceIds: ["offer-contract", "pricing-matrix"],
  },
  enterprise: {
    id: "enterprise",
    publicName: "Enterprise",
    checkoutTier: "enterprise",
    legacyAliases: ["enterprise"],
    allowedAudiences: APPROVED_AUDIENCE_PATHS,
    path: "/plans/enterprise",
    eyebrow: "FIVEMCOACH ENTERPRISE",
    title: "Bring in an experienced FiveM team for a defined outcome.",
    highlightedTitle: "Scope the work clearly.",
    description:
      "Use Enterprise when you need FiveMCoach to implement, configure, debug, or build inside an agreed project scope.",
    cardTitle: "FiveMCoach Enterprise",
    cardDescription:
      "Done-for-you delivery for projects that need execution, not another library of information.",
    decisionLine: "Every engagement starts with scope, constraints, ownership, and a clear next step.",
    price: null,
    ctaLabel: "Check Enterprise fit",
    customDestination: "/apply?offer=enterprise",
    billingNote: "Pricing depends on the agreed scope and delivery requirements.",
    features: [
      "Tebex store and website delivery",
      "FiveM server setup and development",
      "Script installation and debugging",
      "Custom script creation",
      "Discord setup and community structure",
      "A written scope before implementation begins",
    ],
    boundaries: [
      "No work starts before scope and responsibilities are agreed",
      "Third-party fees and licenses are identified separately",
    ],
    bestFor: [
      "Teams that need hands-on implementation",
      "Projects with a defined outcome but limited delivery capacity",
      "Owners who want one accountable scope instead of fragmented freelancers",
    ],
    nextSteps: [
      "Submit your project request for qualification",
      "Share the current state, outcome, constraints, and timeline",
      "If the request is a fit, review the scope and call option before deciding",
    ],
    faqs: [
      {
        question: "Why is there no fixed Enterprise price?",
        answer:
          "Enterprise work varies by project. Price follows the agreed scope, required systems, dependencies, and delivery responsibility.",
      },
      {
        question: "What can Enterprise cover?",
        answer:
          "Enterprise can cover scoped server setup, Tebex and website work, script installation, debugging, custom development, and Discord setup.",
      },
      {
        question: "Do you start work during the first call?",
        answer:
          "No. The first step is to understand the project and define a clear scope. Work begins only after responsibilities and commercial terms are agreed.",
      },
      {
        question: "Can an existing project be reviewed?",
        answer:
          "Yes. Existing projects can be assessed before a delivery scope is proposed, especially when the current blocker or ownership is unclear.",
      },
    ],
    evidenceIds: ["offer-contract"],
  },
};

export function publicPlanFeatureSummary(
  planId: PublicPlanId,
  limit = PUBLIC_PLAN_PAGES[planId].features.length,
): string {
  const features = PUBLIC_PLAN_PAGES[planId].features.slice(0, limit);
  if (features.length < 2) return features[0] ?? "";
  return `${features.slice(0, -1).join(", ")}, and ${features.at(-1)}`;
}

export function publicOfferNameForLegacyTier(
  tier: string | null | undefined,
): PublicOfferName | null {
  if (!tier) return null;
  const normalized = tier.trim().toLowerCase();
  const match = Object.values(PUBLIC_PLAN_PAGES).find((plan) =>
    plan.legacyAliases.includes(normalized),
  );
  return match?.publicName ?? null;
}

/**
 * Resolve a database/Stripe-era label at the presentation boundary while
 * preserving its cadence suffix. Internal tier slugs and stored values remain
 * unchanged.
 */
export function publicOfferLabelForLegacyPlanLabel(label: string): string {
  const match = label.trim().match(/^([^·\s]+)(.*)$/);
  if (!match) return label;
  const publicName = publicOfferNameForLegacyTier(match[1]);
  return publicName ? `${publicName}${match[2]}` : label;
}

export interface AudienceOfferPageConfig {
  id: "server-owners" | "developers" | "tebex-sellers" | "existing-servers";
  audiencePath: AudiencePath;
  path:
    | "/for/server-owners"
    | "/for/developers"
    | "/for/tebex-sellers"
    | "/for/existing-servers";
  eyebrow: string;
  title: string;
  highlightedTitle: string;
  description: string;
  answer: string;
  frictions: readonly { title: string; description: string }[];
  outcomes: readonly { title: string; description: string }[];
  primaryPlan: PublicPlanId;
  customLine: string;
  faqs: readonly PublicPlanFaq[];
}

export const AUDIENCE_OFFER_PAGES: Record<AudienceOfferPageConfig["id"], AudienceOfferPageConfig> = {
  "server-owners": {
    id: "server-owners",
    audiencePath: "server_owner",
    path: "/for/server-owners",
    eyebrow: "FOR FIVEM SERVER OWNERS",
    title: "Build a better FiveM server without making every decision alone.",
    highlightedTitle: "Know what to do next.",
    description:
      "Get a path for your framework, resources, performance, security, community, Tebex setup, and launch, with support when your real server stops matching the tutorial.",
    answer:
      "FiveMCoach gives server owners one place to learn the system, find the resource that applies, ask with project context, and choose how much human support they need around the build.",
    frictions: [
      {
        title: "Conflicting advice",
        description: "Tutorials and Discord answers rarely account for your exact framework, stack, and stage.",
      },
      {
        title: "Expensive rebuilds",
        description: "A weak foundation turns every new script, migration, or launch decision into more rework.",
      },
      {
        title: "No clear escalation path",
        description: "When a generic answer fails, it is hard to know whether to keep trying, ask for guidance, or scope implementation.",
      },
    ],
    outcomes: [
      {
        title: "Direction",
        description: "Know which decision matters next and why it applies to your project.",
      },
      {
        title: "Context",
        description: "Use playbooks, community knowledge, and guidance around the server you are actually building.",
      },
      {
        title: "A path to execution",
        description: "Build it yourself, work with a mentor, or define a done-for-you scope when the project needs it.",
      },
    ],
    primaryPlan: "membership",
    customLine: "Need FiveMCoach to build inside the project? Enterprise starts with a scoped call.",
    faqs: [
      {
        question: "Do I need to know how to code?",
        answer:
          "No. The Server Owner path focuses on project decisions, configuration, resources, operations, and launch. Development material is available when you need it.",
      },
      {
        question: "Can FiveMCoach help with an existing server?",
        answer:
          "Yes. You can use Membership or VIP to understand the current state and next step. Hands-on implementation is scoped through Enterprise.",
      },
      {
        question: "Which plan should a server owner choose?",
        answer:
          "Choose Membership for structured self-directed support, VIP for personal guidance, or Enterprise when you need the team to execute an agreed scope.",
      },
    ],
  },
  developers: {
    id: "developers",
    audiencePath: "developer",
    path: "/for/developers",
    eyebrow: "FOR FIVEM DEVELOPERS AND CREATORS",
    title: "Build better resources and ship them professionally.",
    highlightedTitle: "Move from error to next step.",
    description:
      "Improve your FiveM development workflow across Lua, framework APIs, debugging, Git, testing, documentation, packaging, and Tebex.",
    answer:
      "FiveMCoach helps developers understand errors, choose the right implementation pattern, improve how they package work, and get context when a real FiveM project behaves differently from a generic example.",
    frictions: [
      {
        title: "Examples without context",
        description: "A snippet can compile and still be wrong for your framework, event flow, or resource architecture.",
      },
      {
        title: "Debugging by trial and error",
        description: "Without a repeatable process, every dependency conflict or migration consumes more time than it should.",
      },
      {
        title: "Weak delivery discipline",
        description: "Code, documentation, version control, packaging, and support terms all affect whether a resource is ready to ship.",
      },
    ],
    outcomes: [
      {
        title: "Stronger fundamentals",
        description: "Understand the FiveM patterns behind the code instead of copying isolated snippets.",
      },
      {
        title: "A cleaner workflow",
        description: "Use debugging, Git, testing, documentation, and validation as one repeatable process.",
      },
      {
        title: "Professional delivery",
        description: "Package and explain resources so buyers or collaborators can understand what they receive.",
      },
    ],
    primaryPlan: "membership",
    customLine: "Need custom development or implementation capacity? Enterprise begins with a defined scope.",
    faqs: [
      {
        question: "Is the Developer path included in Membership?",
        answer:
          "Yes. Membership includes both the Developer and Server Owner paths, so you can understand the technical and operational context around a resource.",
      },
      {
        question: "Can FiveMCoach help debug my code?",
        answer:
          "Membership provides learning, resources, community context, and standard support. VIP adds closer personal guidance for important blockers.",
      },
      {
        question: "Does FiveMCoach guarantee sales or revenue?",
        answer:
          "No. FiveMCoach helps you improve the work, packaging, and decision process. It does not promise revenue, buyers, or commercial results.",
      },
    ],
  },
  "tebex-sellers": {
    id: "tebex-sellers",
    audiencePath: "tebex_seller",
    path: "/for/tebex-sellers",
    eyebrow: "FOR FIVEM TEBEX SELLERS",
    title: "Turn a useful FiveM resource into a product buyers can understand.",
    highlightedTitle: "Improve the whole store journey.",
    description:
      "Work through resource quality, packaging, documentation, Tebex presentation, compliance, support, and conversion without treating the product page as the only problem.",
    answer:
      "FiveMCoach helps Tebex sellers improve the resource, the proof around it, the buying decision, and the support system that follows a purchase.",
    frictions: [
      {
        title: "Unclear product value",
        description: "Buyers cannot confidently compare a resource when compatibility, setup, outcomes, and limitations are vague.",
      },
      {
        title: "Store and product drift",
        description: "A good script can still underperform when screenshots, documentation, updates, and support terms do not match the product.",
      },
      {
        title: "Support that does not scale",
        description: "Repeated setup questions and unclear boundaries consume the time needed to improve the resource itself.",
      },
    ],
    outcomes: [
      {
        title: "A clearer product package",
        description: "Define compatibility, installation, evidence, exclusions, licensing, and support before publishing.",
      },
      {
        title: "A stronger buying path",
        description: "Connect the store page, documentation, demos, FAQs, and post-purchase steps into one understandable journey.",
      },
      {
        title: "More disciplined improvement",
        description: "Use customer questions and product evidence to decide what to clarify, fix, or build next.",
      },
    ],
    primaryPlan: "membership",
    customLine: "Need help rebuilding a store or product delivery flow? Enterprise starts with a defined scope.",
    faqs: [
      {
        question: "Can FiveMCoach review an existing Tebex store?",
        answer: "Yes. Membership helps you work through the system, VIP adds private review and guidance, and Enterprise can scope hands-on implementation.",
      },
      {
        question: "Does FiveMCoach guarantee more sales?",
        answer: "No. FiveMCoach helps improve product quality, clarity, evidence, and the buying experience. It does not promise revenue or conversion results.",
      },
      {
        question: "Can developers use this path too?",
        answer: "Yes. The Developer and Tebex Seller paths are complementary and are both included in Membership.",
      },
    ],
  },
  "existing-servers": {
    id: "existing-servers",
    audiencePath: "existing_server",
    path: "/for/existing-servers",
    eyebrow: "FOR EXISTING FIVEM SERVERS",
    title: "Fix the system that is slowing your server down.",
    highlightedTitle: "Prioritize the right problem.",
    description:
      "Work through instability, lag, retention, economy, monetization, technical debt, and operational gaps with a clearer view of what deserves attention first.",
    answer:
      "FiveMCoach helps an existing team separate symptoms from root causes, choose the next intervention, and decide whether to learn, get guidance, or scope implementation.",
    frictions: [
      {
        title: "Symptoms compete for attention",
        description: "Performance, player experience, staff operations, and monetization issues often appear at the same time.",
      },
      {
        title: "Changes create new risk",
        description: "Framework migrations, resource replacements, and economy changes can break working systems when dependencies are unclear.",
      },
      {
        title: "No shared priority",
        description: "Owners, developers, staff, and players can describe the same problem in completely different ways.",
      },
    ],
    outcomes: [
      {
        title: "A current-state view",
        description: "Document the stack, constraints, symptoms, ownership, and evidence before choosing a fix.",
      },
      {
        title: "A sequenced improvement plan",
        description: "Address reliability and player-impacting risks before lower-value polish.",
      },
      {
        title: "A clear escalation path",
        description: "Keep the work in-house, use private guidance, or scope delivery based on the actual gap.",
      },
    ],
    primaryPlan: "membership",
    customLine: "Need FiveMCoach to audit or implement inside the current stack? Enterprise begins with a scoped application.",
    faqs: [
      {
        question: "Do we need to rebuild the server from scratch?",
        answer: "Not by default. The first step is to understand the current state and the cost of change. A rebuild is only one possible outcome.",
      },
      {
        question: "Can FiveMCoach help with performance and lag?",
        answer: "Yes. The learning and guidance paths cover investigation and prioritization. Hands-on profiling or implementation is scoped separately.",
      },
      {
        question: "Which plan is best for an active team?",
        answer: "Use Membership for self-directed improvement, VIP for recurring private reviews, or Enterprise when the team needs scoped execution.",
      },
    ],
  },
};
