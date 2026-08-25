import { describe, expect, it } from "vitest";
import { articleToBlocks } from "@/lib/blog-blocks/from-markdown";
import { BLOG_CTAS, runQaChecks, type BlogArticleInput } from "@/lib/blog-qa";

const article: BlogArticleInput = {
  slug: "reviewed-guide",
  title: "A reviewed FiveM guide",
  metaTitle: "A reviewed FiveM guide",
  metaDescription: "A reviewed operational guide with enough descriptive context for the search result snippet.",
  excerpt: "A reviewed operational guide with evidence-safe guidance for FiveM server owners.",
  authorName: "Kishi",
  reviewerName: "FiveMCoach team",
  category: "Operations",
  cluster: "operations",
  pillarPath: "/blog",
  funnelStage: "mofu",
  targetQueryTheme: "reviewed FiveM operations guide",
  primaryCta: "build-with-quasar",
  quickAnswer: "A".repeat(120),
  bodyMd: "B".repeat(1500),
  checklistMd: "- One\n- Two\n- Three",
  tableMd: "| A | B |\n| --- | --- |\n| 1 | 2 |",
  commonMistakesMd: "C".repeat(120),
  quasarOpinionMd: "D".repeat(120),
  relatedSlugsJson: '["one","two"]',
  readingTime: 5,
};

describe("dynamic blog public brand boundary", () => {
  it("keeps legacy storage keys but emits only FiveMCoach labels and qualification CTAs", () => {
    const opinion = runQaChecks(article).find((check) => check.id === "opinion");
    const blocks = articleToBlocks({
      ...article,
      stepsMd: "",
      pricingJson: "[]",
      leadMagnetJson: "{}",
      faqJson: "[]",
      sourcesJson: "[]",
    });
    const output = JSON.stringify({ opinion, blocks, cta: BLOG_CTAS["build-with-quasar"] });

    expect(output).toContain("FiveMCoach perspective");
    expect(output).toContain("Check Enterprise fit");
    expect(output).toContain("/apply?offer=enterprise&path=server_owner&source=blog");
    expect(output).not.toMatch(/Quasar|checkout\\?tier=enterprise/i);
  });
});
