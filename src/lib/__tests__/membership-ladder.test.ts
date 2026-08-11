import { describe, it, expect } from "vitest";
import { recommendedMemberships, type MembershipStatus } from "@/lib/membership-ladder";

function status(overrides: Partial<MembershipStatus>): MembershipStatus {
  return {
    tierSlug: null,
    cadence: null,
    isLifetime: false,
    ownsEnterprise: false,
    ...overrides,
  };
}

function keys(status_: MembershipStatus): string[] {
  return recommendedMemberships(status_).map((r) => r.key);
}

describe("recommendedMemberships", () => {
  it("none -> builder-monthly, builder-lifetime, elite, elite-lifetime, enterprise", () => {
    expect(keys(status({}))).toEqual([
      "builder-monthly",
      "builder-lifetime",
      "elite",
      "elite-lifetime",
      "enterprise",
    ]);
  });

  it("builder+monthly -> builder-lifetime, elite, elite-lifetime, enterprise", () => {
    expect(keys(status({ tierSlug: "builder", cadence: "monthly" }))).toEqual([
      "builder-lifetime",
      "elite",
      "elite-lifetime",
      "enterprise",
    ]);
  });

  it("builder+quarterly folds into the monthly bucket", () => {
    expect(keys(status({ tierSlug: "builder", cadence: "quarterly" }))).toEqual([
      "builder-lifetime",
      "elite",
      "elite-lifetime",
      "enterprise",
    ]);
  });

  it("builder+yearly -> builder-lifetime, elite-yearly, elite-lifetime, enterprise", () => {
    expect(keys(status({ tierSlug: "builder", cadence: "yearly" }))).toEqual([
      "builder-lifetime",
      "elite-yearly",
      "elite-lifetime",
      "enterprise",
    ]);
  });

  it("builder+lifetime -> elite, elite-lifetime, enterprise", () => {
    expect(
      keys(status({ tierSlug: "builder", cadence: "lifetime", isLifetime: true })),
    ).toEqual(["elite", "elite-lifetime", "enterprise"]);
  });

  it("elite+monthly -> elite-lifetime, enterprise", () => {
    expect(keys(status({ tierSlug: "elite", cadence: "monthly" }))).toEqual([
      "elite-lifetime",
      "enterprise",
    ]);
  });

  it("elite+yearly -> elite-lifetime, enterprise", () => {
    expect(keys(status({ tierSlug: "elite", cadence: "yearly" }))).toEqual([
      "elite-lifetime",
      "enterprise",
    ]);
  });

  it("elite+lifetime -> enterprise", () => {
    expect(
      keys(status({ tierSlug: "elite", cadence: "lifetime", isLifetime: true })),
    ).toEqual(["enterprise"]);
  });

  it("enterprise-owner -> empty, regardless of tierSlug", () => {
    expect(keys(status({ ownsEnterprise: true }))).toEqual([]);
    expect(
      keys(status({ tierSlug: "elite", cadence: "lifetime", isLifetime: true, ownsEnterprise: true })),
    ).toEqual([]);
  });

  it("no live tier + accessLevel 2 (role-synced Builder, no Subscription row) -> elite, elite-lifetime, enterprise only", () => {
    expect(keys(status({ accessLevel: 2 }))).toEqual(["elite", "elite-lifetime", "enterprise"]);
  });

  it("no live tier + accessLevel 3 (lifetime-elite/admin with no Subscription row) -> enterprise only", () => {
    expect(keys(status({ accessLevel: 3 }))).toEqual(["enterprise"]);
  });

  it("no live tier + accessLevel 5 (admin, already enterprise-equivalent) -> empty", () => {
    expect(keys(status({ accessLevel: 5 }))).toEqual([]);
  });

  it("no live tier + accessLevel below 2 (genuine non-member) -> full ladder, unaffected", () => {
    expect(keys(status({ accessLevel: 1 }))).toEqual([
      "builder-monthly",
      "builder-lifetime",
      "elite",
      "elite-lifetime",
      "enterprise",
    ]);
    expect(keys(status({ accessLevel: undefined }))).toEqual([
      "builder-monthly",
      "builder-lifetime",
      "elite",
      "elite-lifetime",
      "enterprise",
    ]);
  });

  it("every recommendation carries a non-empty one-line reason", () => {
    const all = [
      status({}),
      status({ tierSlug: "builder", cadence: "monthly" }),
      status({ tierSlug: "builder", cadence: "yearly" }),
      status({ tierSlug: "builder", cadence: "lifetime", isLifetime: true }),
      status({ tierSlug: "elite", cadence: "monthly" }),
      status({ tierSlug: "elite", cadence: "lifetime", isLifetime: true }),
    ];
    for (const s of all) {
      for (const rec of recommendedMemberships(s)) {
        expect(typeof rec.reason).toBe("string");
        expect(rec.reason.length).toBeGreaterThan(0);
      }
    }
  });
});

