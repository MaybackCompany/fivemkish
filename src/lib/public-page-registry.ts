import type { AudiencePath } from "@/lib/audience-path";

export type PublicPageDisposition =
  | "index"
  | "noindex"
  | "private"
  | "redirect"
  | "gone";

export type PublicParentHub = "/product" | "/solutions" | "/plans" | "/about" | "/blog" | null;

export interface PublicPageRecord {
  path: string;
  locale: string;
  pageType: string;
  primaryIntent: string;
  parentHub: PublicParentHub;
  cluster?: string;
  audience?: AudiencePath;
  disposition: PublicPageDisposition;
  canonical?: string;
  redirectTarget?: string;
  navigationPlacement?: "top-level" | "dropdown" | "hub-only";
  authorId?: string;
  reviewerId?: string;
  evidenceIds?: string[];
  sitemap?: {
    changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
    priority: number;
  };
}

const editorial = {
  authorId: "kishi",
  reviewerId: "kishi",
} as const;

/**
 * English clean-launch acquisition graph.
 *
 * Dynamic articles are resolved by the canonical route resolver after their
 * publication/index policy approves them. This registry deliberately contains no auth,
 * database, Stripe, Next.js, or Node imports so route policy can consume it at
 * the edge.
 */
export const PUBLIC_PAGE_REGISTRY: readonly PublicPageRecord[] = [
  {
    path: "/",
    locale: "en",
    pageType: "landing",
    primaryIntent: "Understand FiveMCoach and choose the right next step",
    parentHub: null,
    disposition: "index",
    canonical: "/",
    navigationPlacement: "top-level",
    ...editorial,
    evidenceIds: ["offer-contract", "rendered-landing"],
    sitemap: { changeFrequency: "weekly", priority: 1 },
  },
  {
    path: "/product",
    locale: "en",
    pageType: "hub",
    primaryIntent: "Understand FiveMCoach learning, AI answers, private guidance, and implementation",
    parentHub: "/product",
    disposition: "index",
    canonical: "/product",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["offer-contract"],
    sitemap: { changeFrequency: "monthly", priority: 0.9 },
  },
  {
    path: "/solutions",
    locale: "en",
    pageType: "hub",
    primaryIntent: "Choose a FiveMCoach path based on the work that needs doing",
    parentHub: "/solutions",
    disposition: "index",
    canonical: "/solutions",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["audience-contract"],
    sitemap: { changeFrequency: "monthly", priority: 0.9 },
  },
  {
    path: "/plans",
    locale: "en",
    pageType: "hub",
    primaryIntent: "Compare Membership, VIP, and Enterprise",
    parentHub: "/plans",
    disposition: "index",
    canonical: "/plans",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["offer-contract", "pricing-matrix"],
    sitemap: { changeFrequency: "monthly", priority: 0.92 },
  },
  {
    path: "/affiliates",
    locale: "en",
    pageType: "program",
    primaryIntent: "Understand and apply to the FiveMCoach affiliate program",
    parentHub: "/product",
    disposition: "index",
    canonical: "/affiliates",
    navigationPlacement: "hub-only",
    ...editorial,
    evidenceIds: ["affiliate-policy"],
    sitemap: { changeFrequency: "monthly", priority: 0.72 },
  },
  {
    path: "/contact",
    locale: "en",
    pageType: "contact",
    primaryIntent: "Contact FiveMCoach about a product or support question",
    parentHub: "/product",
    disposition: "index",
    canonical: "/contact",
    navigationPlacement: "hub-only",
    ...editorial,
    sitemap: { changeFrequency: "monthly", priority: 0.7 },
  },
  {
    path: "/about",
    locale: "en",
    pageType: "company",
    primaryIntent: "Understand who operates FiveMCoach, what it does, and how its offers are structured",
    parentHub: "/about",
    disposition: "index",
    canonical: "/about",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["founder-profile", "offer-contract"],
    sitemap: { changeFrequency: "monthly", priority: 0.72 },
  },
  {
    path: "/authors",
    locale: "en",
    pageType: "author-index",
    primaryIntent: "Find the people responsible for FiveMCoach editorial guidance and review",
    parentHub: "/about",
    disposition: "index",
    canonical: "/authors",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["founder-profile", "content-registry"],
    sitemap: { changeFrequency: "monthly", priority: 0.58 },
  },
  {
    path: "/partners",
    locale: "en",
    pageType: "partnerships",
    primaryIntent: "Review verified FiveMCoach partnerships and propose a relevant collaboration",
    parentHub: "/about",
    disposition: "index",
    canonical: "/partners",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["zerotrust-announcement"],
    sitemap: { changeFrequency: "monthly", priority: 0.62 },
  },
  {
    path: "/careers",
    locale: "en",
    pageType: "careers",
    primaryIntent: "Understand how FiveM practitioners can express interest in working with FiveMCoach",
    parentHub: "/about",
    disposition: "index",
    canonical: "/careers",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["founder-profile"],
    sitemap: { changeFrequency: "monthly", priority: 0.52 },
  },
  {
    path: "/socials",
    locale: "en",
    pageType: "social-directory",
    primaryIntent: "Find the official FiveMCoach community, video, editorial, and contact channels",
    parentHub: "/about",
    disposition: "index",
    canonical: "/socials",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["canonical-social-destinations"],
    sitemap: { changeFrequency: "monthly", priority: 0.54 },
  },
  {
    path: "/customer-stories",
    locale: "en",
    pageType: "evidence",
    primaryIntent: "Review the FiveMCoach evidence policy and any consented stories",
    parentHub: "/product",
    disposition: "index",
    canonical: "/customer-stories",
    navigationPlacement: "dropdown",
    ...editorial,
    sitemap: { changeFrequency: "monthly", priority: 0.76 },
  },
  {
    path: "/mistakes",
    locale: "en",
    pageType: "diagnostic",
    primaryIntent: "Review seven operational patterns through a disclosed planning heuristic",
    parentHub: "/blog",
    cluster: "growth-retention",
    audience: "existing_server",
    disposition: "noindex",
    canonical: "/mistakes",
    navigationPlacement: "hub-only",
    ...editorial,
    evidenceIds: ["visible-diagnostic"],
  },
  {
    path: "/sample-audit",
    locale: "en",
    pageType: "evidence",
    primaryIntent: "Preview how a FiveM server review turns project context into a prioritized fix order",
    parentHub: "/blog",
    cluster: "performance",
    audience: "existing_server",
    disposition: "index",
    canonical: "/sample-audit",
    navigationPlacement: "hub-only",
    ...editorial,
    evidenceIds: ["illustrative-sample-audit"],
    sitemap: { changeFrequency: "monthly", priority: 0.74 },
  },
  {
    path: "/services",
    locale: "en",
    pageType: "service-catalog",
    primaryIntent: "Request a defined FiveM implementation scope",
    parentHub: "/solutions",
    disposition: "index",
    canonical: "/services",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["service-catalog"],
    sitemap: { changeFrequency: "monthly", priority: 0.76 },
  },
  {
    path: "/school",
    locale: "en",
    pageType: "learning-hub",
    primaryIntent: "Explore structured FiveM learning paths and lesson previews",
    parentHub: "/product",
    disposition: "index",
    canonical: "/school",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["curriculum-registry"],
    sitemap: { changeFrequency: "weekly", priority: 0.8 },
  },
  {
    path: "/for/server-owners",
    locale: "en",
    pageType: "audience",
    primaryIntent: "Build, launch, fix, monetize, and grow a FiveM server",
    parentHub: "/solutions",
    cluster: "build-launch",
    audience: "server_owner",
    disposition: "index",
    canonical: "/for/server-owners",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["audience-contract", "offer-contract"],
    sitemap: { changeFrequency: "monthly", priority: 0.84 },
  },
  {
    path: "/for/developers",
    locale: "en",
    pageType: "audience",
    primaryIntent: "Learn, debug, package, and publish FiveM resources",
    parentHub: "/solutions",
    cluster: "frameworks-development",
    audience: "developer",
    disposition: "index",
    canonical: "/for/developers",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["audience-contract", "offer-contract"],
    sitemap: { changeFrequency: "monthly", priority: 0.84 },
  },
  {
    path: "/for/tebex-sellers",
    locale: "en",
    pageType: "audience",
    primaryIntent: "Improve FiveM script packaging, Tebex store quality, support, and conversion",
    parentHub: "/solutions",
    cluster: "monetization-tebex",
    audience: "tebex_seller",
    disposition: "index",
    canonical: "/for/tebex-sellers",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["audience-contract", "offer-contract"],
    sitemap: { changeFrequency: "monthly", priority: 0.82 },
  },
  {
    path: "/for/existing-servers",
    locale: "en",
    pageType: "audience",
    primaryIntent: "Improve an existing FiveM server's stability, retention, economy, and technical debt",
    parentHub: "/solutions",
    cluster: "performance",
    audience: "existing_server",
    disposition: "index",
    canonical: "/for/existing-servers",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["audience-contract", "offer-contract"],
    sitemap: { changeFrequency: "monthly", priority: 0.82 },
  },
  {
    path: "/plans/membership",
    locale: "en",
    pageType: "plan",
    primaryIntent: "Evaluate the FiveMCoach Membership DIY offer",
    parentHub: "/plans",
    disposition: "index",
    canonical: "/plans/membership",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["offer-contract", "pricing-matrix"],
    sitemap: { changeFrequency: "monthly", priority: 0.9 },
  },
  {
    path: "/plans/vip",
    locale: "en",
    pageType: "plan",
    primaryIntent: "Evaluate FiveMCoach VIP private guidance and reviews",
    parentHub: "/plans",
    disposition: "index",
    canonical: "/plans/vip",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["offer-contract", "pricing-matrix"],
    sitemap: { changeFrequency: "monthly", priority: 0.88 },
  },
  {
    path: "/plans/enterprise",
    locale: "en",
    pageType: "plan",
    primaryIntent: "Qualify a scoped FiveM implementation request",
    parentHub: "/plans",
    disposition: "index",
    canonical: "/plans/enterprise",
    navigationPlacement: "dropdown",
    ...editorial,
    evidenceIds: ["offer-contract", "enterprise-qualification"],
    sitemap: { changeFrequency: "monthly", priority: 0.84 },
  },
  {
    path: "/blog",
    locale: "en",
    pageType: "hub",
    primaryIntent: "Browse evidence-led FiveM guides by problem and topic",
    parentHub: "/blog",
    disposition: "index",
    canonical: "/blog",
    navigationPlacement: "top-level",
    ...editorial,
    evidenceIds: ["content-registry"],
    sitemap: { changeFrequency: "weekly", priority: 0.68 },
  },
  {
    path: "/authors/kishi",
    locale: "en",
    pageType: "author",
    primaryIntent: "Review the founder's identity, experience, and editorial responsibility",
    parentHub: "/about",
    disposition: "index",
    canonical: "/authors/kishi",
    navigationPlacement: "hub-only",
    ...editorial,
    evidenceIds: ["founder-profile"],
    sitemap: { changeFrequency: "monthly", priority: 0.55 },
  },
] as const;

export function indexablePublicPages(): readonly PublicPageRecord[] {
  return PUBLIC_PAGE_REGISTRY.filter((page) => page.disposition === "index");
}

export function publicPageRecordForPath(path: string): PublicPageRecord | undefined {
  const normalized = path === "/" ? "/" : path.replace(/\/+$/, "");
  return PUBLIC_PAGE_REGISTRY.find((page) => page.path === normalized);
}
