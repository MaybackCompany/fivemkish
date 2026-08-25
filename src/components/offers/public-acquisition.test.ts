import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PUBLISHED_STATIC_TESTIMONIALS } from "@/data/testimonials";
import { AUDIENCE_OFFER_PAGES, PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import { audiencePageSchemas, planPageSchemas } from "@/lib/offer-page-seo";
import { AudienceOfferPage } from "./AudienceOfferPage";
import { PlanOfferPage } from "./PlanOfferPage";

describe("public offer acquisition contract", () => {
  it("keeps every plan as one offer with the locked checkout tier and billing", () => {
    expect(PUBLIC_PLAN_PAGES.membership.price).toMatchObject({
      monthlyMinor: 4_900,
      annualMinor: 39_900,
    });
    expect(PUBLIC_PLAN_PAGES.membership.monthlyDestination).toContain("tier=pro&billing=monthly");
    expect(PUBLIC_PLAN_PAGES.membership.annualDestination).toContain("tier=pro&billing=yearly");

    expect(PUBLIC_PLAN_PAGES.vip.price).toMatchObject({
      monthlyMinor: 19_900,
      annualMinor: 166_900,
    });
    expect(PUBLIC_PLAN_PAGES.vip.monthlyDestination).toContain("tier=elite&billing=monthly");
    expect(PUBLIC_PLAN_PAGES.vip.annualDestination).toContain("tier=elite&billing=yearly");
    expect(PUBLIC_PLAN_PAGES.enterprise.customDestination).toBe("/apply?offer=enterprise");
    expect(PUBLIC_PLAN_PAGES.enterprise.ctaLabel).toBe("Check Enterprise fit");
    expect(PUBLIC_PLAN_PAGES.enterprise.nextSteps).toEqual([
      "Submit your project request for qualification",
      "Share the current state, outcome, constraints, and timeline",
      "If the request is a fit, review the scope and call option before deciding",
    ]);
  });

  it("recommends one primary offer on each audience page", () => {
    expect(AUDIENCE_OFFER_PAGES["server-owners"].primaryPlan).toBe("membership");
    expect(AUDIENCE_OFFER_PAGES.developers.primaryPlan).toBe("membership");
    expect(AUDIENCE_OFFER_PAGES["server-owners"]).not.toHaveProperty("secondaryPlan");
    expect(AUDIENCE_OFFER_PAGES.developers).not.toHaveProperty("secondaryPlan");

    const source = readFileSync(
      join(process.cwd(), "src/components/offers/AudienceOfferPage.tsx"),
      "utf8",
    );
    expect(source.match(/<RecommendedOffer\b/g)).toHaveLength(1);
    expect(source).not.toContain("PlanChoiceCard");
    expect(source).not.toContain("offerGrid");
  });

  it("publishes the owner-approved static testimonials with resolved evidence", () => {
    expect(PUBLISHED_STATIC_TESTIMONIALS).toHaveLength(14);
    expect(PUBLISHED_STATIC_TESTIMONIALS.map(({ name }) => name)).toEqual(
      expect.arrayContaining(["ReemExtreme", "TeeLee", "Tom", "Brice"]),
    );
  });

  it("backs offer-page speakable selectors with visible rendered content", () => {
    const audience = AUDIENCE_OFFER_PAGES["server-owners"];
    const audienceHtml = renderToStaticMarkup(
      AudienceOfferPage({ config: audience, locale: "en" }),
    );
    const planHtml = renderToStaticMarkup(
      PlanOfferPage({ plan: PUBLIC_PLAN_PAGES.membership, locale: "en" }),
    );

    expect(JSON.stringify(audiencePageSchemas(audience))).toContain("[data-answer-first]");
    expect(audienceHtml).toContain("data-answer-first");
    expect(JSON.stringify(planPageSchemas(PUBLIC_PLAN_PAGES.membership))).toContain(
      "[data-answer-first]",
    );
    expect(planHtml).toContain("data-answer-first");
  });

  it("renders audience Membership recommendations without presenting AI or CLI as live benefits", () => {
    const html = Object.values(AUDIENCE_OFFER_PAGES)
      .map((config) =>
        renderToStaticMarkup(AudienceOfferPage({ config, locale: "en" })),
      )
      .join("\n");

    expect(html).not.toMatch(/\b(?:AI|CLI)\b|AI-assisted/i);
  });

  it("uses a measurable accessible accent for offer-page text in both themes", () => {
    const source = readFileSync(
      join(process.cwd(), "src/components/offers/OfferPage.module.css"),
      "utf8",
    );

    expect(source).toMatch(/\.offerLabel,\s*\.escalationNote a\s*\{\s*color: var\(--primary\);/);
    expect(source).toMatch(
      /:global\(html\[data-theme="light"\]\) \.offerLabel,\s*:global\(html\[data-theme="light"\]\) \.escalationNote a\s*\{\s*color: #176fae;/,
    );
  });
});
