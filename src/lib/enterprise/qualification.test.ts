import { describe, expect, it } from "vitest";
import {
  canCheckoutEnterpriseApplication,
  ENTERPRISE_SCOPE_FLOORS_MINOR,
  qualifyEnterpriseApplication,
} from "@/lib/enterprise/qualification";
import type { EnterpriseScope } from "@/lib/enterprise/types";

const floors: Array<[EnterpriseScope, number]> = [
  ["scoped_fix", 50_000],
  ["ongoing_partnership", 100_000],
  ["advanced_custom_resource", 120_000],
  ["server_setup", 150_000],
  ["full_custom_server", 300_000],
];

describe("Enterprise scope, budget and start qualification", () => {
  it("locks every approved scope floor in EUR minor units", () => {
    expect(Object.entries(ENTERPRISE_SCOPE_FLOORS_MINOR)).toEqual(floors);
  });

  for (const [scope, floor] of floors) {
    it(`qualifies ${scope} when the lower bound meets its floor`, () => {
      expect(
        qualifyEnterpriseApplication({
          scope,
          projectStage: "planning",
          budgetMinimumMinor: floor,
          budgetMaximumMinor: floor + 50_000,
          startWindow: "within_30_days",
        }),
      ).toEqual({
        status: "qualified",
        rule: `${scope}:meets_floor`,
        minimumBudgetMinor: floor,
      });
    });

    it(`reviews ${scope} when the selected range overlaps its floor`, () => {
      expect(
        qualifyEnterpriseApplication({
          scope,
          projectStage: "planning",
          budgetMinimumMinor: Math.max(0, floor - 20_000),
          budgetMaximumMinor: floor + 20_000,
          startWindow: "within_30_days",
        }).status,
      ).toBe("review");
    });

    it(`does not qualify ${scope} when its maximum is below the floor`, () => {
      expect(
        qualifyEnterpriseApplication({
          scope,
          projectStage: "planning",
          budgetMinimumMinor: 0,
          budgetMaximumMinor: floor - 1,
          startWindow: "within_30_days",
        }).status,
      ).toBe("not_qualified");
    });
  }

  it("does not qualify later, flexible or research-only starts", () => {
    for (const startWindow of [
      "one_to_three_months",
      "three_plus_months",
      "flexible",
      "researching",
    ] as const) {
      expect(
        qualifyEnterpriseApplication({
          scope: "full_custom_server",
          projectStage: "planning",
          budgetMinimumMinor: 600_000,
          budgetMaximumMinor: null,
          startWindow,
        }).status,
      ).toBe("not_qualified");
    }

    expect(
      qualifyEnterpriseApplication({
        scope: "full_custom_server",
        projectStage: "researching",
        budgetMinimumMinor: 600_000,
        budgetMaximumMinor: null,
        startWindow: "within_30_days",
      }).status,
    ).toBe("not_qualified");
  });

  it("keeps incomplete legacy requests in manual review", () => {
    expect(
      qualifyEnterpriseApplication({
        scope: null,
        projectStage: null,
        budgetMinimumMinor: null,
        budgetMaximumMinor: null,
        startWindow: "unknown",
      }),
    ).toEqual({
      status: "review",
      rule: "legacy_or_incomplete",
      minimumBudgetMinor: null,
    });
  });
});

describe("Enterprise checkout approval", () => {
  const approved = {
    applicationKind: "enterprise",
    email: "owner@example.com",
    qualificationStatus: "qualified",
    status: "accepted",
  };

  it("requires an accepted Enterprise application owned by the buyer", () => {
    expect(canCheckoutEnterpriseApplication(approved, "OWNER@example.com")).toBe(true);
    expect(canCheckoutEnterpriseApplication(null, approved.email)).toBe(false);
    expect(canCheckoutEnterpriseApplication({ ...approved, status: "pending" }, approved.email)).toBe(false);
    expect(canCheckoutEnterpriseApplication({ ...approved, applicationKind: "service" }, approved.email)).toBe(false);
    expect(canCheckoutEnterpriseApplication({ ...approved, qualificationStatus: "not_qualified" }, approved.email)).toBe(false);
    expect(canCheckoutEnterpriseApplication(approved, "attacker@example.com")).toBe(false);
  });
});
