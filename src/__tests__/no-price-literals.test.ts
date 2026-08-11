import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";

/**
 * B49 — price-literal guard.
 *
 * Subscription prices must come from the single-source `pricing-matrix.ts`
 * (rendered via PRICING / <Price />), never hardcoded. A hardcoded `$NN`
 * literal on a tier-pricing surface is how the site drifts from Stripe and
 * commits "shown != charged" fraud (see B1a). This test fails if a bare
 * dollar-amount literal reappears on these surfaces.
 *
 * Scope is intentionally the tier-pricing marketing pages. Competitor-cost
 * copy (e.g. "$30-80/hr" on /compare) is a different surface and not guarded.
 */
const ROOT = join(__dirname, "..");
const GUARDED = [
  "app/[locale]/(marketing)/for/developers/page.tsx",
  "app/[locale]/(marketing)/for/server-owners/page.tsx",
  "components/home-v3/HomeV3.tsx",
  "components/home-v3/HomeV3Hero.tsx",
  "components/home-v3/HomeV3Routes.tsx",
  "components/home-v3/HomeV3Closing.tsx",
];

// Matches a bare price literal like `$23`, `$49.00`, `$1,299` in JSX/source.
// Matrix-derived prices render as `${VAR}` (a `$` followed by `{`), which this
// does NOT match.
const PRICE_LITERAL = /\$\d[\d,]*(\.\d{2})?/;

describe("B49: no hardcoded price literals on tier-pricing surfaces", () => {
  for (const rel of GUARDED) {
    it(`${rel} has no bare $NN price literal`, () => {
      const src = readFileSync(join(ROOT, rel), "utf8");
      const offending = src
        .split("\n")
        .map((line, i) => ({ line, n: i + 1 }))
        .filter(({ line }) => PRICE_LITERAL.test(line));
      expect(
        offending.map((o) => `  L${o.n}: ${o.line.trim()}`).join("\n"),
      ).toBe("");
    });
  }
});

/**
 * EUR-literal ratchet (DECISIONS 2026-07-23).
 *
 * Prices must derive from the seam (resolvePrice / resolveEnterprisePackage /
 * pricing-matrix / script-build-prices), never be restated as `EUR NN` / `€NN`
 * literals on pricing surfaces — restated literals are how /pricing drifted
 * from the store (Script Builds understated, Care Plan at a dead price).
 *
 * The baseline below counts the literals that are DELIBERATE (GEO prose that
 * states the locked figures for crawlers, and the SEO title/description in
 * page-meta-i18n). Adding a new EUR literal to a guarded file fails this test.
 * If you REMOVE one, ratchet the baseline down — never up without a
 * DECISIONS.md lock naming the new literal.
 */
const EUR_LITERAL = /(EUR|€|&euro;)[ ]?\d[\d,.]*/g;
const EUR_BASELINE: Record<string, number> = {
  // Ratcheted 3 -> 0 on 2026-07-25: the GEO prose sentence that carried "EUR
  // 99.99", "EUR 590" and "EUR 2,990" was deleted at owner request. Every price
  // on this surface now comes from the seam, so any new literal is a regression.
  // 2026-07-26: this path is now a thin entry point; the two files below are
  // where the section actually lives, so the guard follows it there. The ported
  // design came from a repo that hardcoded USD figures, which is exactly the
  // drift this test exists to catch.
  "components/landing-v2/PricingPaths.tsx": 0,
  "components/landing-v2/pricing/FcPricing.tsx": 0,
  "components/landing-v2/pricing/pricing-data.ts": 0,
  "components/access/school-paywall.tsx": 0,
  "app/[locale]/LandingPage.tsx": 0,
  "app/[locale]/pricing/page.tsx": 0,
  "lib/page-meta-i18n.ts": 3, // /pricing SEO title + description range
  // 2026-08-09: /server-xray now renders the X-Ray price (offer-lead plan,
  // Phase 1.1). It comes from resolveAddon over the DB row — the same seam as
  // the PDP — so the allowed literal count is 0 and must stay 0.
  "app/[locale]/(marketing)/server-xray/page.tsx": 0,
  "app/[locale]/(marketing)/server-xray/XrayCta.tsx": 0,
  // Built before activation: every Home V3 offer amount crosses a resolver in
  // HomeV3.tsx and is passed into the leaf sections as formatted data.
  "components/home-v3/HomeV3.tsx": 0,
  "components/home-v3/HomeV3Hero.tsx": 0,
  "components/home-v3/HomeV3Routes.tsx": 0,
  "components/home-v3/HomeV3Closing.tsx": 0,
  // 2026-08-09: the hand-written "€2,800+" tile was retired (owner: zero
  // invented value arithmetic; it matched no derived stack total). Ratcheted
  // to 0 so the number cannot quietly return.
  "components/about/BentoPerksSection.tsx": 0,
};

describe("EUR-literal ratchet on pricing surfaces", () => {
  for (const [rel, allowed] of Object.entries(EUR_BASELINE)) {
    it(`${rel} has at most ${allowed} EUR literal(s)`, () => {
      const src = readFileSync(join(ROOT, rel), "utf8");
      const hits = src
        .split("\n")
        .flatMap((line, i) =>
          [...line.matchAll(EUR_LITERAL)].map((m) => `L${i + 1}: ${m[0]}`),
        );
      expect(
        hits.length,
        `EUR literals in ${rel} (baseline ${allowed}):\n  ${hits.join("\n  ")}\n` +
          "Derive the price from the seam instead, or ratchet the baseline DOWN if you removed one.",
      ).toBeLessThanOrEqual(allowed);
    });
  }
});

