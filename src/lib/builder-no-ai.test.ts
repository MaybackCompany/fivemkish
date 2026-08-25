/** Guard the renamed Membership offer against unbounded AI promises. */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SHIP_IT_GUARANTEE } from "@/components/landing-v2/data";

const LOCALES = ["en", "es", "fr", "de", "pt-BR"] as const;

/**
 * Word-boundary and case sensitive on the initialisms, deliberately.
 * A case-insensitive /ai/ matches "available", "email", "again", "maintenance";
 * a loose /ia/ matches most of the Spanish dictionary. A lint that cries wolf
 * gets suppressed, and a suppressed lint is worse than none.
 */
const UNBOUNDED_AI_PATTERNS: readonly RegExp[] = [
  /\bunlimited\s+(?:FiveMCoach\s+)?AI\b/i,
  /\bguaranteed\s+(?:FiveMCoach\s+)?AI\b/i,
  /\bAI[- ]generated\s+results?\s+guarantee/i,
];

function offendingPattern(text: string): RegExp | null {
  return UNBOUNDED_AI_PATTERNS.find((p) => p.test(text)) ?? null;
}

function membershipStrings(locale: string): Array<{ path: string; text: string }> {
  const raw = JSON.parse(
    readFileSync(join(process.cwd(), "src", "messages", `${locale}.json`), "utf8"),
  );
  const found: Array<{ path: string; text: string }> = [];
  (function walk(node: unknown, path: string) {
    if (typeof node === "string") {
      if (node.includes("Membership")) found.push({ path, text: node });
      return;
    }
    if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    }
  })(raw, "");
  return found;
}

describe("Membership surfaces keep AI claims bounded", () => {
  it("keeps the checkout caption free of unbounded AI promises", () => {
    const text = SHIP_IT_GUARANTEE.builder_promise;
    expect(
      offendingPattern(text),
      `builder_promise makes an unbounded AI promise: "${text}"`,
    ).toBeNull();
  });

  it("keeps every Membership message free of unbounded AI promises", () => {
    const offenders: string[] = [];
    for (const locale of LOCALES) {
      for (const { path, text } of membershipStrings(locale)) {
        const hit = offendingPattern(text);
        if (hit) offenders.push(`${locale}:${path} matched ${hit} -> "${text}"`);
      }
    }
    expect(offenders, offenders.join("\n")).toHaveLength(0);
  });

  it("is actually looking at something", () => {
    // A zero-returning probe proves nothing until it has returned non-zero on a
    // known positive. If a rename empties the Builder scope, the two assertions
    // above pass on an empty set and this file becomes decoration.
    const counts = LOCALES.map((l) => membershipStrings(l).length);
    expect(Math.min(...counts)).toBeGreaterThan(0);
    expect(counts.reduce((a, b) => a + b, 0)).toBeGreaterThan(20);
  });
});
