/**
 * The quiz free branch, and the two ways it silently stops working.
 *
 * The rule is a conjunction of three signals: no budget, no experience, and a
 * stated preference for self-pacing. It was chosen over budget=low alone (21 of
 * 55 historical intakes vs 15) because budget alone also catches people who are
 * cheap and capable, and Builder does serve those.
 *
 * Failure mode 1: the conjunction loosens to a disjunction in a later edit and
 * starts routing paying-capable people to free material. The near-miss cases
 * below are the guard.
 *
 * Failure mode 2: VALID_TIERS in the intake route does not list "free", so the
 * value is nulled on persist (route.ts, `VALID_TIERS.includes(derivedTier)`).
 * Nothing errors. The branch works on screen, the buyer gets the right
 * destination, and the column that was supposed to measure the 27% stays empty.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { deriveResult } from "@/app/[locale]/quiz/QuizClient";

/** The qualifying answer set, plus a goal so a path can be derived. */
const FREE = {
  goal: "server_owner",
  experience: "beginner",
  budget: "low",
  support_style: "self_paced",
} as const;

describe("quiz free branch", () => {
  it("routes the three-signal case to free", () => {
    expect(deriveResult({ ...FREE }).tier).toBe("free");
  });

  it("needs all three: any single signal flipped is not free", () => {
    const nearMisses: Array<[string, Record<string, string>]> = [
      ["budget medium", { ...FREE, budget: "medium" }],
      ["budget unsure", { ...FREE, budget: "unsure" }],
      ["experience intermediate", { ...FREE, experience: "intermediate" }],
      ["support_style mentorship", { ...FREE, support_style: "mentorship" }],
      ["support_style hands_on", { ...FREE, support_style: "hands_on" }],
    ];
    for (const [label, responses] of nearMisses) {
      expect(deriveResult(responses).tier, `${label} should not be free`).not.toBe("free");
    }
  });

  it("carves out of pro, never out of a paying tier", () => {
    // Sanity on the claim that the branch cannot steal an elite or enterprise
    // result: enterprise needs budget=enterprise and elite needs four signals
    // once experience is beginner, which this combination cannot reach.
    for (const goal of ["server_owner", "developer"]) {
      const withoutFree = deriveResult({
        ...FREE,
        goal,
        support_style: "mentorship",
      }).tier;
      expect(["pro", "elite"]).toContain(withoutFree);
    }
  });

  it("survives persist: VALID_TIERS accepts free", () => {
    // Read as source rather than imported: the route module pulls in the db
    // client and the whole Next request stack, which a unit test should not
    // boot to answer a question about one array literal.
    const route = readFileSync(
      join(process.cwd(), "src", "app", "api", "intake", "route.ts"),
      "utf8",
    );
    const match = route.match(/const VALID_TIERS = \[([^\]]*)\]/);
    expect(match, "VALID_TIERS literal not found in intake/route.ts").toBeTruthy();
    expect(match![1]).toContain('"free"');
  });
});

