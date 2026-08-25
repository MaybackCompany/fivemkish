import {
  canPublish,
  runQaChecks,
  type BlogArticleInput,
} from "@/lib/blog-qa";
import {
  FIVEM_SERVER_STATISTICS_CANDIDATE,
  FIVEM_SERVER_STATISTICS_SLUG,
  statisticsPublicationAllowsSlug,
  statisticsPublicationContractAllowsSlug,
} from "@/lib/statistics-contract";

export interface TopicCluster {
  key:
    | "build-launch"
    | "frameworks-development"
    | "performance"
    | "hosting-cost"
    | "monetization-tebex"
    | "growth-retention"
    | "security-operations";
  title: string;
  blurb: string;
  categories: readonly string[];
  pillarPath: `/blog/${string}`;
  pillarAnchor: string;
}

export interface SearchIntentOwner {
  intent:
    | "server setup overview"
    | "server launch plan"
    | "framework comparison"
    | "resource installation and learning"
    | "private FiveM coaching"
    | "FiveM development service"
    | "server hosting cost"
    | "server hardware requirements"
    | "commercial offer comparison";
  canonicalPath: string;
  launchState: "index" | "withheld";
  boundary: string;
}

/**
 * Canonical owners for the query families most likely to cannibalize one
 * another. A withheld owner reserves the intent without publishing an
 * under-evidenced page or allowing another route to drift into that job.
 */
export const SEARCH_INTENT_OWNERS: readonly SearchIntentOwner[] = [
  {
    intent: "server setup overview",
    canonicalPath: "/for/server-owners",
    launchState: "index",
    boundary: "Audience overview; it links to the launch plan and School rather than duplicating either.",
  },
  {
    intent: "server launch plan",
    canonicalPath: "/blog/7-day-fivem-server-launch-playbook",
    launchState: "index",
    boundary: "Sequenced, evidence-led launch guide; it does not sell implementation as the answer.",
  },
  {
    intent: "framework comparison",
    canonicalPath: "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
    launchState: "index",
    boundary: "Decision comparison only; installation and training stay in School.",
  },
  {
    intent: "resource installation and learning",
    canonicalPath: "/school",
    launchState: "index",
    boundary: "Structured learning and previews; it does not compete with framework comparison intent.",
  },
  {
    intent: "private FiveM coaching",
    canonicalPath: "/plans/vip",
    launchState: "index",
    boundary: "Recurring private guidance and reviews, explicitly excluding implementation.",
  },
  {
    intent: "FiveM development service",
    canonicalPath: "/services",
    launchState: "index",
    boundary: "Defined implementation scopes; Enterprise qualification remains the plan decision page.",
  },
  {
    intent: "server hosting cost",
    canonicalPath: "/blog/how-much-does-a-fivem-server-cost",
    launchState: "index",
    boundary: "Operating-cost model with current-price limitations; not a hosting-provider sales page.",
  },
  {
    intent: "server hardware requirements",
    canonicalPath: "/blog/fivem-server-hardware-requirements-by-player-count",
    launchState: "withheld",
    boundary: "Reserved until measured methodology and citations support a distinct hardware-capacity guide.",
  },
  {
    intent: "commercial offer comparison",
    canonicalPath: "/plans",
    launchState: "index",
    boundary: "Membership, VIP, and Enterprise comparison; individual plan pages own detailed evaluation.",
  },
] as const;

export const TOPIC_CLUSTERS: readonly TopicCluster[] = [
  {
    key: "build-launch",
    title: "Build and launch",
    blurb: "Move from host and framework decisions to a launch checklist you can verify.",
    categories: ["Launch Readiness", "Server X-Ray", "Playbook", "Guides", "FiveM Basics"],
    pillarPath: "/blog/7-day-fivem-server-launch-playbook",
    pillarAnchor: "Use the FiveM server launch playbook",
  },
  {
    key: "frameworks-development",
    title: "Frameworks and development",
    blurb: "Choose a framework, keep dependencies compatible, and debug resources methodically.",
    categories: ["Frameworks", "Compatibility", "FiveM Development", "Scripts"],
    pillarPath: "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
    pillarAnchor: "Compare QBCore, QBox, and ESX by fit",
  },
  {
    key: "performance",
    title: "Performance and diagnostics",
    blurb: "Use logs, Resmon, and a measured fix order before changing hardware or scripts.",
    categories: ["Performance", "Maintenance", "Troubleshooting"],
    pillarPath: "/blog/fix-fivem-server-lag-high-resmon-usage",
    pillarAnchor: "Diagnose FiveM server lag and high Resmon usage",
  },
  {
    key: "hosting-cost",
    title: "Hosting, hardware, and cost",
    blurb: "Model startup and operating costs before choosing a host or buying a stack.",
    categories: ["Hosting", "Server Budget", "Server Management"],
    pillarPath: "/blog/how-much-does-a-fivem-server-cost",
    pillarAnchor: "Review the full FiveM server cost model",
  },
  {
    key: "monetization-tebex",
    title: "Monetization and Tebex",
    blurb: "Plan packages, support boundaries, and store decisions against the current rules.",
    categories: ["Monetization", "Tebex"],
    pillarPath: "/blog/fivem-monetization-rules",
    pillarAnchor: "Read the FiveM monetization rules in plain language",
  },
  {
    key: "growth-retention",
    title: "Growth and retention",
    blurb: "Fix the player journey before spending more on temporary visibility.",
    categories: ["Server Growth", "Community", "Retention"],
    pillarPath: "/blog/how-to-advertise-fivem-server",
    pillarAnchor: "Build a practical FiveM server promotion loop",
  },
  {
    key: "security-operations",
    title: "Security and operations",
    blurb: "Evaluate anticheat and operating controls by coverage, maintenance, and recovery needs.",
    categories: ["Security", "Partnerships", "Hiring"],
    pillarPath: "/blog/best-fivem-anticheat-2026",
    pillarAnchor: "Evaluate FiveM anticheat options and tradeoffs",
  },
] as const;

export const LAUNCH_READY_STATIC_SLUGS: ReadonlySet<string> = new Set([
  ...TOPIC_CLUSTERS.map((cluster) => cluster.pillarPath.slice("/blog/".length)),
  "fivem-server-fix-order-before-buying-scripts",
]);

export const REVIEWED_DYNAMIC_SLUGS: {
  database: readonly string[];
  opinly: readonly string[];
} = {
  database: [],
  opinly: [],
} as const;

export type ContentLaunchCandidate =
  | { source: "static"; slug: string }
  | {
      source: "database";
      article: BlogArticleInput & { noindex: boolean };
    }
  | {
      source: "opinly";
      slug: string;
      qualityAdapterApproved: boolean;
    };

export function isLaunchApprovedContent(candidate: ContentLaunchCandidate): boolean {
  const slug = candidate.source === "database" ? candidate.article.slug : candidate.slug;
  if (
    !statisticsPublicationAllowsSlug(
      slug,
      FIVEM_SERVER_STATISTICS_CANDIDATE,
      new Date(),
      candidate.source === "database" ? candidate.article : undefined,
    )
  ) return false;
  if (candidate.source === "static") {
    return LAUNCH_READY_STATIC_SLUGS.has(candidate.slug);
  }
  if (candidate.source === "database") {
    return (
      !candidate.article.noindex &&
      REVIEWED_DYNAMIC_SLUGS.database.includes(candidate.article.slug) &&
      canPublish(runQaChecks(candidate.article))
    );
  }
  return (
    candidate.qualityAdapterApproved &&
    REVIEWED_DYNAMIC_SLUGS.opinly.includes(candidate.slug)
  );
}

/**
 * Body links do not carry enough source data to re-run dynamic QA. Callers may
 * therefore supply only slugs already approved through isLaunchApprovedContent.
 */
export function isLaunchApprovedArticleHref(
  href: string,
  approvedDynamicSlugs?: ReadonlySet<string>,
): boolean {
  const blogSlug = href.trim().match(
    /^(?:https?:\/\/(?:www\.)?fivemcoach\.com)?\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?blog\/([^/?#]+)/i,
  )?.[1];
  if (
    blogSlug === FIVEM_SERVER_STATISTICS_SLUG &&
    !statisticsPublicationContractAllowsSlug(blogSlug)
  ) return false;
  if (
    blogSlug &&
    !statisticsPublicationAllowsSlug(blogSlug) &&
    approvedDynamicSlugs?.has(blogSlug) !== true
  ) return false;
  return (
    !blogSlug ||
    isLaunchApprovedContent({ source: "static", slug: blogSlug }) ||
    approvedDynamicSlugs?.has(blogSlug) === true
  );
}

export function isLaunchReadyStaticPost(slug: string): boolean {
  return isLaunchApprovedContent({ source: "static", slug });
}

export function launchReadyStaticPosts<T extends { slug: string }>(posts: readonly T[]): T[] {
  return posts.filter((post) => isLaunchReadyStaticPost(post.slug));
}

export function clusterCounts(cardCategories: readonly string[]): Record<string, number> {
  const categoryToKey = new Map<string, string>();
  for (const cluster of TOPIC_CLUSTERS) {
    for (const category of cluster.categories) categoryToKey.set(category, cluster.key);
  }

  const counts = Object.fromEntries(TOPIC_CLUSTERS.map((cluster) => [cluster.key, 0]));
  for (const category of cardCategories) {
    const key = categoryToKey.get(category);
    if (key) counts[key] += 1;
  }
  return counts;
}
