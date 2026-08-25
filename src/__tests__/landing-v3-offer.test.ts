import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LANDING_OFFER_V3, offerPlan } from "@/components/landing-v3/offer-v3";
import { isLandingV3PreviewEnabled } from "@/lib/landing-v3";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import englishMessages from "@/messages/en.json";

const ROOT = process.cwd();
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");
const locales = ["en", "es", "fr", "de", "pt-BR"] as const;

describe("Landing V3 commercial experience", () => {
  it("is the canonical homepage in every environment", () => {
    expect(isLandingV3PreviewEnabled()).toBe(true);
  });

  it("keeps the locked display prices and annual arithmetic", () => {
    const membership = offerPlan("membership");
    const vip = offerPlan("vip");

    expect(LANDING_OFFER_V3.defaultPeriod).toBe("annual");
    expect(membership.prices.monthly?.amountMinor).toBe(4_900);
    expect(membership.prices.annual).toMatchObject({
      amountMinor: 39_900,
      equivalentMonthlyMinor: 3_325,
      savingMinor: 18_900,
    });
    expect(vip.prices.monthly?.amountMinor).toBe(19_900);
    expect(vip.prices.annual).toMatchObject({
      amountMinor: 166_900,
      equivalentMonthlyMinor: 13_908,
      savingMinor: 71_900,
    });
  });

  it("keeps every rendered Membership benefit inside the canonical feature contract", () => {
    const membership = offerPlan("membership");
    const monthly = membership.benefitKeysByPeriod?.monthly ?? [];
    const annual = membership.benefitKeysByPeriod?.annual ?? [];
    const copy = englishMessages.landingV3.pricing.plans.membership.benefits as Record<string, string>;

    expect(monthly.map((key) => copy[key])).toEqual(PUBLIC_PLAN_PAGES.membership.features);
    expect(annual.map((key) => copy[key])).toEqual(PUBLIC_PLAN_PAGES.membership.features);
    expect([...monthly, ...annual]).not.toEqual(expect.arrayContaining(["diagnosis", "startingPlan", "earlyAccess"]));
    expect(annual).toEqual(monthly);
  });

  it("derives every public offer name and plan URL from the canonical registry", () => {
    for (const id of ["membership", "vip", "enterprise"] as const) {
      expect(offerPlan(id)).toMatchObject({
        publicName: PUBLIC_PLAN_PAGES[id].publicName,
        path: PUBLIC_PLAN_PAGES[id].path,
      });
    }
  });

  it("uses compatibility destinations without creating a fourth public offer", () => {
    expect(offerPlan("membership").previewDestination.annual).toContain("tier=pro");
    expect(offerPlan("vip").previewDestination.annual).toContain("tier=elite");
    expect(offerPlan("enterprise").previewDestination.custom).toContain("offer=enterprise");
    expect(LANDING_OFFER_V3.plans.map((plan) => plan.id)).toEqual([
      "membership",
      "vip",
      "enterprise",
    ]);
  });

  it("renders V3 directly and keeps the canonical homepage index policy", () => {
    const landingPage = read("src/app/[locale]/LandingPage.tsx");
    const page = read("src/app/[locale]/page.tsx");

    expect(landingPage).toContain("<LandingV3 />");
    expect(landingPage).not.toContain("<LandingV2 />");
    expect(page).toContain("robots: shared.robots");
    expect(page).not.toContain("index: false");
  });

  it("keeps the supported route as a four-step icon ladder", () => {
    const problem = read("src/components/landing-v3/ProblemContrast.tsx");

    expect(problem).toContain('key: "direction"');
    expect(problem).toContain('key: "context"');
    expect(problem).toContain('key: "playbook"');
    expect(problem).toContain('key: "launch"');
    expect(problem).toContain("lv3-momentum-chart__milestone");
  });

  it("ships complete V3 namespaces in every supported locale", () => {
    for (const locale of locales) {
      const messages = JSON.parse(read(`src/messages/${locale}.json`));
      expect(messages.landingV3.hero.primary).toBeTruthy();
      expect(messages.landingV3.problem.decision).toBeTruthy();
      expect(messages.landingV3.problem.optionsTitle).toBeTruthy();
      expect(Object.keys(messages.landingV3.proof.categories)).toHaveLength(3);
      expect(Object.keys(messages.landingV3.faq.items)).toHaveLength(8);
      expect(messages.landingV3.pricing.plans.membership.benefits.paths).toBeTruthy();
      expect(messages.siteFooter.offers.enterprise).toBeTruthy();
    }
  });
});
