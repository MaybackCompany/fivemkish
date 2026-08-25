import { publicPlanFeatureSummary } from "@/lib/offer-pages";

export type PublicHubId = "product" | "solutions" | "plans";

export type PublicHubIcon =
  | "activity"
  | "bot"
  | "code"
  | "graduation"
  | "headphones"
  | "server"
  | "shopping-bag"
  | "users"
  | "wrench";

export type PublicHubVisual =
  | "ai"
  | "school"
  | "community"
  | "server-owner"
  | "developer"
  | "tebex"
  | "existing-server";

export type PublicHubSectionLayout = "default" | "visual-three" | "visual-four" | "centered-pair";

export interface PublicHubCard {
  title: string;
  description: string;
  href: string;
  linkLabel: string;
  meta?: string;
  icon?: PublicHubIcon;
  visual?: PublicHubVisual;
}

export interface PublicHubSection {
  eyebrow: string;
  title: string;
  description: string;
  layout?: PublicHubSectionLayout;
  cards: readonly PublicHubCard[];
}

export interface PublicHubPageConfig {
  id: PublicHubId;
  path: "/product" | "/solutions" | "/plans";
  eyebrow: string;
  title: string;
  highlightedTitle: string;
  description: string;
  answer: string;
  sections: readonly PublicHubSection[];
  finalTitle: string;
  finalDescription: string;
  finalHref: string;
  finalLabel: string;
}

export const PUBLIC_HUB_PAGES: Record<PublicHubId, PublicHubPageConfig> = {
  product: {
    id: "product",
    path: "/product",
    eyebrow: "THE FIVEMCOACH PRODUCT",
    title: "One system for learning, deciding, and building in FiveM.",
    highlightedTitle: "Use the level of support you need.",
    description: "FiveMCoach combines structured paths, practical resources, FiveMCoach AI for routine questions, community context, private guidance, and scoped implementation.",
    answer: "Start with the self-directed system, add private guidance when decisions become costly, or request implementation when your team needs delivery capacity.",
    sections: [
      {
        eyebrow: "BUILD IT YOURSELF",
        title: "Learn the system and keep ownership of the work.",
        description: "Membership connects the core product into one self-directed experience.",
        layout: "visual-three",
        cards: [
          { title: "FiveMCoach AI", description: "Ask routine FiveM questions and get a practical starting point. Project-specific decisions still need human context and review.", href: "/#method", linkLabel: "See how FiveMCoach works", icon: "bot", visual: "ai" },
          { title: "FiveM School", description: "Follow role-based learning paths for server ownership, development, and commercial delivery.", href: "/school", linkLabel: "Explore FiveM School", icon: "graduation", visual: "school" },
          { title: "Resources and community", description: "Use playbooks, examples, community context, and standard support when a real project stops matching the tutorial.", href: "/plans/membership", linkLabel: "View Membership", icon: "users", visual: "community" },
        ],
      },
      {
        eyebrow: "GUIDANCE AND DELIVERY",
        title: "Escalate without changing products.",
        description: "The offer ladder changes the support level, not the audience or subscription identity.",
        layout: "centered-pair",
        cards: [
          { title: "VIP guidance", description: "Add onboarding, a personal roadmap, private calls, and recurring project reviews while you keep executing.", href: "/plans/vip", linkLabel: "View VIP", icon: "headphones" },
          { title: "Enterprise implementation", description: "Define a qualified scope when FiveMCoach needs to configure, debug, build, or deliver inside the project.", href: "/plans/enterprise", linkLabel: "View Enterprise", icon: "wrench" },
        ],
      },
    ],
    finalTitle: "Choose the problem first, then the support level.",
    finalDescription: "The Solutions hub routes you by the work you are trying to complete.",
    finalHref: "/solutions",
    finalLabel: "Explore solutions",
  },
  solutions: {
    id: "solutions",
    path: "/solutions",
    eyebrow: "SOLUTIONS BY CURRENT NEED",
    title: "Start from the work in front of you.",
    highlightedTitle: "Choose your route.",
    description: "FiveMCoach supports owners, developers, Tebex sellers, and teams improving an existing server through one offer ladder.",
    answer: "Pick the audience page that best describes your current job. You can change paths inside Membership without creating another subscription.",
    sections: [
      {
        eyebrow: "FOUR PRACTICAL ROUTES",
        title: "Use customer language, not product jargon.",
        description: "Each route explains the relevant problems, outcomes, boundaries, and recommended starting point.",
        layout: "visual-four",
        cards: [
          { title: "Server owners", description: "Build, launch, fix, operate, monetize, and grow a FiveM server.", href: "/for/server-owners", linkLabel: "For server owners", icon: "server", visual: "server-owner" },
          { title: "Developers", description: "Learn, debug, package, publish, and improve FiveM resources.", href: "/for/developers", linkLabel: "For developers", icon: "code", visual: "developer" },
          { title: "Tebex sellers", description: "Improve the product, store, documentation, compliance, support, and buying journey.", href: "/for/tebex-sellers", linkLabel: "For Tebex sellers", icon: "shopping-bag", visual: "tebex" },
          { title: "Existing servers", description: "Prioritize stability, performance, retention, economy, and technical-debt work.", href: "/for/existing-servers", linkLabel: "For existing servers", icon: "activity", visual: "existing-server" },
        ],
      },
      {
        eyebrow: "SCOPED HELP",
        title: "Bring in implementation only when the gap requires it.",
        description: "Public services and Enterprise begin with a defined need and clear boundaries.",
        layout: "centered-pair",
        cards: [
          { title: "Focused services", description: "Review available add-on work for a specific operational or technical need.", href: "/services", linkLabel: "Explore services", icon: "wrench" },
          { title: "Enterprise", description: "Apply for qualified, scoped implementation across server, script, Tebex, website, or community systems.", href: "/plans/enterprise", linkLabel: "Explore Enterprise", icon: "server" },
        ],
      },
    ],
    finalTitle: "Need to compare support levels?",
    finalDescription: "Plans explains exact prices, included support, exclusions, and next steps.",
    finalHref: "/plans",
    finalLabel: "Compare plans",
  },
  plans: {
    id: "plans",
    path: "/plans",
    eyebrow: "FIVEMCOACH PLANS",
    title: "One product. Three levels of support.",
    highlightedTitle: "Choose by delivery need.",
    description: "Membership is self-directed, VIP adds private guidance, and Enterprise covers qualified implementation scopes.",
    answer: "Choose Membership if you will do the work, VIP if you want recurring private guidance, or Enterprise if FiveMCoach needs to execute an agreed scope.",
    sections: [
      {
        eyebrow: "COMPARE THE OFFER LADDER",
        title: "Know the price, boundary, and next step before continuing.",
        description: "Membership and VIP are subscriptions. Enterprise is scoped after qualification.",
        cards: [
          { title: "Membership", meta: "€49 monthly or €399 yearly", description: `${publicPlanFeatureSummary("membership", 5)}. Private calls and implementation are excluded.`, href: "/plans/membership", linkLabel: "Review Membership" },
          { title: "VIP", meta: "€199 monthly or €1,669 yearly", description: "Everything in Membership plus onboarding, a personal roadmap, two private calls per month, and priority guidance. Implementation is excluded.", href: "/plans/vip", linkLabel: "Review VIP" },
          { title: "Enterprise", meta: "Scoped after qualification", description: "Defined implementation, configuration, debugging, or delivery. No work starts before scope and responsibilities are agreed.", href: "/plans/enterprise", linkLabel: "Review Enterprise" },
        ],
      },
    ],
    finalTitle: "Still unsure which level fits?",
    finalDescription: "Start with the Solutions hub and choose the route that matches your current work.",
    finalHref: "/solutions",
    finalLabel: "Find your route",
  },
};
