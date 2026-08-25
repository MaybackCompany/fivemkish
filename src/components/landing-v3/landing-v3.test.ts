import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { isLandingV3PreviewEnabled } from "@/lib/landing-v3";
import { LANDING_OFFER_V3, offerPlan } from "./offer-v3";
import englishMessages from "@/messages/en.json";

const previousFlag = process.env.FIVEMCOACH_OFFER_V3_PREVIEW;

afterEach(() => {
  if (previousFlag === undefined) delete process.env.FIVEMCOACH_OFFER_V3_PREVIEW;
  else process.env.FIVEMCOACH_OFFER_V3_PREVIEW = previousFlag;
});

describe("Landing V3 preview gate and offer", () => {
  it("keeps Landing V3 canonical regardless of the retired preview flag", () => {
    delete process.env.FIVEMCOACH_OFFER_V3_PREVIEW;
    expect(isLandingV3PreviewEnabled()).toBe(true);
    process.env.FIVEMCOACH_OFFER_V3_PREVIEW = "false";
    expect(isLandingV3PreviewEnabled()).toBe(true);
  });

  it("retains the compatibility seam for an explicit true value", () => {
    process.env.FIVEMCOACH_OFFER_V3_PREVIEW = "true";
    expect(isLandingV3PreviewEnabled()).toBe(true);
  });

  it("keeps the approved arithmetic and annual default", () => {
    expect(LANDING_OFFER_V3.defaultPeriod).toBe("annual");
    const membership = offerPlan("membership").prices.annual;
    const vip = offerPlan("vip").prices.annual;
    expect(membership).toMatchObject({ amountMinor: 39900, equivalentMonthlyMinor: 3325, savingMinor: 18900 });
    expect(vip).toMatchObject({ amountMinor: 166900, equivalentMonthlyMinor: 13908, savingMinor: 71900 });
    expect(49 * 12 - 399).toBe(189);
    expect(199 * 12 - 1669).toBe(719);
  });

  it("maps preview purchases to the documented legacy tiers", () => {
    const membership = offerPlan("membership").previewDestination;
    const vip = offerPlan("vip").previewDestination;
    expect(membership.monthly).toContain("tier=pro&billing=monthly");
    expect(membership.annual).toContain("tier=pro&billing=yearly");
    expect(vip.monthly).toContain("tier=elite&billing=monthly");
    expect(vip.annual).toContain("tier=elite&billing=yearly");
  });

  it("does not include unsupported rating or server-launch proof in preview copy", () => {
    const previewCopy = JSON.stringify(englishMessages.landingV3);
    expect(previewCopy).not.toMatch(/4\.9\s*\/\s*5|230\s+(?:reviews|members)|2[,.]?000\s+(?:servers|servidores)/i);
  });

  it("keeps the active tour and community copy inside observable boundaries", () => {
    const activeCopy = JSON.stringify({
      hero: englishMessages.landingV3.hero,
      tour: englishMessages.landingV3.tour,
      ecosystem: englishMessages.landingV3.ecosystem,
    });

    expect(activeCopy).not.toMatch(/2[- ]minute|two-minute/i);
    expect(activeCopy).not.toMatch(/already solved what|already shipped what/i);
    expect(englishMessages.landingV3.hero).toMatchObject({
      title: "Learn FiveM. Build your project. Know what comes next.",
      secondary: "See Plans & Pricing",
      micro: "Free plan finder. Six questions. No account required.",
    });
    expect(englishMessages.landingV3.ecosystem.body).toMatch(/frameworks|tools|workflows/i);
  });

  it("routes the secondary hero action to pricing instead of the unavailable tour", () => {
    const heroSource = readFileSync(
      join(process.cwd(), "src", "components", "landing-v3", "LandingV3Hero.tsx"),
      "utf8",
    );

    expect(heroSource).toContain('href="#pricing"');
    expect(heroSource).not.toContain('href="#tour"');
  });

  it("does not present the retired Quasar video as current product evidence", () => {
    const productTourSource = readFileSync(
      join(process.cwd(), "src", "components", "landing-v3", "ProductTour.tsx"),
      "utf8",
    );

    expect(productTourSource).not.toMatch(/HeroVideoPreview|EMBED_SRC|VIDEO_ID|lv3-tour-player/);
  });

  it("mounts the approved conversion narrative, restores the hero logo cloud, and retires the tour", () => {
    const landingSource = readFileSync(
      join(process.cwd(), "src", "components", "landing-v3", "LandingV3.tsx"),
      "utf8",
    );
    const sections = [
      "<LandingV3Hero",
      "<EcosystemLogoCloud",
      "<ImmediateProof",
      "<LandingV3Journey",
      "<ProblemContrast",
      "<CommunityAuthority",
      "<FiveMCoachMethod",
      "<HelpLevels",
      "<TestimonialsSection",
      "<SupportLevers",
      "<EcosystemNetworkSection",
      "<PricingV3",
      "<TrustSection",
      "<FaqFinalV3",
    ];

    let previous = -1;
    for (const section of sections) {
      const index = landingSource.indexOf(section);
      expect(index, `${section} is missing or out of order`).toBeGreaterThan(previous);
      previous = index;
    }
    expect(landingSource).not.toContain("<ProductTour");
  });

});
