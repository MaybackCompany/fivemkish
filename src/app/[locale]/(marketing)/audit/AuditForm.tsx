"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import { useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import { Mail, ArrowLeft, ArrowRight, Loader2, Check } from "lucide-react";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { localizedPath } from "@/lib/member-navigation";

// ─── Types ──────────────────────────────────────────────────

interface Answers {
  building: string;
  challenge: string;
  experience: string;
  spent: string;
  email: string;
  discord: string;
}

type AnswerKey = keyof Answers;

interface StepConfig {
  key: AnswerKey;
  question: string;
  options?: readonly string[];
  type: "radio" | "input";
}

interface Recommendation {
  tier: string;
  price: string;
  reason: string;
  cta: string;
  href: string;
}

// ─── Steps ──────────────────────────────────────────────────

const STEPS: readonly StepConfig[] = [
  {
    key: "building",
    question: "What are you building?",
    options: ["FiveM Server", "Lua Scripts for Tebex", "Both"],
    type: "radio",
  },
  {
    key: "challenge",
    question: "What's your biggest challenge right now?",
    options: [
      "Server crashes or lag",
      "No players joining",
      "Can't sell scripts on Tebex",
      "Don't know where to start",
      "Need expert code review",
    ],
    type: "radio",
  },
  {
    key: "experience",
    question: "How long have you been working on this?",
    options: ["Just starting", "1-3 months", "3-6 months", "6+ months"],
    type: "radio",
  },
  {
    key: "spent",
    question: "How much have you spent so far?",
    options: ["Nothing yet", "$1-$200", "$200-$500", "$500+"],
    type: "radio",
  },
  {
    key: "email",
    question: "Where should we send your results?",
    type: "input",
  },
] as const;

const TOTAL_STEPS = STEPS.length;

// ─── Recommendation Engine ──────────────────────────────────

function computeRecommendation(answers: Answers): Recommendation {
  const isBeginner =
    answers.experience === "Just starting" ||
    answers.experience === "1-3 months";
  const isAdvanced =
    answers.experience === "6+ months";
  const highSpend =
    answers.spent === "$200-$500" || answers.spent === "$500+";
  const bothPaths = answers.building === "Both";
  const needsReview = answers.challenge === "Need expert code review";

  // Advanced or both paths or needs review -> Elite with strategy session
  if (isAdvanced || (bothPaths && highSpend) || needsReview) {
    return {
      tier: "Elite",
      price: "Flagship guided plan",
      reason:
        "You've invested real time and money. You need the Elite path: 1-on-1 strategy sessions, priority code reviews, and the full course library to level up fast.",
      cta: "Start Elite, see if it's right for you",
      href: "/checkout?tier=elite&billing=yearly",
    };
  }

  // Intermediate + high spend -> Elite
  if (!isBeginner && highSpend) {
    return {
      tier: "Elite",
      price: "Flagship guided plan",
      reason:
        "You've already spent real money and hit a wall. Elite gives you direct access to expert code reviews, strategy sessions, and the accountability to stop wasting resources.",
      cta: "Unlock Elite access",
      href: "/checkout?tier=elite&billing=yearly",
    };
  }

  // Beginner + low spend -> Builder (tier slug stays "pro" in checkout)
  return {
    tier: "Builder",
    price: "Self-paced plan",
    reason:
      "You're early in your journey, that's the best time to start with the right foundation. Builder gives you the full course library, community access, and the roadmap to build momentum fast.",
    cta: "Get started with Builder",
    href: "/checkout?tier=pro&billing=yearly",
  };
}

// ─── Component ──────────────────────────────────────────────

export function AuditForm() {
  const locale = useLocale();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({
    building: "",
    challenge: "",
    experience: "",
    spent: "",
    email: "",
    discord: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const current = STEPS[step];
  const isLastStep = step === TOTAL_STEPS - 1;
  const progress = ((step + 1) / TOTAL_STEPS) * 100;

  function selectOption(value: string) {
    setAnswers((prev) => ({ ...prev, [current.key]: value }));
    // Auto-advance on radio selection
    if (!isLastStep) {
      setTimeout(() => setStep((s) => s + 1), 200);
    }
  }

  function goBack() {
    if (step > 0) {
      setStep((s) => s - 1);
      setError("");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const email = answers.email.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          discordUsername: answers.discord.trim() || undefined,
          source: "audit",
          // The qualifying answers ARE the audit context; store them with
          // the lead instead of dropping them at the door.
          meta: {
            building: answers.building,
            challenge: answers.challenge,
            experience: answers.experience,
            spent: answers.spent,
          },
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Something went wrong. Please try again.");
      }

      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  // ─── Results View ───────────────────────────────────────

  if (submitted) {
    const rec = computeRecommendation(answers);

    return (
      <div className="mx-auto max-w-xl">
        <div
          className="rounded-xl border border-border bg-card p-6"
          style={{ animation: "auditFadeIn 400ms ease-out" }}
        >
          <div className="flex items-center gap-2 text-success">
            <Check className="h-5 w-5" />
            <p className="text-sm font-medium">Audit complete</p>
          </div>

          <p className="mt-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Based on your answers, here&apos;s what we recommend
          </p>

          {/* Recommendation Card */}
          <div className="mt-4 rounded-xl border border-border bg-secondary p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-xl font-semibold">{rec.tier}</h2>
              <span className="shrink-0 text-sm font-medium text-accent">
                {rec.price}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {rec.reason}
            </p>
            <a
              href={localizedPath(locale, rec.href)}
              className="mt-5 flex w-full items-center justify-center rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98]"
            >
              {rec.cta}
            </a>
          </div>

          {/* Fallback CTA */}
          <div className="mt-6 text-center">
            <p className="text-xs text-muted-foreground">
              Not ready to commit?{" "}
              <a
                href={DISCORD_INVITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-accent underline decoration-accent/30 underline-offset-2 transition-colors duration-150 hover:text-accent-hover"
              >
                Join our free Discord community
              </a>
            </p>
          </div>
        </div>

        {/* Inline keyframes */}
        <style>{`
          @keyframes auditFadeIn {
            from { opacity: 0; transform: translateY(8px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}</style>
      </div>
    );
  }

  // ─── Form View ──────────────────────────────────────────

  return (
    <div className="mx-auto max-w-xl">
      {/* Progress Bar */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            Step {step + 1} of {TOTAL_STEPS}
          </span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Step Content */}
      <div
        key={step}
        className="rounded-xl border border-border bg-card p-6"
        style={{ animation: "auditFadeIn 300ms ease-out" }}
      >
        <h2 className="font-display text-xl font-semibold">{current.question}</h2>

        {/* Radio Options */}
        {current.type === "radio" && current.options && (
          <div className="mt-5 flex flex-col gap-3">
            {current.options.map((option) => {
              const selected = answers[current.key] === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => selectOption(option)}
                  className={`flex w-full items-center rounded-xl border px-4 py-3.5 text-left text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    selected
                      ? "border-accent bg-accent/5 font-medium text-foreground"
                      : "border-border bg-card text-muted-foreground hover:border-accent/40 hover:bg-secondary"
                  }`}
                >
                  <span
                    className={`mr-3 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150 ${
                      selected
                        ? "border-accent bg-accent"
                        : "border-border"
                    }`}
                  >
                    {selected && (
                      <Check className="h-3 w-3 text-accent-foreground" />
                    )}
                  </span>
                  {option}
                </button>
              );
            })}
          </div>
        )}

        {/* Email + Discord Input */}
        {current.type === "input" && (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Email */}
            <div>
              <label
                htmlFor="audit-email"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Email address <span className="text-destructive">*</span>
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="audit-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={answers.email}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, email: e.target.value }))
                  }
                  className="w-full rounded-lg border border-border bg-background py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground/60 transition-colors duration-150 focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                />
              </div>
            </div>

            {/* Discord (optional) */}
            <div>
              <label
                htmlFor="audit-discord"
                className="mb-1.5 block text-xs font-medium text-muted-foreground"
              >
                Discord username{" "}
                <span className="text-muted-foreground/60">(optional)</span>
              </label>
              <input
                id="audit-discord"
                type="text"
                autoComplete="off"
                placeholder="username#1234"
                value={answers.discord}
                onChange={(e) =>
                  setAnswers((prev) => ({ ...prev, discord: e.target.value }))
                }
                className="w-full rounded-lg border border-border bg-background py-2.5 px-4 text-sm text-foreground placeholder:text-muted-foreground/60 transition-colors duration-150 focus:border-accent focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
            </div>

            {/* Error */}
            {error && (
              <p className="text-xs font-medium text-destructive">{error}</p>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                "Get my results"
              )}
            </button>
          </form>
        )}

        {/* Navigation */}
        <div className="mt-5 flex items-center justify-between">
          {step > 0 ? (
            <button
              type="button"
              onClick={goBack}
              className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          ) : (
            <span />
          )}

          {/* Forward hint for radio steps (if already selected) */}
          {current.type === "radio" && answers[current.key] && !isLastStep && (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="flex items-center gap-1.5 text-xs font-medium text-accent transition-colors duration-150 hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Next
              <CtaIndicator />
            </button>
          )}
        </div>
      </div>

      {/* Inline keyframes */}
      <style>{`
        @keyframes auditFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

