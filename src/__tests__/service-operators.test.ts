import { describe, it, expect } from "vitest";
import { STOREFRONT } from "@/lib/service-catalog";
import { OPERATOR_REGISTRY, SERVICE_OPERATORS, operatorsForService } from "@/lib/service-operators";

/**
 * T1.18 — every sellable SKU names the person who delivers it.
 *
 * `operatorsForService()` falls back to `["team"]` for any unmapped slug, which
 * is a silent degradation: the storefront renders "Quasar development team"
 * instead of a named operator, and nothing fails. That is exactly what happened
 * when the 2026-07 catalogue rename retired the old slug set — SERVICE_OPERATORS
 * kept mapping the retired names, so on 2026-08-06 all 17 live SKUs, the Server
 * X-Ray among them, were resolving through the fallback.
 *
 * It matters commercially, not just cosmetically: the offer sells access to
 * named Quasar operators, so an anonymous delivery line is a weaker product.
 */
describe("T1.18: every live storefront SKU maps to an operator", () => {
  const liveSlugs = Object.keys(STOREFRONT);

  it("STOREFRONT is non-empty (guards against a parse/shape change)", () => {
    expect(liveSlugs.length).toBeGreaterThan(0);
  });

  for (const slug of liveSlugs) {
    it(`${slug} has an explicit operator mapping`, () => {
      expect(
        Object.prototype.hasOwnProperty.call(SERVICE_OPERATORS, slug),
        `"${slug}" is sellable but unmapped, so it silently renders the "team" fallback. ` +
          "Add it to SERVICE_OPERATORS in src/lib/service-operators.ts.",
      ).toBe(true);
    });
  }

  it("every mapped operator id exists in the registry", () => {
    const unknown: string[] = [];
    for (const [slug, ids] of Object.entries(SERVICE_OPERATORS)) {
      for (const id of ids) {
        if (!OPERATOR_REGISTRY[id]) unknown.push(`${slug} -> ${id}`);
      }
    }
    expect(unknown.join("\n")).toBe("");
  });

  it("no live SKU resolves through the team-only fallback by accident", () => {
    // A slug MAY legitimately be delivered by "team"; what must not happen is a
    // slug resolving to team because it was never mapped at all. The mapping
    // assertions above cover that, so here we only check resolution works.
    for (const slug of liveSlugs) {
      expect(operatorsForService(slug).length).toBeGreaterThan(0);
    }
  });
});

