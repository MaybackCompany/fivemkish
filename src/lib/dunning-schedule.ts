/**
 * Dunning schedule, and the one relationship nothing else in the codebase can
 * see.
 *
 * Involuntary churn recovery has two halves and they live in different systems.
 * Ours sends day 0 (Stripe `invoice.payment_failed` webhook) then day 3 and day
 * 7 (`check-triggers` cron). Stripe's half decides how long it retries the card
 * and what it does when retries run out.
 *
 * The trap: a `past_due` subscription still GRANTS entitlement
 * (`src/lib/billing-tier.ts:56`), so our grace period is not a number we chose
 * anywhere. It is however long Stripe keeps retrying. If Stripe gives up before
 * day 7, the last and most persuasive dunning email arrives after the
 * subscription is already cancelled and the member has already lost access.
 *
 * Neither side looks wrong on its own, which is why this has to be asserted
 * rather than remembered. See `dunning-schedule.test.ts`.
 */

/** Days after the first failed payment on which we email. Day 0 = webhook. */
export const DUNNING_EMAIL_DAYS = [0, 3, 7] as const;

/** The last day we email. The retry window must outlive this. */
export const LAST_DUNNING_EMAIL_DAY = Math.max(...DUNNING_EMAIL_DAYS);

/**
 * How many days Stripe keeps retrying a failed payment before it stops and
 * cancels (Billing -> Subscriptions -> "Manage failed payments"). Read from
 * env because it is dashboard configuration, not code — nothing here can
 * enforce it, so the number has to be mirrored in deliberately.
 *
 * Unset on purpose until the dashboard is read. The test below FAILS while it
 * is unset, which is the point: a red test is a reminder that cannot be
 * skimmed past, and this relationship is invisible from either side alone.
 *
 * 2026-08-09, what the API could and could not see. Live retry telemetry on a
 * a real past_due invoice: attempt 7 at day 18.3
 * with attempt 8 scheduled at day 18.6, auto_advance true — so Smart Retries
 * is ON and the window demonstrably outlives day 18, well past the day-7
 * email. 18 is therefore a VERIFIED FLOOR, and understating the window only
 * makes the assertion stricter. What the API cannot answer: the configured
 * window itself, and what Stripe does when retries exhaust (cancel vs leave
 * past_due — the latter would grant entitlement indefinitely on a dead card).
 * Those two remain dashboard reads. Trap logged for the next reader: the
 * sub's cancel_at sat at exactly invoice+31.00d and looked like the window —
 * it was the July period end on a member-requested cancellation.
 */
export const STRIPE_RETRY_WINDOW_DAYS_ENV = "STRIPE_RETRY_WINDOW_DAYS";

export function stripeRetryWindowDays(): number | null {
  const raw = process.env[STRIPE_RETRY_WINDOW_DAYS_ENV];
  if (!raw?.trim()) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

