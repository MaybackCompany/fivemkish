/**
 * Builder surfaces must not mention AI until the Phase 4 eval passes.
 *
 * The vapor rule (DECISIONS.md 2026-07-10) allows AI as a coming-soon item on
 * cards and nowhere else. This narrows it further for Builder specifically: the
 * tier just lost its First Fix promise for being more than it could staff, and
 * replacing a withdrawn human promise with an unshipped machine one is the same
 * mistake with a newer noun.
 *
 * SCOPE, stated rather than implied. A Builder surface is:
 *   1. SHIP_IT_GUARANTEE.builder_promise — the checkout pay-button caption,
 *      rendered verbatim for tier "pro" (CheckoutClient.tsx:230). Named
 *      explicitly because after the First Fix withdrawal the string no longer
 *      contains the word "Builder" and content matching alone would miss it.
 *   2. Every message string in every locale that names Builder.
 *
 * Asserted against resolved values, not source text: the message files are read
 * and walked as data, so a string assembled across lines or carrying escapes is
 * still seen as the buyer would read it.
 */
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
const AI_PATTERNS: readonly RegExp[] = [
  /\bAI\b/,
  /\bIA\b/,
  /\bKI\b/,
  /artificial intelligence/i,
  /inteligencia artificial/i,
  /intelig[êe]ncia artificial/i,
  /intelligence artificielle/i,
  /k[üu]nstliche intelligenz/i,
];

function offendingPattern(text: string): RegExp | null {
  return AI_PATTERNS.find((p) => p.test(text)) ?? null;
}

function builderStrings(locale: string): Array<{ path: string; text: string }> {
  const raw = JSON.parse(
    readFileSync(join(process.cwd(), "src", "messages", `${locale}.json`), "utf8"),
  );
  const found: Array<{ path: string; text: string }> = [];
  (function walk(node: unknown, path: string) {
    if (typeof node === "string") {
      if (node.includes("Builder")) found.push({ path, text: node });
      return;
    }
    if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    }
  })(raw, "");
  return found;
}

describe("Builder surfaces stay clear of AI claims", () => {
  it("keeps the checkout caption free of AI", () => {
    const text = SHIP_IT_GUARANTEE.builder_promise;
    expect(
      offendingPattern(text),
      `builder_promise mentions AI: "${text}"`,
    ).toBeNull();
  });

  it("keeps every Builder message string free of AI, in every locale", () => {
    const offenders: string[] = [];
    for (const locale of LOCALES) {
      for (const { path, text } of builderStrings(locale)) {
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
    const counts = LOCALES.map((l) => builderStrings(l).length);
    expect(Math.min(...counts)).toBeGreaterThan(0);
    expect(counts.reduce((a, b) => a + b, 0)).toBeGreaterThan(50);
  });
});

