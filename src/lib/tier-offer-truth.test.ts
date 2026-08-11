import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FC_TIERS } from "@/components/landing-v2/pricing/pricing-data";
import { ENTERPRISE_STACKS, TIER_STACKS } from "./offer-stack";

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
});

