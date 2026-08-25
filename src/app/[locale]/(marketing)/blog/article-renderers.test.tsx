import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { BlogArticle } from "@/generated/prisma/client";
import type { OpinlyFullPost } from "@/lib/opinly";
import { DbArticle } from "./[slug]/DbArticle";
import { OpinlyArticle } from "./[slug]/OpinlyArticle";

vi.mock("next/font/google", () => ({
  Instrument_Sans: () => ({ variable: "font-instrument" }),
  Source_Serif_4: () => ({ variable: "font-source-serif" }),
  JetBrains_Mono: () => ({ variable: "font-jetbrains" }),
}));

vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");
  return {
    Link: ({ href, ...props }: { href: string } & Record<string, unknown>) =>
      React.createElement("a", { href, ...props }),
  };
});

const dbArticle: BlogArticle = {
  id: "article-1",
  slug: "qbox-inventory-migration",
  title: "How to migrate Qbox inventory safely",
  metaTitle: "Qbox inventory migration",
  metaDescription: "A practical migration guide.",
  excerpt: "Move the inventory without breaking resource startup order.",
  canonicalUrl: "",
  noindex: false,
  authorName: "Kishi",
  authorRole: "FiveMCoach founder",
  reviewerName: "FiveMCoach team",
  reviewerRole: "Technical review",
  category: "Frameworks",
  cluster: "frameworks",
  pillarPath: "/blog",
  funnelStage: "mofu",
  targetQueryTheme: "qbox inventory migration",
  primaryCta: "",
  secondaryCta: "",
  stickyCtaMode: "off",
  stickyCtaLabel: "",
  stickyCtaHref: "",
  heroImage: "/images/blog/fivem-server-guide-2026.webp",
  ogImage: "",
  videoUrl: "",
  readingTime: 7,
  quickAnswer: "Load qbx_core before ox_inventory and remove the legacy bridge.",
  bodyMd: `## Check startup order

[Approved static guide](/blog/best-fivem-anticheat-2026)

[Withheld guide](/blog/fivem-server-hardware-requirements-by-player-count)

[Approved dynamic guide](/blog/reviewed-dynamic-guide)

[Membership plans](/plans)`,
  checklistMd: "- Back up the database",
  tableMd: "",
  commonMistakesMd: "",
  quasarOpinionMd: "",
  faqJson: JSON.stringify([{ q: "Should I keep the legacy bridge?", a: "No, remove it after migration." }]),
  sourcesJson: "[]",
  relatedSlugsJson: "[]",
  pricingJson: "[]",
  leadMagnetJson: "{}",
  stepsMd: "",
  blocksJson: "[]",
  status: "published",
  publishedAt: new Date("2026-08-10T00:00:00.000Z"),
  scheduledAt: null,
  viewCount: 42,
  createdAt: new Date("2026-08-09T00:00:00.000Z"),
  updatedAt: new Date("2026-08-11T00:00:00.000Z"),
};

const opinlyPost: OpinlyFullPost = {
  title: "Fix a FiveM resource conflict",
  slug: "fix-resource-conflict",
  description: "Find the conflicting dependency and validate the fix.",
  metaTitle: "Fix a FiveM resource conflict",
  metaDescription: "A practical FiveM troubleshooting guide.",
  titleFile: null,
  firstPublishedAt: "2026-08-10T00:00:00.000Z",
  modifiedAt: "2026-08-11T00:00:00.000Z",
  author: {
    name: "Kishi",
    slug: "kishi",
    fileKey: null,
    bio: "FiveMCoach founder and FiveM builder.",
  },
  category: { slug: "frameworks", name: "Frameworks", description: "FiveM framework guidance." },
  tags: [{ slug: "qbox", name: "Qbox" }],
  faqs: [{ question: "What should I check first?", answer: "Check resource startup order." }],
  content: {
    type: "doc",
    content: [
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Check dependencies" }] },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Approved static guide",
            marks: [{ type: "link", attrs: { href: "/blog/best-fivem-anticheat-2026" } }],
          },
          { type: "text", text: " " },
          {
            type: "text",
            text: "Withheld guide",
            marks: [
              {
                type: "link",
                attrs: { href: "/blog/fivem-server-hardware-requirements-by-player-count" },
              },
            ],
          },
          { type: "text", text: " " },
          {
            type: "text",
            text: "Approved dynamic guide",
            marks: [{ type: "link", attrs: { href: "/blog/reviewed-dynamic-guide" } }],
          },
          { type: "text", text: " " },
          {
            type: "text",
            text: "Membership plans",
            marks: [{ type: "link", attrs: { href: "/plans" } }],
          },
        ],
      },
    ],
  },
};

describe("database and Opinly article renderers", () => {
  it("renders a database article through the Tailark shell with every editorial extension", () => {
    const html = renderToStaticMarkup(
      <DbArticle
        article={dbArticle}
        locale="en"
        related={[{ slug: "next-guide", title: "Next migration guide", meta: "Frameworks" }]}
        approvedDynamicSlugs={new Set(["reviewed-dynamic-guide"])}
      />,
    );

    expect(html).toContain('data-template="grid-2-blog-article-one"');
    expect(html).toContain('cssSelector":[".dek"]');
    expect(html).toContain('class="dek ');
    expect(html).toContain("/images/blog/fivem-server-guide-2026.webp");
    expect(html).toContain("Kishi");
    expect(html).toContain("August 11, 2026");
    expect(html).toContain("Check startup order");
    expect(html).toContain("On this page");
    expect(html).toContain("Share");
    expect(html).toContain("Next migration guide");
    expect(html).toContain("Get one useful FiveM decision next.");
    expect(html).toContain("Should I keep the legacy bridge?");
    expect(html).toContain('href="/blog/best-fivem-anticheat-2026"');
    expect(html).not.toContain(
      'href="/blog/fivem-server-hardware-requirements-by-player-count"',
    );
    expect(html).toContain("Withheld guide");
    expect(html).toContain('href="/blog/reviewed-dynamic-guide"');
    expect(html).toContain('href="/plans"');
  });

  it("applies the article-link gate to stored database paragraph blocks", () => {
    const html = renderToStaticMarkup(
      <DbArticle
        article={{
          ...dbArticle,
          blocksJson: JSON.stringify([
            {
              id: "body-links",
              type: "p",
              html: [
                '<a href="/blog/best-fivem-anticheat-2026">Approved static guide</a>',
                '<a href="/blog/fivem-server-hardware-requirements-by-player-count">Withheld guide</a>',
                '<a href="/blog/reviewed-dynamic-guide">Approved dynamic guide</a>',
                '<a href="/plans">Membership plans</a>',
              ].join(" "),
            },
          ]),
        }}
        locale="en"
        related={[]}
        approvedDynamicSlugs={new Set(["reviewed-dynamic-guide"])}
      />,
    );

    expect(html).toContain('href="/blog/best-fivem-anticheat-2026"');
    expect(html).not.toContain(
      'href="/blog/fivem-server-hardware-requirements-by-player-count"',
    );
    expect(html).toContain("Withheld guide");
    expect(html).toContain('href="/blog/reviewed-dynamic-guide"');
    expect(html).toContain('href="/plans"');
  });

  it("normalizes legacy database opinion and CTA keys at the public boundary", () => {
    const html = renderToStaticMarkup(
      <DbArticle
        article={{
          ...dbArticle,
          quasarOpinionMd: "This FiveMCoach perspective explains the operational tradeoff without promising a result.".repeat(2),
          primaryCta: "build-with-quasar",
        }}
        locale="en"
        related={[]}
        approvedDynamicSlugs={new Set()}
      />,
    );

    expect(html).toContain("FiveMCoach perspective");
    expect(html).toContain("Check Enterprise fit");
    expect(html).toContain("/apply?offer=enterprise&amp;path=server_owner&amp;source=blog");
    expect(html).not.toMatch(/Quasar|checkout\?tier=enterprise/i);
  });

  it("renders an Opinly article through the Tailark shell with every editorial extension", () => {
    const html = renderToStaticMarkup(
      <OpinlyArticle
        post={opinlyPost}
        locale="en"
        url="https://fivemcoach.com/blog/fix-resource-conflict"
        related={[{ slug: "server-startup-order", title: "Server startup order", meta: "Frameworks" }]}
        approvedDynamicSlugs={new Set(["reviewed-dynamic-guide"])}
      />,
    );

    expect(html).toContain('data-template="grid-2-blog-article-one"');
    expect(html).toContain("/images/blog/");
    expect(html).toContain("Kishi");
    expect(html).toContain("August 11, 2026");
    expect(html).toContain("Check dependencies");
    expect(html).toContain("On this page");
    expect(html).toContain("Share");
    expect(html).toContain("Server startup order");
    expect(html).toContain("Want one useful FiveM decision in your inbox?");
    expect(html).toContain("What should I check first?");
    expect(html).toContain('href="/blog/best-fivem-anticheat-2026"');
    expect(html).not.toContain(
      'href="/blog/fivem-server-hardware-requirements-by-player-count"',
    );
    expect(html).toContain("Withheld guide");
    expect(html).toContain('href="/blog/reviewed-dynamic-guide"');
    expect(html).toContain('href="/plans"');
  });
});
