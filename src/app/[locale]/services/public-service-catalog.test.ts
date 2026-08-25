import { describe, expect, it } from "vitest";
import { STOREFRONT } from "@/lib/service-catalog";
import { publicServicePresentation } from "./public-service-catalog";

describe("public service catalog claim boundary", () => {
  it("does not let arbitrary database claims become public copy", () => {
    for (const slug of Object.keys(STOREFRONT)) {
      const service = publicServicePresentation({
        slug,
        title: "#1 service with a guaranteed result in 24 hours",
        description: "Zero errors, no false bans, or we work free until you win.",
        outcomePromise: "60,000 customers and a 30-day guaranteed outcome.",
      });

      const copy = JSON.stringify(service);
      expect(copy).not.toMatch(
        /#1|guaranteed result|24 hours|zero errors|false bans|work free|60,000|30-day guaranteed/i,
      );
      expect(service.title).not.toBe("#1 service with a guaranteed result in 24 hours");
    }
  });
});
