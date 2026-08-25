import { describe, expect, it } from "vitest";
import { POSTS } from "@/content/blog/posts";
import {
  LAUNCH_READY_STATIC_SLUGS,
  TOPIC_CLUSTERS,
  isLaunchApprovedArticleHref,
  isLaunchApprovedContent,
  launchReadyStaticPosts,
} from "@/lib/content-launch-policy";
import { LEGACY_GONE_PATHS } from "@/lib/legacy-redirects";

describe("English static blog content policy", () => {
  it("assigns exactly one retained pillar to each approved cluster", () => {
    expect(TOPIC_CLUSTERS.map((cluster) => cluster.key)).toEqual([
      "build-launch",
      "frameworks-development",
      "performance",
      "hosting-cost",
      "monetization-tebex",
      "growth-retention",
      "security-operations",
    ]);
    expect(new Set(TOPIC_CLUSTERS.map((cluster) => cluster.pillarPath)).size).toBe(7);
    const staticSlugs = new Set(POSTS.map((post) => post.slug));
    for (const cluster of TOPIC_CLUSTERS) {
      expect(staticSlugs.has(cluster.pillarPath.replace("/blog/", ""))).toBe(true);
    }
  });

  it("approves exactly the eight reviewed static posts", () => {
    expect([...LAUNCH_READY_STATIC_SLUGS]).toEqual([
      "7-day-fivem-server-launch-playbook",
      "qbcore-vs-qbox-vs-esx-framework-fit",
      "fix-fivem-server-lag-high-resmon-usage",
      "how-much-does-a-fivem-server-cost",
      "fivem-monetization-rules",
      "how-to-advertise-fivem-server",
      "best-fivem-anticheat-2026",
      "fivem-server-fix-order-before-buying-scripts",
    ]);
    expect(launchReadyStaticPosts(POSTS).map((post) => post.slug)).toHaveLength(8);
    expect(
      isLaunchApprovedContent({
        source: "static",
        slug: "fivem-server-hardware-requirements-by-player-count",
      }),
    ).toBe(false);
  });

  it("denies database and Opinly posts until both quality and explicit review approve them", () => {
    const qaPassingArticle = {
      slug: "db-ready-looking",
      title: "A complete database guide",
      metaTitle: "Complete database guide",
      metaDescription:
        "A complete database-authored guide with enough metadata to pass the existing hard editorial checks safely.",
      excerpt: "A sufficiently descriptive article excerpt for the public card and archive surfaces.",
      canonicalUrl: "",
      noindex: false,
      heroImage: "/image.webp",
      authorName: "Kishi",
      reviewerName: "Kishi",
      category: "Frameworks",
      cluster: "frameworks-development",
      pillarPath: "/blog/qbcore-vs-qbox-vs-esx-framework-fit",
      funnelStage: "tofu",
      targetQueryTheme: "database launch quality",
      primaryCta: "membership",
      quickAnswer: "A".repeat(120),
      bodyMd: `| Check | Result |\n| --- | --- |\n| QA | Pass |\n${"A".repeat(1500)}`,
      checklistMd: "- First\n- Second\n- Third",
      tableMd: "| Check | Result |\n| --- | --- |\n| QA | Pass |",
      commonMistakesMd: "A".repeat(120),
      quasarOpinionMd: "A".repeat(120),
      relatedSlugsJson: '["one","two"]',
      readingTime: 8,
    };

    expect(
      isLaunchApprovedContent({ source: "database", article: qaPassingArticle }),
    ).toBe(false);
    expect(
      isLaunchApprovedContent({
        source: "database",
        article: { ...qaPassingArticle, noindex: true },
      }),
    ).toBe(false);
    expect(
      isLaunchApprovedContent({
        source: "opinly",
        slug: "opinly-ready-looking",
        qualityAdapterApproved: true,
      }),
    ).toBe(false);
  });

  it("keeps the statistics candidate withheld even when a caller supplies dynamic approval evidence", () => {
    expect(
      isLaunchApprovedArticleHref(
        "/blog/fivem-server-statistics",
        new Set(["fivem-server-statistics"]),
      ),
    ).toBe(false);
  });

  it("keeps the retired Reem case study gone and out of the static registry", () => {
    expect(POSTS.map((post) => post.slug)).not.toContain(
      "how-to-become-a-fivem-developer-reem-case-study",
    );
    expect(LEGACY_GONE_PATHS).toContain(
      "/blog/how-to-become-a-fivem-developer-reem-case-study",
    );
  });
});
