import { describe, expect, it } from "vitest";
import {
  parseCheckupAnswers,
  resolveCheckupResult,
  type CheckupAnswers,
} from "@/lib/checkup-result";

const base: CheckupAnswers = {
  role: "owner",
  stage: "building",
  framework: "qbcore",
  blocker: "direction",
  support: "self",
  goal: "launch",
};

describe("Checkup result contract", () => {
  it.each([
    ["self", "membership", "/plans/membership"],
    ["guidance", "vip", "/plans/vip"],
    ["implementation", "enterprise", "/apply"],
    ["compare", "compare", "/plans?"],
  ] as const)("routes %s by the explicit support preference", (support, route, path) => {
    const result = resolveCheckupResult({ ...base, support });

    expect(result.route).toBe(route);
    expect(result.destination).toContain(path);
    expect(result.destination).toContain("source=checkup");
    expect(result.destination).not.toContain("/checkout");
    expect(result.reasonKeys).toHaveLength(3);
  });

  it.each([
    [{ role: "developer" }, "developer"],
    [{ role: "seller" }, "tebex_seller"],
    [{ role: "owner", stage: "broken" }, "existing_server"],
    [{ role: "owner", stage: "scale" }, "existing_server"],
    [{ role: "owner", stage: "idea" }, "server_owner"],
  ] as const)("maps the acquisition answers to a canonical audience", (overrides, audience) => {
    expect(resolveCheckupResult({ ...base, ...overrides }).audiencePath).toBe(audience);
  });

  it.each([
    [{ stage: "broken" }, true],
    [{ blocker: "crashes" }, true],
    [{ blocker: "perf" }, true],
    [{ stage: "idea", blocker: "direction" }, false],
    [{ stage: "building", blocker: "money" }, false],
  ] as const)("shows the sample audit only for a technical review context", (overrides, expected) => {
    expect(resolveCheckupResult({ ...base, ...overrides }).showSampleAudit).toBe(expected);
  });

  it("validates the complete answer set at the server boundary", () => {
    expect(parseCheckupAnswers(base)).toEqual(base);
    expect(parseCheckupAnswers({ ...base, support: "vip-at-all-costs" })).toBeNull();
    expect(parseCheckupAnswers({ role: "owner" })).toBeNull();
    expect(parseCheckupAnswers(null)).toBeNull();
  });
});
