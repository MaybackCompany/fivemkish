import { describe, expect, it } from "vitest";
import { BUILD_PACKAGES } from "./build-packages";
import { ENTERPRISE_STACKS, stackTotalEur } from "./offer-stack";

// DECISIONS 2026-07-20 Q5: the package value-anchor line ("Includes ~EUR X of
// services if bought separately") must DERIVE from the same owner-ratified
// stack math /pricing shows (offer-stack.ts), and must never print an anchor
// at or below the package price. A hardcoded or drifting anchor is fabricated
// anchoring — this test is the guard.
describe("package value anchor", () => {
  it("derives from stackTotalEur for every enterprise package", () => {
    for (const pkg of BUILD_PACKAGES) {
      const stack = ENTERPRISE_STACKS[pkg.slug as keyof typeof ENTERPRISE_STACKS];
      expect(stack, `package ${pkg.slug} has no stack`).toBeDefined();
      const total = stackTotalEur(stack);
      const priceEur = pkg.minors.EUR / 100;
      if (total > priceEur) {
        expect(pkg.anchorEur).toBe(total);
      } else {
        expect(pkg.anchorEur).toBeUndefined();
      }
    }
  });

  it("never anchors at or below the package price", () => {
    for (const pkg of BUILD_PACKAGES) {
      if (pkg.anchorEur === undefined) continue;
      expect(pkg.anchorEur).toBeGreaterThan(pkg.minors.EUR / 100);
    }
  });
});

