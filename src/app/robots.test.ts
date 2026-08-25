import { describe, expect, it } from "vitest";
import robots, { RETRIEVAL_BOTS } from "@/app/robots";
import {
  ROBOTS_BLOCKED_PATHS,
  isRobotsBlockedPath,
} from "@/lib/public-routes";

describe("robots search and AI policy", () => {
  const matchesRobotsPattern = (pathname: string, pattern: string): boolean =>
    pattern.endsWith("$")
      ? pathname === pattern.slice(0, -1)
      : pathname.startsWith(pattern);

  it("gives every search and retrieval bot the same private-route exclusions", () => {
    const rules = robots().rules;
    expect(Array.isArray(rules)).toBe(true);
    const normalizedRules = Array.isArray(rules) ? rules : [rules];

    for (const userAgent of ["*", ...RETRIEVAL_BOTS]) {
      const rule = normalizedRules.find(
        (candidate) => candidate.userAgent === userAgent,
      );
      expect(rule?.allow).toBe("/");
      expect(rule?.disallow).toEqual(
        ROBOTS_BLOCKED_PATHS.flatMap((pattern) => {
          const root = pattern.endsWith("*") ? pattern.slice(0, -1) : pattern;
          return pattern.endsWith("*")
            ? [`${root}$`, `${root}?`, `${root}/`]
            : [`${root}$`, `${root}?`];
        }),
      );
    }
  });

  it("emits segment-safe root and descendant rules without blocking lookalikes", () => {
    const rules = robots().rules;
    const normalizedRules = Array.isArray(rules) ? rules : [rules];
    const wildcardRule = normalizedRules.find(
      (candidate) => candidate.userAgent === "*",
    );
    const emitted = Array.isArray(wildcardRule?.disallow)
      ? wildcardRule.disallow
      : [wildcardRule?.disallow].filter((value): value is string => Boolean(value));

    for (const pattern of ROBOTS_BLOCKED_PATHS) {
      const root = pattern.replace(/\*$/, "");
      expect(isRobotsBlockedPath(root)).toBe(true);
      expect(isRobotsBlockedPath(`${root.replace(/\/$/, "")}/child`)).toBe(true);
      expect(isRobotsBlockedPath(`${root.replace(/\/$/, "")}lookalike`)).toBe(false);
      expect(emitted.some((rule) => matchesRobotsPattern(root, rule))).toBe(true);
      expect(
        emitted.some((rule) => matchesRobotsPattern(`${root}/child`, rule)),
      ).toBe(true);
      expect(
        emitted.some((rule) => matchesRobotsPattern(`${root}?next=x`, rule)),
      ).toBe(true);
      expect(
        emitted.some((rule) => matchesRobotsPattern(`${root}lookalike`, rule)),
      ).toBe(false);
    }
  });
});
