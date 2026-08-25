import { describe, expect, it } from "vitest";
import { POSTS } from "@/content/blog/posts";
import { CONTENT_AUTHORITY, CONTENT_EVIDENCE } from "@/lib/content-authority";
import {
  LAUNCH_READY_STATIC_SLUGS,
  SEARCH_INTENT_OWNERS,
  TOPIC_CLUSTERS,
} from "@/lib/content-launch-policy";
import { PUBLIC_HUB_PAGES } from "@/lib/public-hubs";
import { PUBLIC_FOOTER_NAVIGATION, publicNavigationDestinations } from "@/lib/marketing-navigation";
import { indexablePublicPages } from "@/lib/public-page-registry";
import { resolveRouteDisposition } from "@/lib/public-routes";
import { getLessonLookup } from "@/lib/curriculum";

describe("clean-launch content quality", () => {
  it("gives every retained guide a unique intent surface and authority contract", () => {
    const posts = POSTS.filter((post) => LAUNCH_READY_STATIC_SLUGS.has(post.slug));
    expect(posts).toHaveLength(LAUNCH_READY_STATIC_SLUGS.size);
    expect(new Set(posts.map((post) => post.title)).size).toBe(posts.length);
    expect(new Set(posts.map((post) => post.description)).size).toBe(posts.length);
    const declaredQueries = posts.flatMap((post) =>
      post.primaryQueryCluster.map((query) => query.trim().toLowerCase()),
    );
    expect(new Set(declaredQueries).size).toBe(declaredQueries.length);
    const retainedPaths = new Set(posts.map((post) => `/blog/${post.slug}`));
    expect(new Set(CONTENT_AUTHORITY.map((record) => record.primaryIntent)).size).toBe(
      CONTENT_AUTHORITY.length,
    );

    for (const post of posts) {
      const authority = CONTENT_AUTHORITY.find((record) => record.slug === post.slug);
      expect(authority, post.slug).toBeDefined();
      expect(post.aiAnswerTarget.trim().length, post.slug).toBeGreaterThan(40);
      expect(post.author.name, post.slug).toBe("Kishi");
      expect(post.reviewedBy?.name, post.slug).toBe("Kishi");
      expect(authority?.authorId).toBe("kishi");
      expect(authority?.reviewerId).toBe("kishi");
      expect(authority?.primaryIntent.trim().length, post.slug).toBeGreaterThan(10);
      expect(authority?.audience, post.slug).toMatch(
        /^(server_owner|developer|tebex_seller|existing_server)$/,
      );
      expect(authority?.evidenceIds.length, post.slug).toBeGreaterThan(0);
      for (const evidenceId of authority?.evidenceIds ?? []) {
        expect(CONTENT_EVIDENCE, `${post.slug}: ${evidenceId}`).toHaveProperty(evidenceId);
      }
      expect(authority?.siblingPaths).toHaveLength(2);
      expect(new Set(authority?.siblingPaths).size).toBe(2);
      expect(authority?.siblingPaths).not.toContain(`/blog/${post.slug}`);
      for (const relatedPath of [
        ...(authority?.siblingPaths ?? []),
        ...(authority?.spokePaths ?? []),
      ]) {
        expect(retainedPaths.has(relatedPath), `${post.slug}: ${relatedPath}`).toBe(true);
      }
      expect(authority?.nextLearningPath).toMatch(/^\/school\/lessons\//);
      expect(
        getLessonLookup(authority?.nextLearningPath.split("/").at(-1) ?? ""),
        `${post.slug}: ${authority?.nextLearningPath}`,
      ).not.toBeNull();
      expect(authority?.commercialPath).toMatch(/^\/(plans|for)\//);
      expect(resolveRouteDisposition(authority?.commercialPath ?? "")).toEqual({
        disposition: "index",
      });
    }
  });

  it("keeps one unique pillar per cluster and links every retained spoke from its pillar contract", () => {
    expect(new Set(TOPIC_CLUSTERS.map((cluster) => cluster.pillarPath)).size).toBe(7);
    for (const cluster of TOPIC_CLUSTERS) {
      const records = CONTENT_AUTHORITY.filter((record) => record.cluster === cluster.key);
      expect(records.length, cluster.key).toBeGreaterThan(0);
      expect(records.some((record) => `/blog/${record.slug}` === cluster.pillarPath)).toBe(true);
      for (const record of records) expect(record.pillarPath).toBe(cluster.pillarPath);
      const pillar = records.find((record) => `/blog/${record.slug}` === cluster.pillarPath);
      expect(pillar?.spokePaths).toEqual(
        records
          .filter((record) => record !== pillar)
          .map((record) => `/blog/${record.slug}`),
      );
    }
  });

  it("uses explicit, relevant relationships instead of registry-order neighbors", () => {
    expect(CONTENT_AUTHORITY.slice(0, 3)).toMatchObject([
      {
        slug: "7-day-fivem-server-launch-playbook",
        siblingPaths: [
          "/blog/fivem-server-fix-order-before-buying-scripts",
          "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
        ],
      },
      {
        slug: "fivem-server-fix-order-before-buying-scripts",
        siblingPaths: [
          "/blog/fix-fivem-server-lag-high-resmon-usage",
          "/blog/7-day-fivem-server-launch-playbook",
        ],
      },
      {
        slug: "qbcore-vs-qbox-vs-esx-framework-fit",
        siblingPaths: [
          "/blog/7-day-fivem-server-launch-playbook",
          "/blog/how-much-does-a-fivem-server-cost",
        ],
      },
    ]);
  });

  it("keeps every editorial sibling relationship reciprocal", () => {
    for (const record of CONTENT_AUTHORITY) {
      const sourcePath = `/blog/${record.slug}`;
      for (const siblingPath of record.siblingPaths) {
        const sibling = CONTENT_AUTHORITY.find(
          (candidate) => `/blog/${candidate.slug}` === siblingPath,
        );
        expect(sibling, `${record.slug}: ${siblingPath}`).toBeDefined();
        expect(sibling?.siblingPaths, `${record.slug} ↔ ${siblingPath}`).toContain(sourcePath);
      }
    }
  });

  it("assigns one canonical owner to every high-risk search intent", () => {
    expect(SEARCH_INTENT_OWNERS.map((record) => record.intent)).toEqual([
      "server setup overview",
      "server launch plan",
      "framework comparison",
      "resource installation and learning",
      "private FiveM coaching",
      "FiveM development service",
      "server hosting cost",
      "server hardware requirements",
      "commercial offer comparison",
    ]);
    expect(new Set(SEARCH_INTENT_OWNERS.map((record) => record.canonicalPath)).size).toBe(
      SEARCH_INTENT_OWNERS.length,
    );
    expect(SEARCH_INTENT_OWNERS.filter((record) => record.launchState === "index")).toHaveLength(8);
    expect(
      SEARCH_INTENT_OWNERS.find((record) => record.intent === "server hardware requirements"),
    ).toMatchObject({ launchState: "withheld", canonicalPath: "/blog/fivem-server-hardware-requirements-by-player-count" });
  });

  it("keeps branded offer articles on product owners and hardware withheld", () => {
    expect(resolveRouteDisposition("/blog/fivem-coach-pricing")).toMatchObject({
      disposition: "redirect",
      redirectTarget: "/plans",
    });
    expect(resolveRouteDisposition("/blog/fivem-coach-memberships")).toMatchObject({
      disposition: "redirect",
      redirectTarget: "/plans",
    });
    expect(resolveRouteDisposition("/blog/fivem-coach-features")).toMatchObject({
      disposition: "redirect",
      redirectTarget: "/product",
    });
    expect(resolveRouteDisposition("/blog/fivem-coach-who-its-for")).toMatchObject({
      disposition: "redirect",
      redirectTarget: "/solutions",
    });
    expect(
      resolveRouteDisposition("/blog/fivem-server-hardware-requirements-by-player-count"),
    ).toEqual({ disposition: "noindex" });
    expect(
      new Set<string>(CONTENT_AUTHORITY.map((record) => record.slug)).has(
        "fivem-server-hardware-requirements-by-player-count",
      ),
    ).toBe(false);
  });

  it("keeps every internal evidence reference on the canonical launch graph", () => {
    for (const [evidenceId, evidence] of Object.entries(CONTENT_EVIDENCE)) {
      expect(["primary-source", "first-party-method", "disclosed-heuristic"]).toContain(
        evidence.kind,
      );
      expect(evidence.claimScope.length, evidenceId).toBeGreaterThan(20);
      expect(evidence.sourceUrls.length, evidenceId).toBeGreaterThan(0);
      for (const sourceUrl of evidence.sourceUrls) {
        if (!sourceUrl.startsWith("/")) continue;
        const path = sourceUrl.split("#")[0];
        expect(resolveRouteDisposition(path), `${evidenceId}: ${path}`).toEqual({
          disposition: "index",
        });
      }
    }
    expect(CONTENT_EVIDENCE["framework-planning-heuristics"]).toMatchObject({
      kind: "disclosed-heuristic",
    });
    expect(CONTENT_EVIDENCE["server-cost-planning-heuristics"]).toMatchObject({
      kind: "disclosed-heuristic",
    });
  });

  it("keeps every indexable acquisition page reachable from navigation or its declared hub", () => {
    const direct = new Set([
      ...publicNavigationDestinations(),
      ...PUBLIC_FOOTER_NAVIGATION.flatMap((column) => column.links.map((link) => link.href.split("?")[0])),
    ]);
    const hubLinks = new Set(
      Object.values(PUBLIC_HUB_PAGES).flatMap((hub) => [
        ...hub.sections.flatMap((section) => section.cards.map((card) => card.href.split(/[?#]/)[0])),
        hub.finalHref.split(/[?#]/)[0],
      ]),
    );

    for (const page of indexablePublicPages()) {
      if (page.path === "/") continue;
      expect(
        direct.has(page.path) || hubLinks.has(page.path) || page.parentHub === "/blog",
        `${page.path} is orphaned`,
      ).toBe(true);
    }
  });
});
