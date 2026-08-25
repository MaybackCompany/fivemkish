import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

/**
 * The abandoned-cart emails may only claim what the system can back.
 *
 * These templates live inline in the cron route, OUTSIDE campaigns.ts — which
 * is exactly why no existing email gate ever scanned them, and why this one
 * shipped for weeks promising a 10% code (BUILD10) that does not exist in
 * Stripe, quoting a member ("Marcus... launched in 12 days") while the
 * Testimonial table held zero rows, counting down a 48-hour expiry nothing
 * enforces, and calling a checkout a "reserved seat" when no reservation
 * mechanism exists. All four verified against live Stripe + the production DB
 * on 2026-08-09, and all four retired the same day.
 *
 * Every pattern is self-tested against a known positive first (a gate that
 * has never been proven to fail is not a gate), and the positives are the
 * exact strings that were live, so the sweep is proven against reality, not
 * against an invented sample.
 */

const ROUTE = join(
  __dirname,
  "..",
  "app",
  "api",
  "cron",
  "abandoned-cart",
  "route.ts",
);

interface Banned {
  readonly name: string;
  readonly pattern: RegExp;
  /** Must match — proves the pattern detects what it was written for. */
  readonly positive: string;
  /** Must NOT match — proves it does not flag honest recovery copy. */
  readonly negative: string;
}

const BANNED: readonly Banned[] = [
  {
    name: "discount or promo code (none exists in Stripe for this funnel)",
    pattern: /promo=|discount|%\s?off|BUILD10/i,
    positive: "Use BUILD10 at checkout. Your first payment drops by 10%.",
    negative: "Resume my checkout",
  },
  {
    name: "quoted-member testimonial (Testimonial table must back any quote)",
    pattern: /&mdash;\s*[A-Z][a-z]+,\s/,
    positive: "&mdash; Marcus, FiveM Coach by Quasar member",
    negative: "Hit a snag? Reply to this email and a real person will help.",
  },
  {
    name: "countdown expiry nothing enforces",
    pattern: /(expires?|ends)\s+in\s+\d+\s*hours?/i,
    positive: "Code expires in 48 hours.",
    negative: "This is the last time we reach out about this checkout.",
  },
  {
    name: "seat reservation (no reservation mechanism exists)",
    pattern: /seat|reserved/i,
    positive: "Your Elite seat is still reserved",
    negative: "Your checkout is still open",
  },
  {
    name: "unsupported guarantee or tier-wide roadmap promise",
    pattern: /Ship It Guarantee|your roadmap, reviews, and direct answers/i,
    positive: "Ship It Guarantee: your roadmap, reviews, and direct answers",
    negative: "Review the plan details before completing checkout.",
  },
  {
    name: "universal instant delivery",
    pattern: /everything is delivered instantly|ready to install the moment/i,
    positive: "Everything is delivered instantly to your account.",
    negative: "Review delivery details for each selected product.",
  },
];

describe("abandoned-cart emails claim nothing the system cannot back", () => {
  for (const b of BANNED) {
    it(`pattern self-test: ${b.name}`, () => {
      expect(b.pattern.test(b.positive), "pattern lost its known positive").toBe(true);
      expect(b.pattern.test(b.negative), "pattern flags honest copy").toBe(false);
    });

    it(`route templates carry no ${b.name}`, () => {
      const src = readFileSync(ROUTE, "utf8");
      const hits = src
        .split("\n")
        .map((line, i) => ({ line: line.trim(), n: i + 1 }))
        // Comment lines are excluded: the banned strings are legitimately
        // NAMED in comments (the retirement note, section headers), and a gate
        // satisfied or failed by its own documentation is the exact 2026-08-08
        // failure class this repo already shipped twice. Buyer-facing copy
        // lives in template literals, never behind //.
        .filter(({ line }) => !line.startsWith("//"))
        .filter(({ line }) => b.pattern.test(line));
      expect(
        hits.map((h) => `  L${h.n}: ${h.line}`).join("\n"),
      ).toBe("");
    });
  }
});
