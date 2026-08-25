import { describe, expect, it } from "vitest";
import {
  applicationService,
  MAX_SERVICE_CART_ITEMS,
  serviceBundleLabel,
  serviceBundleSlugs,
} from "@/lib/service-catalog";

describe("service project bundles", () => {
  it("deduplicates and limits cart input", () => {
    const slugs = Array.from({ length: MAX_SERVICE_CART_ITEMS + 2 }, (_, index) => `service-${index}`);
    expect(serviceBundleSlugs(`${slugs.join(",")},service-0`)).toEqual(slugs.slice(0, MAX_SERVICE_CART_ITEMS));
  });

  it("combines registered service floors without trusting client prices", () => {
    expect(applicationService("server-audit,website-basic")).toEqual({
      applicationKind: "service",
      minimumBudgetMinor: 37_998,
      scope: "scoped_fix",
    });
    expect(applicationService("server-audit,client-invented-service")).toBeNull();
  });

  it("keeps an all-coaching bundle on the coaching flow", () => {
    expect(applicationService("coaching-session-60,coaching-quarterly")).toEqual({
      applicationKind: "coaching",
      minimumBudgetMinor: 264_800,
      scope: "ongoing_partnership",
    });
  });

  it("builds a readable project label", () => {
    expect(serviceBundleLabel("server-build-base,website-basic")).toBe("Launch-Ready Server, Website Basic");
  });
});
