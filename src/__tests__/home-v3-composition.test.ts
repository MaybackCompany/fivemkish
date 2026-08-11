import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SAMPLE_XRAY_AVAILABLE } from "@/lib/sample-xray";

const read = (relativePath: string) =>
  readFileSync(join(process.cwd(), "src", relativePath), "utf8");

describe("gated Home V3 composition", () => {
  it("exists as the seven-section architecture in the approved order", () => {
    const source = read("components/home-v3/HomeV3.tsx");
    const sections = [
      "<HomeV3Hero",
      "<HomeV3Proof",
      "<HomeV3Problem",
      "<XrayWalkthrough",
      "<HomeV3Routes",
      "<HomeV3Closing",
      "<HomeV3Faq",
    ];
    let previous = -1;
    for (const section of sections) {
      const index = source.indexOf(section);
      expect(index, `${section} is missing`).toBeGreaterThan(previous);
      previous = index;
    }
  });

  it("does not reactivate Home V3 before the Phase 1 gate", () => {
    for (const livePath of [
      "components/landing-v2/LandingV2.tsx",
      "app/[locale]/LandingPage.tsx",
      "app/[locale]/page.tsx",
    ]) {
      expect(read(livePath), livePath).not.toContain("HomeV3");
    }
  });

  it("does not bring retired sections into the new composition", () => {
    const source = read("components/home-v3/HomeV3.tsx");
    for (const retired of [
      "HelpLevel",
      "VslSection",
      "TeamPartner",
      "BentoPerksSection",
      "Testimonials",
      "PlanFinder",
      "StickyBuyBar",
    ]) {
      expect(source).not.toContain(retired);
    }
  });

  it("keeps sample proof hidden while /sample-audit is only a redirect", () => {
    const route = read("app/[locale]/sample-audit/page.tsx");
    expect(route).toContain("permanentRedirect(");
    expect(SAMPLE_XRAY_AVAILABLE).toBe(false);
  });

  it("keeps the walkthrough keyboard-operable and media optional", () => {
    const source = read("components/home-v3/XrayWalkthrough.tsx");
    for (const behavior of [
      'role="tablist"',
      'role="tab"',
      'role="tabpanel"',
      'event.key === "ArrowRight"',
      'event.key === "ArrowLeft"',
      'event.key === "Home"',
      'event.key === "End"',
      "active.media &&",
      "useReducedMotion",
    ]) {
      expect(source, `walkthrough lost ${behavior}`).toContain(behavior);
    }
  });

  it("keeps the approved CTA topology and omits unsupported review proof", () => {
    const actionFiles = [
      "components/home-v3/HomeV3Nav.tsx",
      "components/home-v3/HomeV3Hero.tsx",
      "components/home-v3/XrayWalkthrough.tsx",
      "components/home-v3/HomeV3Closing.tsx",
    ];
    const primaryCount = actionFiles.reduce(
      (count, file) => count + (read(file).match(/<XrayOfferCta\b/g)?.length ?? 0),
      0,
    );
    expect(primaryCount).toBe(4);

    const source = read("components/home-v3/HomeV3.tsx");
    expect(source).not.toMatch(/4\.9|230 reviews/i);
    expect(source).toContain('localizedPath(locale, "/company-information")');
    expect(source).toContain("SiteFooter");
  });
});

