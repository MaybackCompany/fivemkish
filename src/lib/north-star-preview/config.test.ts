import { describe, expect, it } from "vitest";

import {
  NORTH_STAR_AI_ENTITLEMENT_HYPOTHESES,
  NORTH_STAR_DEFAULT_HELP_BY_AUDIENCE,
  NORTH_STAR_OFFER_HYPOTHESES,
  NORTH_STAR_PREVIEW_ROUTES,
  NORTH_STAR_UPDATED_AT,
  recommendNorthStarOffers,
} from "@/lib/north-star-preview/config";

describe("north-star preview configuration", () => {
  it("publishes only the five approved admin preview routes", () => {
    expect(NORTH_STAR_UPDATED_AT).toBe("2026-08-10");
    expect(NORTH_STAR_PREVIEW_ROUTES.map(({ href }) => href)).toEqual([
      "/admin/north-star",
      "/admin/north-star/server-owners",
      "/admin/north-star/developers",
      "/admin/north-star/tebex-stores",
      "/admin/north-star/pricing",
    ]);
  });

  it("makes governance metadata explicit for every route", () => {
    for (const route of NORTH_STAR_PREVIEW_ROUTES) {
      expect(route.approval).toBe("internal-draft");
      expect(route.status.length).toBeGreaterThan(0);
      expect(route.assumptions.length).toBeGreaterThan(0);
      expect(route.unresolvedDecisions.length).toBeGreaterThan(0);
      expect(route.lastUpdated).toBe("2026-08-10");
    }
  });

  it("keeps each audience's role-aware starting point in draft configuration", () => {
    expect(NORTH_STAR_DEFAULT_HELP_BY_AUDIENCE).toEqual({
      server: "guided",
      developer: "guided",
      store: "advisory",
    });
  });

  it("cannot express an approved price or a live commercial action", () => {
    expect(NORTH_STAR_OFFER_HYPOTHESES.length).toBeGreaterThan(0);

    for (const offer of NORTH_STAR_OFFER_HYPOTHESES) {
      expect(offer.approval).toBe("hypothesis");
      expect(offer.price.label).toMatch(/hypothesis/i);
      expect(offer.benefitsLabel).toMatch(/hypothesis/i);
      expect(offer.guarantee.label).toMatch(/hypothesis/i);
      expect(offer.action).toEqual({
        kind: "preview-only",
        label: expect.stringMatching(/^Preview action:/),
        note: "No checkout, form, payment, or production mutation is connected.",
      });
    }

    expect(JSON.stringify(NORTH_STAR_OFFER_HYPOTHESES)).not.toMatch(
      /stripe|priceId|productId|paymentLink|checkoutUrl|leadForm/i,
    );
  });

  it("makes the Elite service target and conditional work remedy measurable", () => {
    const monthly = NORTH_STAR_OFFER_HYPOTHESES.find(({ id }) => id === "elite-monthly");
    const cycle = NORTH_STAR_OFFER_HYPOTHESES.find(({ id }) => id === "elite-90-day");

    expect(monthly?.benefits.join(" ")).toMatch(/maximum two.*per week/i);
    expect(monthly?.benefits.join(" ")).toMatch(/24 to 48 business-hour/i);
    expect(cycle?.guarantee.text).toMatch(
      /three required reviews.*written milestone.*no extra cost.*until the written milestone/i,
    );
  });

  it("keeps AI unavailable and reserves expanded capacity for annual hypotheses", () => {
    expect(NORTH_STAR_AI_ENTITLEMENT_HYPOTHESES.length).toBeGreaterThan(0);
    const offerIds = new Set(NORTH_STAR_OFFER_HYPOTHESES.map(({ id }) => id));

    for (const entitlement of NORTH_STAR_AI_ENTITLEMENT_HYPOTHESES) {
      expect(offerIds.has(entitlement.offerId)).toBe(true);
      expect(entitlement.approval).toBe("hypothesis");
      expect(entitlement.status).toBe("not-shipped");
      expect(entitlement.label).toMatch(/hypothesis.*not available/i);

      if (entitlement.capacity === "expanded") {
        expect(entitlement.cadence).toBe("annual");
      } else {
        expect(["monthly", "90-day", "continuation"]).toContain(
          entitlement.cadence,
        );
      }
    }

    expect(
      NORTH_STAR_AI_ENTITLEMENT_HYPOTHESES.filter(
        ({ cadence }) => cadence !== "annual",
      ).every(({ capacity }) => capacity === "standard"),
    ).toBe(true);
  });

  it.each([
    ["server", "plan", "project-xray"],
    ["server", "independent", "lab-90-day"],
    ["server", "guided", "elite-90-day"],
    ["server", "advisory", "vip-90-day"],
    ["server", "implementation", "implementation-desk"],
    ["developer", "plan", "project-xray"],
    ["developer", "independent", "lab-90-day"],
    ["developer", "guided", "elite-90-day"],
    ["developer", "advisory", "elite-90-day"],
    ["developer", "implementation", "implementation-desk"],
    ["store", "plan", "project-xray"],
    ["store", "independent", "lab-90-day"],
    ["store", "guided", "elite-90-day"],
    ["store", "advisory", "vip-90-day"],
    ["store", "implementation", "implementation-desk"],
  ] as const)(
    "recommends one fit for %s/%s",
    (audience, helpLevel, expectedOfferId) => {
      const result = recommendNorthStarOffers(audience, helpLevel);

      expect(result.recommended.id).toBe(expectedOfferId);
      expect(result.alternatives.length).toBeLessThanOrEqual(2);
      expect(
        new Set([
          result.recommended.id,
          ...result.alternatives.map(({ id }) => id),
        ]).size,
      ).toBe(1 + result.alternatives.length);
      expect(
        [result.recommended, ...result.alternatives].every(
          ({ approval }) => approval === "hypothesis",
        ),
      ).toBe(true);
    },
  );
});

