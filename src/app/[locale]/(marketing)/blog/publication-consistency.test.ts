import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const BLOG_ROOT = join(
  process.cwd(),
  "src/app/[locale]/(marketing)/blog",
);

describe("blog publication consistency wiring", () => {
  it("routes every static discovery surface through the launch-ready inventory", () => {
    const category = readFileSync(
      join(BLOG_ROOT, "category/[slug]/page.tsx"),
      "utf8",
    );
    const author = readFileSync(
      join(BLOG_ROOT, "authors/[slug]/page.tsx"),
      "utf8",
    );
    const article = readFileSync(join(BLOG_ROOT, "[slug]/page.tsx"), "utf8");

    expect(category).toContain("launchReadyStaticPosts(POSTS)");
    expect(category).toContain("ARCHIVE_STATIC_POSTS.filter");
    expect(author).toContain("launchReadyStaticPosts(POSTS)");
    expect(article).toContain("launchReadyStaticPosts(POSTS)");
    expect(article).toContain("isLaunchApprovedContent");
  });

  it("redirects the duplicate Kishi blog archive to the registry-backed owner", () => {
    const author = readFileSync(
      join(BLOG_ROOT, "authors/[slug]/page.tsx"),
      "utf8",
    );

    expect(author).toContain("publicAuthorArchivePath(slug)");
    expect(author).toContain("permanentRedirect(");
  });

  it("degrades database-backed public pages without throwing", () => {
    const index = readFileSync(join(BLOG_ROOT, "page.tsx"), "utf8");
    const category = readFileSync(
      join(BLOG_ROOT, "category/[slug]/page.tsx"),
      "utf8",
    );
    const article = readFileSync(join(BLOG_ROOT, "[slug]/page.tsx"), "utf8");

    expect(index).not.toContain("throw error");
    expect(category).not.toContain("throw error");
    expect(article).not.toContain("throw error");
  });
});
