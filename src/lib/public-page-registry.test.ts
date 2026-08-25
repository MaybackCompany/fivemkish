import { describe, expect, it } from "vitest";
import { publicNavigationDestinations } from "@/lib/marketing-navigation";
import {
  PUBLIC_PAGE_REGISTRY,
  indexablePublicPages,
  publicPageRecordForPath,
} from "@/lib/public-page-registry";
import {
  resolveRouteDisposition,
  STATIC_SITEMAP_PAGES,
} from "@/lib/public-routes";

describe("canonical public page registry", () => {
  it("owns every static sitemap page exactly once", () => {
    const sitemapPaths = STATIC_SITEMAP_PAGES.map((page) => page.path || "/").sort();
    const registryPaths = indexablePublicPages()
      .filter((page) => page.pageType !== "article")
      .map((page) => page.path)
      .sort();

    expect(registryPaths).toEqual(sitemapPaths);
    expect(new Set(PUBLIC_PAGE_REGISTRY.map((page) => page.path)).size).toBe(
      PUBLIC_PAGE_REGISTRY.length,
    );
  });

  it("registers every navbar destination in the public graph", () => {
    for (const href of publicNavigationDestinations()) {
      if (href.startsWith("/#")) {
        expect(publicPageRecordForPath("/")).toBeDefined();
      } else {
        const record = publicPageRecordForPath(href);
        if (record) {
          expect(record.canonical).toBe(href);
        } else {
          expect(resolveRouteDisposition(href)).toMatchObject({ disposition: "index" });
        }
      }
    }
  });

  it("requires explicit approval evidence for dynamic article disposition", () => {
    expect(publicPageRecordForPath("/blog/a-real-guide")).toBeUndefined();
    expect(resolveRouteDisposition("/blog/a-real-guide")).toMatchObject({
      disposition: "noindex",
    });
    expect(
      resolveRouteDisposition("/blog/a-real-guide", {
        indexEvidence: "approved-dynamic-blog",
      }),
    ).toMatchObject({
      disposition: "index",
    });
    expect(resolveRouteDisposition("/blog/fivem-coach-pricing")).toMatchObject({
      disposition: "redirect",
      redirectTarget: "/plans",
    });
  });

  it("gives every indexable page an intent, canonical, and parent contract", () => {
    for (const page of indexablePublicPages()) {
      expect(page.primaryIntent.trim().length).toBeGreaterThan(4);
      expect(page.canonical).toBe(page.path);
      if (page.path !== "/") expect(page.parentHub).not.toBeNull();
    }
  });

  it("does not claim withheld static testimonials as customer-story evidence", () => {
    const stories = publicPageRecordForPath("/customer-stories");
    expect(stories?.evidenceIds ?? []).not.toContain("approved-testimonials");
    expect(stories?.evidenceIds ?? []).not.toContain("reem-case-study");
    expect(stories?.primaryIntent).toMatch(/evidence policy|consented stories/i);
    expect(stories?.primaryIntent).not.toMatch(/approved.*stories|testimonials|outcomes|results/i);
  });

  it("keeps About evidence within the active founder and offer records", () => {
    const about = publicPageRecordForPath("/about");
    expect(about?.evidenceIds).toEqual(["founder-profile", "offer-contract"]);
    expect(about?.evidenceIds).not.toContain("quasar-provenance");
  });

  it("keeps the public mistakes diagnostic outside index discovery", () => {
    const mistakes = publicPageRecordForPath("/mistakes");
    expect(mistakes?.disposition).toBe("noindex");
    expect(mistakes?.sitemap).toBeUndefined();
    expect(resolveRouteDisposition("/mistakes")).toMatchObject({
      disposition: "noindex",
    });
  });
});
