import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import BlogPostPage from "@/app/[locale]/(marketing)/blog/[slug]/page";
import { CONTENT_AUTHORITY, CONTENT_EVIDENCE } from "@/lib/content-authority";

vi.mock("next/font/google", () => ({
  Instrument_Sans: () => ({ variable: "font-instrument" }),
  JetBrains_Mono: () => ({ variable: "font-mono" }),
  Source_Serif_4: () => ({ variable: "font-serif" }),
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("not found");
  },
}));

vi.mock("@/i18n/navigation", async () => {
  const React = await import("react");
  return {
    Link: ({ href, ...props }: { href: string } & Record<string, unknown>) =>
      React.createElement("a", { href, ...props }),
  };
});

vi.mock("@/lib/blog-public", () => ({
  blogSettings: vi.fn(async () => ({ titleTemplate: "%s | FiveMCoach" })),
  publicArticleRefs: vi.fn(async () => []),
  publishedArticleBySlug: vi.fn(async () => null),
  publishedArticleCards: vi.fn(async () => []),
}));

describe("retained article authority links", () => {
  it("renders the complete authority contract on all eight retained guides", async () => {
    for (const authority of CONTENT_AUTHORITY) {
      const page = await BlogPostPage({
        params: Promise.resolve({ locale: "en", slug: authority.slug }),
      });
      const html = renderToStaticMarkup(page);
      const siblingPaths: readonly string[] = authority.siblingPaths;
      const requiredPaths = [
        ...siblingPaths,
        ...authority.spokePaths.filter(
          (path) => !siblingPaths.includes(path),
        ),
        authority.nextLearningPath,
        authority.commercialPath,
      ];
      if (
        authority.pillarPath !== `/blog/${authority.slug}` &&
        !siblingPaths.includes(authority.pillarPath)
      ) {
        requiredPaths.push(authority.pillarPath);
      }

      expect(new Set(requiredPaths).size, `${authority.slug}: unique contract links`).toBe(
        requiredPaths.length,
      );
      for (const path of requiredPaths) {
        expect(html, `${authority.slug} must render ${path}`).toContain(`href="${path}"`);
      }
      expect(html).toContain("Reviewed by Kishi");
      expect(html).toContain(`data-primary-intent="${authority.primaryIntent}"`);
      expect(html).toContain(`data-audience="${authority.audience}"`);
      expect(html).toContain(`data-evidence-ids="${authority.evidenceIds.join(" ")}"`);
      expect(html).toContain(renderToStaticMarkup(authority.limitation));

      expect(requiredPaths).toHaveLength(4);
      for (const evidenceId of authority.evidenceIds) {
        const evidence = CONTENT_EVIDENCE[evidenceId];
        expect(html, `${authority.slug}: ${evidenceId} label`).toContain(
          renderToStaticMarkup(evidence.label),
        );
        expect(html, `${authority.slug}: ${evidenceId} scope`).toContain(
          renderToStaticMarkup(evidence.claimScope),
        );
        for (const sourceUrl of evidence.sourceUrls) {
          expect(html, `${authority.slug}: ${evidenceId} ${sourceUrl}`).toContain(
            `href="${sourceUrl}"`,
          );
        }
      }
    }
  });
});
