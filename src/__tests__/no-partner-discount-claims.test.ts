import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { memberRate } from "@/lib/cart-pricing";

/**
 * T1.19 — member discount percentages come from cart-pricing.ts, and Quasar
 * Store partner discounts are not printed at all.
 *
 * There is a standing lock (src/lib/offer-stack.ts, DECISIONS): "Quasar Store
 * partner discounts are NOT printed until the % program is signed + wired; the
 * live site-store member pricing (5/10%, cart-pricing.ts) is printed instead."
 *
 * On 2026-08-06 four surfaces violated it at once, with three different
 * numbers for the same tier: "5% off Quasar scripts" (Builder), "15% off
 * Quasar scripts" (Elite), "50% off anticheat, bots and tools" (checkout) and
 * "50% partner perks" (upsell, twice). A buyer moving from the cost page to
 * checkout saw contradictory promises inside one funnel, and none of the three
 * matched MEMBER_RATES, the only rates the cart actually applies.
 *
 * Two assertions:
 *   1. no user-facing copy claims a discount on Quasar Store / partner products
 *   2. any member-pricing percentage in copy is one cart-pricing.ts really grants
 */

const ROOT = join(__dirname, "..");
const SKIP = new Set(["generated", "node_modules", "__tests__", "messages"]);

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(join(ROOT, dir))) {
    if (SKIP.has(entry)) continue;
    const rel = `${dir}/${entry}`;
    if (statSync(join(ROOT, rel)).isDirectory()) sourceFiles(rel, out);
    else if (/\.tsx?$/.test(entry)) out.push(rel);
  }
  return out;
}

const FILES = sourceFiles(".").filter((f) => !f.endsWith(".test.ts") && !f.endsWith(".test.tsx"));

/**
 * 2026-08-06 SUPERSESSION (owner). The lock this file originally enforced said
 * Quasar Store discounts stay unprinted until the program is signed. It is
 * signed: every paying member gets 15%, redeemed with a code issued in Discord.
 *
 * So the test inverts rather than disappears. What actually caused the damage
 * was never the discount, it was that four surfaces printed FOUR DIFFERENT
 * numbers for one promise (5%, 15%, 10%, 50%). The rate is now flat, so the
 * check that matters is: any Quasar Store percentage on any surface is 15%.
 *
 * Percentages that are not 15 still fail, in either word order.
 */
// The gap excludes "%" on purpose. One sentence can carry two benefits and two
// rates ("member store pricing at 10% off, 15% off Quasar Store scripts"), and
// a gap that allows "%" happily hops from the member rate to the Quasar phrase
// and reports the wrong number as an error.
const QUASAR_PCT =
  /(\d{1,2})\s*%[^.\n%]{0,20}quasar\s+(store\s+)?scripts?|quasar\s+(store\s+)?scripts?[^.\n%]{0,20}?(\d{1,2})\s*%/i;
const QUASAR_RATE = 15;

/**
 * Percentages attached to vague "partner" products stay banned outright. The
 * killed claims ("50% off anticheat, bots and tools", "50% partner perks") named
 * no program anyone could point at, and no owner decision has revived them.
 */
const PARTNER_DISCOUNT =
  /\d{1,2}\s*%[^.\n]{0,40}partner\s+(perks?|products?|discounts?)|(\d{1,2}\s*%\s*(off\s+)?(anticheat|bots\s+and\s+tools))/i;

/**
 * Any "member pricing" claim carrying a percentage, so we can check the number.
 *
 * Both word orders are live in the copy and the first draft of this test only
 * caught one of them: "5% member pricing in our store" (server-cost-data,
 * UpsellClient) reads percent-first, while "Member pricing in our store: 10%
 * off every add-on" (CheckoutClient) reads percent-last. Proven by editing the
 * checkout line to 25% and watching the test stay green.
 */
// Gaps exclude "%" for the same reason as QUASAR_PCT above: without it, a
// sentence carrying both rates lets the Quasar percentage be read as the member
// one, and the test reports a contradiction that is not there.
const MEMBER_PCT_BEFORE = /(\d{1,2})\s*%[^.\n%]{0,30}member[^.\n%]{0,20}pricing/i;
const MEMBER_PCT_AFTER = /member[^.\n%]{0,20}pricing[^.\n%]{0,30}?(\d{1,2})\s*%/i;

/** The percentage in a member-pricing claim on this line, or null. */
function memberPctOn(line: string): number | null {
  const m = MEMBER_PCT_BEFORE.exec(line) ?? MEMBER_PCT_AFTER.exec(line);
  return m ? Number(m[1]) : null;
}

describe("T1.19: discount claims match the rates the cart applies", () => {
  it("no surface prints a vague partner-product discount", () => {
    const offenders: string[] = [];
    for (const rel of FILES) {
      const src = readFileSync(join(ROOT, rel), "utf8");
      src.split("\n").forEach((line, i) => {
        // Skip comments: the lock itself is documented in prose.
        const t = line.trim();
        if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
        if (PARTNER_DISCOUNT.test(line)) offenders.push(`  ${rel}:${i + 1}: ${t}`);
      });
    }
    expect(
      offenders.join("\n"),
      'Percentages off unnamed "partner" products stay unprinted: no program, no claim.',
    ).toBe("");
  });

  it("every Quasar Store percentage is the one agreed rate", () => {
    const offenders: string[] = [];
    let claims = 0;
    for (const rel of FILES) {
      const src = readFileSync(join(ROOT, rel), "utf8");
      src.split("\n").forEach((line, i) => {
        const t = line.trim();
        if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
        const m = QUASAR_PCT.exec(line);
        if (!m) return;
        claims += 1;
        const pct = Number(m[1] ?? m[4]);
        if (pct !== QUASAR_RATE) {
          offenders.push(`  ${rel}:${i + 1}: prints ${pct}%, agreed rate is ${QUASAR_RATE}%`);
        }
      });
    }
    expect(
      offenders.join("\n"),
      `One promise, one number. Change ${QUASAR_RATE} here and in every locale together.`,
    ).toBe("");
    expect(claims, "no Quasar Store claim matched: the scanner has gone blind").toBeGreaterThan(0);
  });

  it("every printed member percentage is a real MEMBER_RATES value", () => {
    const granted = new Set(
      ["pro", "elite", "enterprise"].map((t) => Math.round(memberRate(t, false) * 100)),
    );
    const offenders: string[] = [];
    let claims = 0;
    for (const rel of FILES) {
      const src = readFileSync(join(ROOT, rel), "utf8");
      src.split("\n").forEach((line, i) => {
        const t = line.trim();
        if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;
        const pct = memberPctOn(line);
        if (pct === null) return;
        claims += 1;
        if (!granted.has(pct)) {
          offenders.push(`  ${rel}:${i + 1}: claims ${pct}%, cart grants ${[...granted].join("/")}%`);
        }
      });
    }
    expect(
      offenders.join("\n"),
      "Printed member percentages must match MEMBER_RATES in src/lib/cart-pricing.ts.",
    ).toBe("");
    // A copy rewrite that stops matching would silently disarm the check above.
    expect(claims, "no member-pricing claim matched: the scanner has gone blind").toBeGreaterThan(0);
  });
});

