import { describe, expect, it } from "vitest";
import { BUILD_PACKAGES } from "./build-packages";

describe("public package claim boundary", () => {
  it("withholds unapproved timelines, popularity, outcome, support, and value claims", () => {
    const publicCopy = JSON.stringify(BUILD_PACKAGES);

    expect(publicCopy).not.toMatch(
      /get players|live in|10 to 14|10-14|48 hours|30 days|most popular|free vps|3 months of vip|priority build|services if bought separately/i,
    );
    expect(BUILD_PACKAGES.every((pkg) => pkg.anchorEur === undefined)).toBe(true);
    expect(BUILD_PACKAGES.every((pkg) => pkg.featured !== true)).toBe(true);
  });
});
