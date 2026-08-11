// Topic clusters for the /blog hub. Groups the granular per-post categories
// (Frameworks, Compatibility, Performance, Tebex, ...) into a small set of
// navigable topics, each pointing at its strongest existing pillar guide.
//
// This is the hub side of a hub-and-spoke internal-link structure: the index
// links out to pillar guides with descriptive anchors, while the filterable
// grid below still exposes every post. Blurbs describe real coverage and never
// promise rankings, traffic, or results. No em dashes in any user-facing string.

export interface TopicCluster {
  key: string;
  title: string;
  blurb: string;
  /** Granular post categories that roll up into this cluster (used for counts). */
  categories: readonly string[];
  /** Locale-relative path to the pillar page this hub card points at. */
  pillarPath: string;
  /** Descriptive anchor text for the pillar link. */
  pillarAnchor: string;
}

export const TOPIC_CLUSTERS: readonly TopicCluster[] = [
  {
    key: "frameworks",
    title: "Frameworks & compatibility",
    blurb:
      "Choose QBCore, ESX, or QBox by what your build actually needs, then keep your scripts from fighting each other.",
    categories: ["Frameworks", "Compatibility", "FiveM Development"],
    pillarPath: "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
    pillarAnchor: "QBCore vs QBox vs ESX: which framework fits",
  },
  {
    key: "monetization",
    title: "Monetization & Tebex",
    blurb:
      "Price perks players actually want and stay inside FiveM's paid-content rules while you do it.",
    categories: ["Monetization", "Tebex"],
    pillarPath: "/blog/fivem-monetization-rules",
    pillarAnchor: "The FiveM monetization rules in plain English",
  },
  {
    key: "performance",
    title: "Performance & optimization",
    blurb:
      "Find the resource hogs and server.cfg settings that quietly cap your player count.",
    categories: ["Performance", "Maintenance", "Troubleshooting"],
    pillarPath: "/blog/fivem-server-cfg-performance-checklist",
    pillarAnchor: "The server.cfg performance checklist",
  },
  {
    key: "launch",
    title: "Launch readiness",
    blurb:
      "Run the fix-order checklist so launch day is boring, in the good way.",
    categories: ["Launch Readiness", "Server X-Ray", "Playbook"],
    pillarPath: "/blog/fivem-server-fix-order-before-buying-scripts",
    pillarAnchor: "The fix-order checklist before you buy scripts",
  },
  {
    key: "growth",
    title: "Growth & retention",
    blurb:
      "Turn first-night visitors into regulars and move lurkers from Discord into the game.",
    categories: ["Server Growth", "Community"],
    pillarPath: "/blog/how-to-advertise-fivem-server",
    pillarAnchor: "How to advertise a FiveM server",
  },
  {
    key: "hosting",
    title: "Hosting & cost",
    blurb:
      "What a stable FiveM server really costs to run, and where to host it without overpaying.",
    categories: ["Hosting", "Server Budget"],
    pillarPath: "/fivem-server-cost",
    pillarAnchor: "What a FiveM server actually costs",
  },
];

/**
 * Count how many index cards fall into each cluster, keyed by cluster.key.
 * A card matches when its (granular) category is listed in the cluster. Cards
 * whose category maps to no cluster still appear in the grid below.
 */
export function clusterCounts(
  cardCategories: readonly string[],
): Record<string, number> {
  const catToKey = new Map<string, string>();
  for (const c of TOPIC_CLUSTERS) {
    for (const cat of c.categories) catToKey.set(cat, c.key);
  }
  const counts: Record<string, number> = {};
  for (const c of TOPIC_CLUSTERS) counts[c.key] = 0;
  for (const cat of cardCategories) {
    const key = catToKey.get(cat);
    if (key) counts[key] += 1;
  }
  return counts;
}

