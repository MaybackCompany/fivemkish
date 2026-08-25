import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FC_TIERS } from "@/components/landing-v2/pricing/pricing-data";
import { ENTERPRISE_STACKS, TIER_STACKS } from "./offer-stack";
import { AUDIENCE_OFFER_PAGES, PUBLIC_PLAN_PAGES } from "./offer-pages";
import { PUBLIC_HUB_PAGES } from "./public-hubs";
import { tierVisibleAmounts, TIER_PLANS } from "./plan-schema";
import { BUILD_PATHS, COST_ITEMS } from "./server-cost-data";

const AI_CLAIM = /\b(?:AI|IA|KI)\b|artificial intelligence|inteligencia artificial|intelligence artificielle/i;

describe("tier offer truth", () => {
  it("does not render an unshipped AI bonus on any tier", () => {
    const renderedKeys = FC_TIERS.flatMap((tier) => [
      ...tier.chips.map((row) => row.key),
      ...(tier.chipsDev ?? []).map((row) => row.key),
      ...tier.features.map((row) => row.key),
      ...(tier.featuresDev ?? []).map((row) => row.key),
      ...tier.included.map((row) => row.key),
    ]);
    expect(renderedKeys).not.toContain("quasarAi");

    const comparison = readFileSync(
      join(process.cwd(), "src", "components", "landing-v2", "pricing", "FcComparison.tsx"),
      "utf8",
    );
    expect(comparison).not.toMatch(/key:\s*["']quasarAi["']/);

    const stacks = [...Object.values(TIER_STACKS), ...Object.values(ENTERPRISE_STACKS)];
    const stackClaims = stacks
      .flat()
      .flatMap((item) => Object.values(item).filter((value): value is string => typeof value === "string"))
      .filter((claim) => AI_CLAIM.test(claim));
    expect(stackClaims).toEqual([]);
  });

  it("does not render unsupported time-to-live chips", () => {
    const chipKeys = FC_TIERS.flatMap((tier) => tier.chips.map((chip) => chip.key));
    expect(chipKeys).not.toEqual(expect.arrayContaining(["live30", "live14", "live1014"]));
  });

  it("can fail on the retired claims", () => {
    expect(AI_CLAIM.test("Quasar AI founding access, unlimited fair use")).toBe(true);
    expect(["live30", "live14", "live1014"]).toHaveLength(3);
  });

  it("keeps AI outside the Membership inclusion list and bounds the separate capability", () => {
    const membershipHub = PUBLIC_HUB_PAGES.plans.sections
      .flatMap((section) => section.cards)
      .find((card) => card.title === "Membership");
    const claims = [
      ...PUBLIC_PLAN_PAGES.membership.features,
      membershipHub?.description ?? "",
      TIER_PLANS.find((plan) => plan.tier === "pro")?.description ?? "",
      BUILD_PATHS.find((path) => path.id === "diy")?.blurb ?? "",
      ...Object.values(AUDIENCE_OFFER_PAGES).flatMap((page) => [
        page.description,
        page.answer,
        ...page.outcomes.map((outcome) => outcome.description),
        ...page.faqs.map((faq) => faq.answer),
      ]),
    ];

    expect(claims.filter((claim) => AI_CLAIM.test(claim))).toEqual([]);

    const aiCapability = PUBLIC_HUB_PAGES.product.sections
      .flatMap((section) => section.cards)
      .find((card) => card.title.includes("AI"));
    expect(aiCapability?.title).toBe("FiveMCoach AI");
    expect(aiCapability?.description).toMatch(/routine FiveM questions/i);
    expect(aiCapability?.description).toMatch(/human context and review/i);
    expect(`${aiCapability?.title ?? ""} ${aiCapability?.description ?? ""}`).not.toMatch(
      /unlimited|guaranteed|replace(?:s)? human/i,
    );
  });

  it("does not imply a legacy Quasar operator relationship in the public cost tool", () => {
    expect(COST_ITEMS.map((item) => item.getIt).join(" ")).not.toMatch(/quasar team/i);
  });

  it("keeps structured Membership and VIP amounts on current sale cadences", () => {
    expect(tierVisibleAmounts("pro")).toEqual([4900, 39900]);
    expect(tierVisibleAmounts("elite")).toEqual([19900, 166900]);
  });
});
