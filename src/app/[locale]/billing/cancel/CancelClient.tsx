"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { Navbar } from "@/components/Navbar";
import { localizedPath } from "@/lib/member-navigation";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import { LoadingState } from "@/components/ui/LoadingState";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type CancelReason =
  | "got_what_needed"
  | "not_seeing_results"
  | "too_expensive"
  | "no_time"
  | "not_expected"
  | "need_more_help"
  | "other";

type Step = 1 | 2 | 3 | 4;

interface TierInfo {
  id: string;
  name: string;
  slug: string;
  price: number;
  yearlyPrice: number | null;
  permissionLevel: number;
  features: string[];
}

interface CancelData {
  subscription: {
    id: string;
    status: string;
    interval: "monthly" | "yearly";
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    hasPaused: boolean;
    tier: TierInfo;
  };
  allTiers: TierInfo[];
  progress: {
    milestonesCompleted: number;
    activationTasksDone: number;
  };
  selectedPath: string | null;
}

const REASONS: { value: CancelReason; label: string }[] = [
  { value: "got_what_needed", label: "I got what I needed" },
  { value: "not_seeing_results", label: "I'm not seeing results yet" },
  { value: "too_expensive", label: "It's too expensive right now" },
  { value: "no_time", label: "I don't have time to use it" },
  { value: "not_expected", label: "The content wasn't what I expected" },
  { value: "need_more_help", label: "I need more personal help" },
  { value: "other", label: "Other" },
];

// Legacy "entrepreneur" rows render as Script Creator. Never persisted going forward.
const PATHS: Record<string, string> = {
  server_owner: "Server Creator",
  developer: "Script Creator",
  entrepreneur: "Script Creator",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Tier amounts from /api/billing/cancel-data are DB prices denominated in
// USD (the PRICING matrix base currency). Never render a bare "$".
const MATRIX_CURRENCY = "USD";

function formatPrice(cents: number): string {
  return formatMinorUnits(cents, MATRIX_CURRENCY);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function CancelPage() {
  const router = useRouter();
  const locale = useLocale();

  // Data state
  const [data, setData] = useState<CancelData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Flow state
  const [step, setStep] = useState<Step>(1);
  const [reason, setReason] = useState<CancelReason | null>(null);
  const [otherText, setOtherText] = useState("");
  const [wouldHaveStayed, setWouldHaveStayed] = useState("");
  const [expectationText, setExpectationText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Testimonial state (for "got what I needed")
  const [testimonialWin, setTestimonialWin] = useState("");
  const [testimonialSubmitted, setTestimonialSubmitted] = useState(false);

  // Fetch cancel data
  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/billing/cancel-data");
        if (!res.ok) {
          if (res.status === 404) {
            router.push(localizedPath(locale, "/account#membership"));
            return;
          }
          throw new Error("Failed to load data");
        }
        const json = await res.json();
        setData(json);
      } catch {
        setError("Unable to load your subscription details.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [locale, router]);

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  const submitOutcome = useCallback(
    async (
      outcome: "cancelled" | "downgraded" | "paused" | "retained" | "path_switched",
      extras?: { newTierId?: string },
    ) => {
      if (!reason) return;
      setSubmitting(true);
      setSubmitError(null);
      try {
        const res = await fetch("/api/billing/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reason,
            reasonText: reason === "other" ? otherText : undefined,
            wouldHaveStayed: wouldHaveStayed || undefined,
            outcome,
            newTierId: extras?.newTierId,
          }),
        });
        if (!res.ok) {
          const json = await res.json().catch(() => null);
          throw new Error(json?.error ?? "Something went wrong");
        }
        if (outcome === "cancelled") {
          setStep(4);
        } else {
          // Retained, downgraded, paused, path_switched, go to account
          router.push(localizedPath(locale, "/account#membership"));
        }
      } catch (err) {
        setSubmitError(
          err instanceof Error ? err.message : "Something went wrong. Please try again.",
        );
      } finally {
        setSubmitting(false);
      }
    },
    [reason, otherText, wouldHaveStayed, locale, router],
  );

  const submitTestimonial = useCallback(async () => {
    if (!testimonialWin.trim() || !data?.selectedPath) return;
    try {
      await fetch("/api/user/testimonial", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          biggestWin: testimonialWin,
          wouldRecommend: true,
          canFeature: true,
        }),
      });
      setTestimonialSubmitted(true);
    } catch {
      // Non-critical, don't block flow
    }
  }, [testimonialWin, data?.selectedPath]);

  const switchPath = useCallback(async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      // Pick next available path
      const current = data?.selectedPath;
      const available = Object.keys(PATHS).filter((p) => p !== current);
      const newPath = available[0] ?? "developer";

      await fetch("/api/user/path", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: newPath }),
      });

      await submitOutcome("path_switched");
    } catch {
      setSubmitError("Failed to switch path. Please try again.");
      setSubmitting(false);
    }
  }, [data?.selectedPath, submitOutcome]);

  // ---------------------------------------------------------------------------
  // Render helpers
  // ---------------------------------------------------------------------------

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="mx-auto max-w-xl px-6 py-12">
          <LoadingState size="page" />
        </main>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="mx-auto max-w-xl px-6 py-12 text-center">
          <p className="text-sm text-destructive mb-4">
            {error ?? "Something went wrong."}
          </p>
          <button
            onClick={() => router.push(localizedPath(locale, "/account#membership"))}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
          >
            Back to Account
          </button>
        </main>
      </div>
    );
  }

  const { subscription, allTiers, progress } = data;
  const currentTier = subscription.tier;
  const archiveTier = allTiers.find((t) => t.slug === "archive");
  const eliteTier = allTiers.find((t) => t.slug === "elite");
  const isElite = currentTier.slug === "elite";
  const endDate = subscription.currentPeriodEnd
    ? formatDate(subscription.currentPeriodEnd)
    : "the end of your billing period";

  // ---------------------------------------------------------------------------
  // Step 1: Reason Selection
  // ---------------------------------------------------------------------------

  function renderStep1() {
    return (
      <>
        <h1 className="font-display text-2xl font-bold text-foreground">
          Before you go
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your feedback helps us build something better.
        </p>

        <fieldset className="mt-8">
          <legend className="sr-only">Reason for canceling</legend>
          <div className="space-y-2.5">
            {REASONS.map((r) => (
              <label
                key={r.value}
                className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition-colors ${
                  reason === r.value
                    ? "border-accent bg-accent/5"
                    : "border-border hover:border-accent"
                }`}
              >
                <input
                  type="radio"
                  name="cancel-reason"
                  value={r.value}
                  checked={reason === r.value}
                  onChange={() => setReason(r.value)}
                  className="h-4 w-4 accent-accent"
                />
                <span className="text-sm font-medium text-foreground">
                  {r.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {reason === "other" && (
          <textarea
            value={otherText}
            onChange={(e) => setOtherText(e.target.value)}
            placeholder="Tell us more..."
            rows={3}
            className="mt-4 w-full resize-none rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-2 focus-visible:outline-ring"
          />
        )}

        <div className="mt-6">
          <label className="block text-sm font-medium text-foreground mb-1.5">
            What would have made you stay?
            <span className="text-muted-foreground font-normal"> (optional)</span>
          </label>
          <textarea
            value={wouldHaveStayed}
            onChange={(e) => setWouldHaveStayed(e.target.value)}
            placeholder="Anything you'd like to share..."
            rows={2}
            className="w-full resize-none rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-2 focus-visible:outline-ring"
          />
        </div>

        <div className="mt-8 flex gap-3">
          <button
            onClick={() => router.push(localizedPath(locale, "/account#membership"))}
            className="flex-1 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Never mind
          </button>
          <button
            onClick={() => setStep(2)}
            disabled={!reason}
            className="flex-1 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Continue
          </button>
        </div>
      </>
    );
  }

  // ---------------------------------------------------------------------------
  // Step 2: Smart Response
  // ---------------------------------------------------------------------------

  function renderStep2() {
    if (!reason) return null;

    const renderActions = (
      primaryLabel: string,
      primaryAction: () => void,
      secondaryLabel?: string,
    ) => (
      <div className="mt-6 flex flex-col gap-2">
        {submitError && (
          <p className="text-sm text-destructive mb-2" role="alert">
            {submitError}
          </p>
        )}
        <button
          onClick={primaryAction}
          disabled={submitting}
          className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {submitting ? "Processing..." : primaryLabel}
        </button>
        <button
          onClick={() => setStep(3)}
          disabled={submitting}
          className="w-full px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {secondaryLabel ?? "Continue to cancel"}
        </button>
      </div>
    );

    switch (reason) {
      // 1. Got what I needed
      case "got_what_needed": {
        return (
          <>
            <div className="rounded-lg border border-accent/30 bg-accent/5 p-5">
              <h2 className="font-display text-lg font-bold text-foreground">
                Congratulations on your progress
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                We're glad FiveM Coach helped you reach your goals. If you ever want to revisit the material, our Archive plan keeps everything accessible.
              </p>
            </div>

            {archiveTier && (
              <div className="mt-4 rounded-lg border border-border bg-card p-4">
                <p className="text-sm font-semibold text-foreground">
                  Archive Pass, {formatPrice(archiveTier.price)}/mo
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Read-only access to all course content and community archives.
                </p>
              </div>
            )}

            {/* Testimonial form */}
            <div className="mt-5 rounded-lg border border-border bg-card p-4">
              <p className="text-sm font-semibold text-foreground mb-2">
                Share your biggest win
              </p>
              {testimonialSubmitted ? (
                <p className="text-sm text-success">
                  Thank you for sharing your experience!
                </p>
              ) : (
                <>
                  <textarea
                    value={testimonialWin}
                    onChange={(e) => setTestimonialWin(e.target.value)}
                    placeholder="What was your biggest win from FiveM Coach?"
                    rows={2}
                    className="w-full resize-none rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-2 focus-visible:outline-ring"
                  />
                  {testimonialWin.trim() && (
                    <button
                      onClick={submitTestimonial}
                      className="mt-2 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
                    >
                      Submit Testimonial
                    </button>
                  )}
                </>
              )}
            </div>

            {archiveTier
              ? renderActions(
                  `Switch to Archive (${formatPrice(archiveTier.price)}/mo)`,
                  () =>
                    submitOutcome("downgraded", {
                      newTierId: archiveTier.id,
                    }),
                )
              : renderActions("Keep My Membership", () =>
                  submitOutcome("retained"),
                )}
          </>
        );
      }

      // 2. Not seeing results
      case "not_seeing_results": {
        const currentPath = data?.selectedPath;
        const otherPaths = Object.entries(PATHS).filter(
          ([key]) => key !== currentPath,
        );

        return (
          <>
            <h2 className="font-display text-lg font-bold text-foreground">
              Let's find a better fit
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Sometimes the right path makes all the difference. You're
              currently on{" "}
              <span className="font-semibold text-foreground">
                {currentPath ? PATHS[currentPath] : "no path"}
              </span>
              . Try switching to see different content tailored to your goals.
            </p>

            <div className="mt-4 space-y-2">
              {otherPaths.map(([key, label]) => (
                <div
                  key={key}
                  className="rounded-lg border border-border bg-card p-4"
                >
                  <p className="text-sm font-semibold text-foreground">
                    {label} Path
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Specialized curriculum, milestones, and community for{" "}
                    {label.toLowerCase()}s.
                  </p>
                </div>
              ))}
            </div>

            {renderActions("Switch Path", switchPath)}
          </>
        );
      }

      // 3. Too expensive
      case "too_expensive": {
        const isMonthly =
          subscription.interval === "monthly" || !subscription.interval;
        const yearlySavings =
          isMonthly && currentTier.yearlyPrice
            ? currentTier.price * 12 - currentTier.yearlyPrice
            : 0;

        return (
          <>
            <h2 className="font-display text-lg font-bold text-foreground">
              A more affordable option
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Instead of leaving, consider an option that fits your budget.
            </p>

            {/* Primary offer: switch to yearly billing (monthly subscribers only) */}
            {isMonthly && currentTier.yearlyPrice && yearlySavings > 0 && (
              <div className="mt-4 rounded-xl border-2 border-accent/30 bg-accent/5 p-5">
                <p className="text-base font-semibold text-foreground">
                  Switch to yearly and save big
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Pay {formatPrice(currentTier.yearlyPrice)}/year instead of{" "}
                  {formatPrice(currentTier.price * 12)}/year. That&apos;s just{" "}
                  {formatPrice(Math.round(currentTier.yearlyPrice / 12))}/mo,
                  saving you {formatPrice(yearlySavings)} per year.
                </p>
                <button
                  onClick={async () => {
                    setSubmitting(true);
                    setSubmitError(null);
                    try {
                      // Record retention, then redirect to checkout for yearly switch
                      await submitOutcome("retained");
                      router.push(
                        `/checkout?tier=${currentTier.slug}&billing=yearly`,
                      );
                    } catch {
                      setSubmitError(
                        "Could not process. Please try again.",
                      );
                      setSubmitting(false);
                    }
                  }}
                  disabled={submitting}
                  className="mt-3 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {submitting
                    ? "Processing..."
                    : `Switch to yearly, ${formatPrice(Math.round(currentTier.yearlyPrice / 12))}/mo`}
                </button>
              </div>
            )}

            {/* Stay-for-discount: applies the configured retention coupon (25% off
                the next payment) and un-cancels. Highest-converting save for
                price-sensitive churners; coupon id resolved server-side. */}
            <div className="mt-3 rounded-xl border border-accent/30 p-5">
              <p className="text-sm font-semibold text-foreground">
                Or take 25% off your next payment and stay
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                We apply the discount to your current plan right now. No downgrade, keep everything.
              </p>
              <button
                onClick={async () => {
                  setSubmitError(null);
                  try {
                    const res = await fetch("/api/billing/retention", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ offerType: "discount" }),
                    });
                    if (!res.ok) throw new Error("Failed");
                    submitOutcome("retained");
                  } catch {
                    setSubmitError("Could not apply the discount. Please try again or contact support.");
                  }
                }}
                disabled={submitting}
                className="mt-3 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {submitting ? "Processing..." : "Apply 25% off and stay"}
              </button>
            </div>

            {/* Secondary offer: downgrade to Archive */}
            {archiveTier && currentTier.slug !== "archive" && (
              <div className="mt-3 rounded-xl border border-border p-5">
                <p className="text-sm font-medium text-foreground">
                  Or switch to {archiveTier.name} ({formatPrice(archiveTier.price)}/mo)
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Keep access to purchased content and the resource library.
                </p>
                <button
                  onClick={() =>
                    submitOutcome("downgraded", {
                      newTierId: archiveTier.id,
                    })
                  }
                  disabled={submitting}
                  className="mt-3 w-full rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-secondary transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {submitting
                    ? "Processing..."
                    : `Downgrade to ${archiveTier.name}`}
                </button>
              </div>
            )}

            {/* Fallback: continue to cancel */}
            <div className="mt-4">
              <button
                onClick={() => setStep(3)}
                disabled={submitting}
                className="w-full px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Continue to cancel
              </button>
            </div>
          </>
        );
      }

      // 4. No time
      case "no_time": {
        if (subscription.hasPaused) {
          return (
            <>
              <h2 className="font-display text-lg font-bold text-foreground">
                You've already used your pause
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Each subscription includes one 30-day pause. Since you've already
                used yours, consider switching to our Archive plan to maintain
                access at a lower cost.
              </p>

              {archiveTier && (
                <div className="mt-4 rounded-lg border border-border bg-card p-4">
                  <p className="text-sm font-semibold text-foreground">
                    Archive Pass, {formatPrice(archiveTier.price)}/mo
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Read-only access to all course content.
                  </p>
                </div>
              )}

              {archiveTier
                ? renderActions(
                    `Switch to Archive (${formatPrice(archiveTier.price)}/mo)`,
                    () =>
                      submitOutcome("downgraded", {
                        newTierId: archiveTier.id,
                      }),
                  )
                : renderActions("Keep My Membership", () =>
                    submitOutcome("retained"),
                  )}
            </>
          );
        }

        return (
          <>
            <h2 className="font-display text-lg font-bold text-foreground">
              Take a breather
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Pause your membership for 30 days. Your progress stays, and you
              won't be charged during the pause.
            </p>

            <div className="mt-4 rounded-lg border border-accent/30 bg-accent/5 p-4">
              <p className="text-sm font-medium text-foreground">
                Pause for 30 days, no charge
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Your membership resumes automatically. All progress, purchases, and
                community access are preserved.
              </p>
            </div>

            {renderActions("Pause Membership", () =>
              submitOutcome("paused"),
            )}
          </>
        );
      }

      // 5. Not what I expected
      case "not_expected": {
        return (
          <>
            <h2 className="font-display text-lg font-bold text-foreground">
              Help us improve
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              We'd love to know what you were hoping for so we can make it better
              for everyone.
            </p>

            <textarea
              value={expectationText}
              onChange={(e) => setExpectationText(e.target.value)}
              placeholder="What were you expecting?"
              rows={3}
              className="mt-4 w-full resize-none rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-2 focus-visible:outline-ring"
            />

            {renderActions("Submit & Keep Membership", () =>
              submitOutcome("retained"),
            )}
          </>
        );
      }

      // 6. Need more help
      case "need_more_help": {
        if (!isElite) {
          return (
            <>
              <h2 className="font-display text-lg font-bold text-foreground">
                Get the support you need
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Our Elite plan includes a kickoff call with your roadmap written
                within 48h, and Elite Live Sessions every month.
              </p>

              {eliteTier && (
                <div className="mt-4 rounded-lg border border-border bg-card p-5">
                  <div className="flex items-baseline justify-between">
                    <p className="text-sm font-bold text-foreground">
                      Elite
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {formatPrice(eliteTier.price)}/mo
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Elite Live Sessions every month, and answers from the team
                    under 24h Mon-Fri.
                  </p>
                </div>
              )}

              <div className="mt-6 flex flex-col gap-2">
                {submitError && (
                  <p className="text-sm text-destructive mb-2" role="alert">
                    {submitError}
                  </p>
                )}
                <a
                  href={localizedPath(locale, "/#pricing")}
                  className="block w-full rounded-lg bg-accent px-4 py-2.5 text-center text-sm font-semibold text-accent-foreground hover:bg-accent-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Upgrade to Elite
                </a>
                <button
                  onClick={() => setStep(3)}
                  disabled={submitting}
                  className="w-full px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Continue to cancel
                </button>
              </div>
            </>
          );
        }

        // Already on Elite
        return (
          <>
            <h2 className="font-display text-lg font-bold text-foreground">
              We'd like to help
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              As an Elite member, you can reach the team directly. Reply to your
              welcome email and we&apos;ll pick it up before you go.
            </p>

            <div className="mt-4 rounded-lg border border-accent/30 bg-accent/5 p-4">
              <p className="text-sm font-medium text-foreground">
                Talk to the team before you go
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Reply to your welcome email to schedule a session with the team.
              </p>
            </div>

            {renderActions("Keep My Membership", () =>
              submitOutcome("retained"),
            )}
          </>
        );
      }

      // 7. Other
      case "other": {
        return (
          <>
            <h2 className="font-display text-lg font-bold text-foreground">
              Thanks for sharing
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              We appreciate your honesty. Your feedback will help us improve the
              experience for everyone.
            </p>

            {renderActions("Keep My Membership", () =>
              submitOutcome("retained"),
            )}
          </>
        );
      }

      default:
        return null;
    }
  }

  // ---------------------------------------------------------------------------
  // Step 3: Final Confirmation
  // ---------------------------------------------------------------------------

  function renderStep3() {
    return (
      <>
        <h2 className="font-display text-lg font-bold text-foreground">
          Confirm cancellation
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Just to make sure, here's what you'll lose access to.
        </p>

        <div className="mt-6 rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="flex items-baseline justify-between">
            <p className="text-sm font-semibold text-foreground">
              {currentTier.name}
            </p>
            <p className="text-xs text-muted-foreground">
              Access ends {endDate}
            </p>
          </div>

          <div className="space-y-2 text-sm text-muted-foreground">
            <p>
              You've completed{" "}
              <span className="font-semibold text-foreground">
                {progress.milestonesCompleted}/6
              </span>{" "}
              milestones and{" "}
              <span className="font-semibold text-foreground">
                {progress.activationTasksDone}
              </span>{" "}
              activation tasks.
            </p>
            <p>Your purchased products will remain accessible.</p>
          </div>
        </div>

        {submitError && (
          <p className="mt-4 text-sm text-destructive" role="alert">
            {submitError}
          </p>
        )}

        {/* Last-resort pause offer */}
        <div className="mt-6 rounded-lg border border-accent/20 bg-accent/5 p-4 text-center">
          <p className="text-sm font-medium text-foreground">Before you go, take a 30-day break instead</p>
          <p className="mt-1 text-xs text-muted-foreground">Pause your {currentTier.name} membership for 30 days. No charge during the pause, and all your progress is preserved.</p>
          <button
            onClick={async () => {
              try {
                const res = await fetch("/api/billing/retention", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ offerType: "pause" }),
                });
                if (!res.ok) throw new Error("Failed");
                submitOutcome("retained");
              } catch {
                setSubmitError("Could not process. Please try again or contact support.");
              }
            }}
            disabled={submitting}
            className="mt-3 w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {submitting ? "Processing..." : "Pause for 30 days (free)"}
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2">
          <button
            onClick={() => submitOutcome("retained")}
            disabled={submitting}
            className="w-full rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-secondary transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Keep My Membership
          </button>
          <button
            onClick={() => submitOutcome("cancelled")}
            disabled={submitting}
            className="w-full px-4 py-2 text-sm text-muted-foreground underline hover:text-foreground transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {submitting ? "Canceling..." : "Confirm Cancellation"}
          </button>
        </div>
      </>
    );
  }

  // ---------------------------------------------------------------------------
  // Step 4: Post-Cancel Confirmation
  // ---------------------------------------------------------------------------

  function renderStep4() {
    return (
      <>
        <h2 className="font-display text-lg font-bold text-foreground">
          Your membership has been cancelled
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Access continues until{" "}
          <span className="font-semibold text-foreground">{endDate}</span>.
        </p>

        <div className="mt-6 rounded-lg border border-border bg-card p-5 space-y-3">
          <p className="text-sm text-muted-foreground">
            Your purchased guides and resources remain available.
          </p>
          <p className="text-sm text-muted-foreground">
            You can resubscribe anytime from the pricing page.
          </p>
        </div>

        {/* Testimonial form for "got what I needed" */}
        {reason === "got_what_needed" && !testimonialSubmitted && (
          <div className="mt-5 rounded-lg border border-border bg-card p-4">
            <p className="text-sm font-semibold text-foreground mb-2">
              Before you go, share your biggest win?
            </p>
            <textarea
              value={testimonialWin}
              onChange={(e) => setTestimonialWin(e.target.value)}
              placeholder="What was your biggest win from FiveM Coach?"
              rows={2}
              className="w-full resize-none rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus-visible:outline-2 focus-visible:outline-ring"
            />
            {testimonialWin.trim() && (
              <button
                onClick={submitTestimonial}
                className="mt-2 rounded-lg bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer"
              >
                Submit Testimonial
              </button>
            )}
          </div>
        )}

        {reason === "got_what_needed" && testimonialSubmitted && (
          <div className="mt-5 rounded-lg border border-accent/30 bg-accent/5 p-4">
            <p className="text-sm text-foreground">
              Thank you for sharing your experience!
            </p>
          </div>
        )}

        <div className="mt-8">
          <a
            href={localizedPath(locale, "/dashboard")}
            className="inline-block rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Back to Dashboard
          </a>
        </div>
      </>
    );
  }

  // ---------------------------------------------------------------------------
  // Layout
  // ---------------------------------------------------------------------------

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="mx-auto max-w-xl px-6 py-8 sm:py-12">
        {step === 1 && renderStep1()}
        {step === 2 && renderStep2()}
        {step === 3 && renderStep3()}
        {step === 4 && renderStep4()}
      </main>
    </div>
  );
}

