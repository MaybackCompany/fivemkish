import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import {
  DUNNING_EMAIL_DAYS,
  LAST_DUNNING_EMAIL_DAY,
  STRIPE_RETRY_WINDOW_DAYS_ENV,
  stripeRetryWindowDays,
} from "@/lib/dunning-schedule";

// Vitest loads neither .env nor .env.production (setup.ts hardcodes its own
// vars), so a number recorded where the app actually reads it — the env files
// Next loads at boot — would be invisible here and the test would stay red
// forever. Mirror ONLY this key into process.env, without printing anything
// from those files. The gate still fails when the number is recorded nowhere.
if (!process.env[STRIPE_RETRY_WINDOW_DAYS_ENV]) {
  for (const file of [".env.production", ".env"]) {
    const p = join(__dirname, "..", "..", file);
    if (!existsSync(p)) continue;
    const m = readFileSync(p, "utf8").match(
      new RegExp(`^${STRIPE_RETRY_WINDOW_DAYS_ENV}=(.+)$`, "m"),
    );
    if (m) {
      process.env[STRIPE_RETRY_WINDOW_DAYS_ENV] = m[1].trim();
      break;
    }
  }
}

/**
 * T1.7 — the recovery sequence must finish while there is still something to
 * recover.
 *
 * This test is RED BY DESIGN until someone reads the Stripe dashboard and sets
 * STRIPE_RETRY_WINDOW_DAYS. That is deliberate: the failure it guards against
 * is silent on both sides. Our cron looks correct, Stripe's settings look
 * correct, and the day-7 email still lands on a cancelled subscription.
 *
 * To go green, check three things in Stripe (Billing -> Subscriptions ->
 * Manage failed payments) and set the env var to the real number:
 *   1. Smart Retries is ON
 *   2. what happens when retries are exhausted (cancel / leave past_due)
 *   3. the retry window outlives day 7, since `past_due` still grants
 *      entitlement (src/lib/billing-tier.ts:56)
 *
 * If the answer turns out to be that Stripe cancels before day 7, the fix is
 * one of: lengthen the retry window, or move the last email earlier. Do NOT
 * satisfy this test by lowering LAST_DUNNING_EMAIL_DAY without moving the cron
 * that sends it — check-triggers is the thing that actually schedules.
 */
describe("T1.7: dunning finishes inside Stripe's retry window", () => {
  it("keeps the email days and the cron in agreement", () => {
    expect([...DUNNING_EMAIL_DAYS]).toEqual([0, 3, 7]);
    expect(LAST_DUNNING_EMAIL_DAY).toBe(7);

    // The constant above only MIRRORS the cron, so on its own it would sit
    // green while someone moved the real schedule. Read the cron's actual
    // runDunningFollowup(...) calls and require them to agree.
    const cron = readFileSync(
      join(__dirname, "..", "app", "api", "cron", "check-triggers", "route.ts"),
      "utf8",
    );
    const calls = [...cron.matchAll(/runDunningFollowup\(\s*"dunning_day(\d+)"\s*,\s*(\d+)\s*,/g)];
    expect(calls.length, "no runDunningFollowup calls found: this scan has gone blind").toBe(2);

    const cronDays = calls.map((m) => Number(m[2])).sort((a, b) => a - b);
    const followupDays = DUNNING_EMAIL_DAYS.filter((d) => d > 0);
    expect(
      cronDays,
      "check-triggers sends dunning on different days than DUNNING_EMAIL_DAYS declares.",
    ).toEqual([...followupDays]);

    // The log template name must match the day it is sent on, or the dedup key
    // stops meaning what it says.
    for (const m of calls) expect(Number(m[1])).toBe(Number(m[2]));
  });

  it("has a retry window recorded from the Stripe dashboard", () => {
    expect(
      stripeRetryWindowDays(),
      `${STRIPE_RETRY_WINDOW_DAYS_ENV} is not set. Involuntary churn is roughly half of all ` +
        `churn and this is the cheapest revenue in the business, but the number lives in the ` +
        `Stripe dashboard and nothing in this repo can read it. Set it in .env.production ` +
        `(and .env) once you have confirmed Smart Retries is on and seen the retry schedule.`,
    ).not.toBeNull();
  });

  it("finishes the sequence before the subscription can be cancelled", () => {
    const window = stripeRetryWindowDays();
    if (window === null) return; // already reported by the test above

    expect(
      window,
      `Stripe stops retrying after ${window} days, but the last dunning email goes out on day ` +
        `${LAST_DUNNING_EMAIL_DAY}. Because past_due still grants entitlement, the member keeps ` +
        `access for exactly as long as Stripe retries — so that email would arrive after the ` +
        `subscription was already cancelled and access already gone. Lengthen the retry window ` +
        `or move the last email earlier.`,
    ).toBeGreaterThan(LAST_DUNNING_EMAIL_DAY);
  });
});

