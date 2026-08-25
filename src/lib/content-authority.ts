import type { TopicCluster } from "@/lib/content-launch-policy";

export type ContentAudience =
  | "server_owner"
  | "developer"
  | "tebex_seller"
  | "existing_server";

export interface ContentEvidenceRecord {
  label: string;
  kind: "primary-source" | "first-party-method" | "disclosed-heuristic";
  claimScope: string;
  sourceUrls: readonly string[];
  reviewedAt: string;
}

/** Sources and first-party methods that the retained article contracts cite. */
export const CONTENT_EVIDENCE = {
  "fivem-official-server-setup": {
    label: "Cfx.re server setup and txAdmin documentation",
    kind: "primary-source",
    claimScope:
      "Supports the documented FXServer and txAdmin setup steps only; it does not support a launch-success or survival-rate claim.",
    sourceUrls: ["https://docs.fivem.net/docs/server-manual/setting-up-a-server/"],
    reviewedAt: "2026-08-19",
  },
  "fivemcoach-server-curriculum": {
    label: "FiveMCoach server-owner curriculum",
    kind: "first-party-method",
    claimScope:
      "Shows the sequence taught by FiveMCoach; it is an operating method, not outcome or causal evidence.",
    sourceUrls: ["/school"],
    reviewedAt: "2026-08-19",
  },
  "fivemcoach-sample-audit-method": {
    label: "FiveMCoach illustrative server audit method",
    kind: "first-party-method",
    claimScope:
      "Supports the visible diagnostic format and fix-order method only; it does not establish customer outcomes.",
    sourceUrls: ["/sample-audit"],
    reviewedAt: "2026-08-19",
  },
  "framework-planning-heuristics": {
    label: "Disclosed framework-selection planning heuristics",
    kind: "disclosed-heuristic",
    claimScope:
      "Maintainer documentation supports documented interfaces; catalog breadth and migration effort are not measured and must be inventoried for the reader's stack.",
    sourceUrls: [
      "https://docs.qbox.re/",
      "https://docs.qbcore.org/",
      "https://docs.esx-framework.org/",
      "/blog/qbcore-vs-qbox-vs-esx-framework-fit#evidence-notes",
    ],
    reviewedAt: "2026-08-19",
  },
  "cfx-resmon-performance-docs": {
    label: "Cfx.re resource monitor and profiler documentation",
    kind: "primary-source",
    claimScope:
      "Supports use of the documented diagnostic tools, not a universal performance threshold or guaranteed fix.",
    sourceUrls: [
      "https://docs.fivem.net/docs/scripting-manual/debugging/resource-monitor/",
      "https://docs.fivem.net/docs/scripting-manual/debugging/using-profiler/",
    ],
    reviewedAt: "2026-08-19",
  },
  "server-cost-planning-heuristics": {
    label: "Disclosed server-cost planning heuristics",
    kind: "disclosed-heuristic",
    claimScope:
      "Provides a quote-your-own-stack worksheet; no current vendor-quote sample, market range, or measured build-time dataset is claimed.",
    sourceUrls: ["/blog/how-much-does-a-fivem-server-cost#evidence-notes"],
    reviewedAt: "2026-08-19",
  },
  "cfx-tebex-monetization-policies": {
    label: "Cfx.re and Tebex monetization policies",
    kind: "primary-source",
    claimScope:
      "Supports the cited platform-policy interpretation at the review date; it is not legal advice and policies can change.",
    sourceUrls: ["https://fivem.net/terms", "https://www.tebex.io/legal/acceptable-use-policy"],
    reviewedAt: "2026-08-19",
  },
  "cfx-server-discovery-method": {
    label: "Cfx.re discovery surfaces plus disclosed FiveMCoach operating heuristics",
    kind: "first-party-method",
    claimScope:
      "Supports the named discovery surfaces and discloses channel ordering as an unmeasured operating heuristic.",
    sourceUrls: [
      "https://forum.cfx.re/c/server-development/server-bazaar/38",
      "/blog/how-to-advertise-fivem-server#evidence-notes",
    ],
    reviewedAt: "2026-08-19",
  },
  "cfx-event-security-docs": {
    label: "Cfx.re server-side event security guidance",
    kind: "primary-source",
    claimScope:
      "Supports server-side event validation guidance only; it does not prove any product prevents all abuse.",
    sourceUrls: ["https://docs.fivem.net/docs/developers/server-security/"],
    reviewedAt: "2026-08-19",
  },
  "zerotrust-partnership-disclosure": {
    label: "Visible FiveMCoach and ZeroTrust partnership disclosure",
    kind: "first-party-method",
    claimScope:
      "Supports disclosure of the commercial relationship only; it is not comparative product-performance evidence.",
    sourceUrls: ["/partners"],
    reviewedAt: "2026-08-19",
  },
} as const satisfies Record<string, ContentEvidenceRecord>;

export type ContentEvidenceId = keyof typeof CONTENT_EVIDENCE;

export interface ContentAuthorityRecord {
  slug: string;
  primaryIntent: string;
  audience: ContentAudience;
  cluster: TopicCluster["key"];
  pillarPath: `/blog/${string}`;
  spokePaths: readonly `/blog/${string}`[];
  siblingPaths: readonly [`/blog/${string}`, `/blog/${string}`];
  nextLearningPath: `/school/lessons/${string}`;
  commercialPath:
    | "/plans/membership"
    | "/for/developers"
    | "/for/tebex-sellers"
    | "/for/existing-servers";
  evidenceIds: readonly ContentEvidenceId[];
  limitation: string;
  authorId: "kishi";
  reviewerId: "kishi";
}

/** Explicit editorial relationships; ordering is intentional, never registry-derived. */
export const CONTENT_AUTHORITY = [
  {
    slug: "7-day-fivem-server-launch-playbook",
    primaryIntent: "how to launch a FiveM server",
    audience: "server_owner",
    cluster: "build-launch",
    pillarPath: "/blog/7-day-fivem-server-launch-playbook",
    spokePaths: ["/blog/fivem-server-fix-order-before-buying-scripts"],
    siblingPaths: [
      "/blog/fivem-server-fix-order-before-buying-scripts",
      "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
    ],
    nextLearningPath: "/school/lessons/artifacts-txadmin",
    commercialPath: "/plans/membership",
    evidenceIds: ["fivem-official-server-setup", "fivemcoach-server-curriculum"],
    limitation:
      "The seven-day sequence is a practical operating plan, not a measured success-rate claim. Hosting, framework, resource, and launch needs vary by stack.",
    authorId: "kishi",
    reviewerId: "kishi",
  },
  {
    slug: "fivem-server-fix-order-before-buying-scripts",
    primaryIntent: "what to check before buying more FiveM scripts",
    audience: "existing_server",
    cluster: "build-launch",
    pillarPath: "/blog/7-day-fivem-server-launch-playbook",
    spokePaths: [],
    siblingPaths: [
      "/blog/fix-fivem-server-lag-high-resmon-usage",
      "/blog/7-day-fivem-server-launch-playbook",
    ],
    nextLearningPath: "/school/lessons/read-console-txadmin-f8-errors",
    commercialPath: "/for/existing-servers",
    evidenceIds: ["fivemcoach-sample-audit-method"],
    limitation:
      "The fix order is a diagnostic sequence, not a guarantee. Confirm each finding against the server's logs, configuration, dependencies, and reproducible behavior.",
    authorId: "kishi",
    reviewerId: "kishi",
  },
  {
    slug: "qbcore-vs-qbox-vs-esx-framework-fit",
    primaryIntent: "QBCore vs Qbox vs ESX framework comparison",
    audience: "developer",
    cluster: "frameworks-development",
    pillarPath: "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
    spokePaths: [],
    siblingPaths: [
      "/blog/7-day-fivem-server-launch-playbook",
      "/blog/how-much-does-a-fivem-server-cost",
    ],
    nextLearningPath: "/school/lessons/frameworks",
    commercialPath: "/for/developers",
    evidenceIds: ["framework-planning-heuristics"],
    limitation:
      "Catalog breadth and migration effort are not measured here. Inventory every required resource, bridge, database change, and staff dependency; use maintainer documentation only for the interfaces it actually describes.",
    authorId: "kishi",
    reviewerId: "kishi",
  },
  {
    slug: "fix-fivem-server-lag-high-resmon-usage",
    primaryIntent: "how to fix FiveM server lag and high Resmon usage",
    audience: "existing_server",
    cluster: "performance",
    pillarPath: "/blog/fix-fivem-server-lag-high-resmon-usage",
    spokePaths: [],
    siblingPaths: [
      "/blog/fivem-server-fix-order-before-buying-scripts",
      "/blog/best-fivem-anticheat-2026",
    ],
    nextLearningPath: "/school/lessons/read-console-txadmin-f8-errors",
    commercialPath: "/for/existing-servers",
    evidenceIds: ["cfx-resmon-performance-docs"],
    limitation:
      "Resmon and profiler readings vary by client, server load, and reproduction case. Measure before and after each change instead of treating a threshold as universal.",
    authorId: "kishi",
    reviewerId: "kishi",
  },
  {
    slug: "how-much-does-a-fivem-server-cost",
    primaryIntent: "how much a FiveM server costs to run",
    audience: "server_owner",
    cluster: "hosting-cost",
    pillarPath: "/blog/how-much-does-a-fivem-server-cost",
    spokePaths: [],
    siblingPaths: [
      "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
      "/blog/fivem-monetization-rules",
    ],
    nextLearningPath: "/school/lessons/fivem-2026-orientation",
    commercialPath: "/plans/membership",
    evidenceIds: ["server-cost-planning-heuristics"],
    limitation:
      "No current vendor-quote sample or market-price range supports this page. Treat every cost comparison as a disclosed worksheet assumption and replace it with dated quotes, contract rates, and your own time estimate before purchasing.",
    authorId: "kishi",
    reviewerId: "kishi",
  },
  {
    slug: "fivem-monetization-rules",
    primaryIntent: "current FiveM server monetization rules",
    audience: "tebex_seller",
    cluster: "monetization-tebex",
    pillarPath: "/blog/fivem-monetization-rules",
    spokePaths: [],
    siblingPaths: [
      "/blog/how-to-advertise-fivem-server",
      "/blog/how-much-does-a-fivem-server-cost",
    ],
    nextLearningPath: "/school/lessons/tebex-compliance-refunds",
    commercialPath: "/for/tebex-sellers",
    evidenceIds: ["cfx-tebex-monetization-policies"],
    limitation:
      "Platform and monetization rules can change. Verify the current Cfx.re and Tebex requirements before publishing or changing a package; this is not legal advice.",
    authorId: "kishi",
    reviewerId: "kishi",
  },
  {
    slug: "how-to-advertise-fivem-server",
    primaryIntent: "how to advertise and promote a FiveM server",
    audience: "existing_server",
    cluster: "growth-retention",
    pillarPath: "/blog/how-to-advertise-fivem-server",
    spokePaths: [],
    siblingPaths: [
      "/blog/fivem-monetization-rules",
      "/blog/best-fivem-anticheat-2026",
    ],
    nextLearningPath: "/school/lessons/discord-community-ops-kit",
    commercialPath: "/for/existing-servers",
    evidenceIds: ["cfx-server-discovery-method"],
    limitation:
      "Channel ordering and cadence are disclosed operating heuristics, not measured acquisition guarantees. Track retention and qualified joins before increasing spend.",
    authorId: "kishi",
    reviewerId: "kishi",
  },
  {
    slug: "best-fivem-anticheat-2026",
    primaryIntent: "how to choose the best FiveM anticheat",
    audience: "existing_server",
    cluster: "security-operations",
    pillarPath: "/blog/best-fivem-anticheat-2026",
    spokePaths: [],
    siblingPaths: [
      "/blog/fix-fivem-server-lag-high-resmon-usage",
      "/blog/how-to-advertise-fivem-server",
    ],
    nextLearningPath: "/school/lessons/anti-cheat-evaluation-matrix",
    commercialPath: "/for/existing-servers",
    evidenceIds: ["cfx-event-security-docs", "zerotrust-partnership-disclosure"],
    limitation:
      "No security control prevents every abuse case. FiveMCoach has a disclosed ZeroTrust partnership; readers should evaluate alternatives against their own requirements.",
    authorId: "kishi",
    reviewerId: "kishi",
  },
] as const satisfies readonly ContentAuthorityRecord[];

export function contentAuthorityForSlug(slug: string): ContentAuthorityRecord | undefined {
  return CONTENT_AUTHORITY.find((record) => record.slug === slug);
}
