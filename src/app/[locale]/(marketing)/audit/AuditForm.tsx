"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocale } from "next-intl";
import { Mail, ArrowLeft, Loader2, Check } from "@/components/icons";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { localizedPath } from "@/lib/member-navigation";
import { publicPlanFeatureSummary } from "@/lib/offer-pages";
import styles from "../Diagnostics.module.css";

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

// ─── Answer-based routing ───────────────────────────────────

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

  // Advanced or review-heavy projects benefit from VIP guidance.
  if (isAdvanced || (bothPaths && highSpend) || needsReview) {
    return {
      tier: "VIP",
      price: "€199 monthly or €1,669 yearly",
      reason:
        "VIP combines Membership with private onboarding, a personal roadmap, two mentorship calls per month, and project reviews.",
      cta: "Review FiveMCoach VIP",
      href: "/plans/vip",
    };
  }

  // Intermediate projects with meaningful sunk cost also benefit from review.
  if (!isBeginner && highSpend) {
    return {
      tier: "VIP",
      price: "€199 monthly or €1,669 yearly",
      reason:
        "VIP adds private guidance and recurring reviews while you keep ownership of the implementation.",
      cta: "Review FiveMCoach VIP",
      href: "/plans/vip",
    };
  }

  // The internal pro slug remains stable for Membership checkout compatibility.
  return {
    tier: "Membership",
    price: "€49 monthly or €399 yearly",
    reason: publicPlanFeatureSummary("membership", 5),
    cta: "Review FiveMCoach Membership",
    href: "/plans/membership",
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
  const questionRef = useRef<HTMLHeadingElement>(null);

  const current = STEPS[step];
  const isLastStep = step === TOTAL_STEPS - 1;
  const progress = ((step + 1) / TOTAL_STEPS) * 100;

  useEffect(() => {
    if (step > 0) questionRef.current?.focus();
  }, [step]);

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
          // The submitted answers are the routing context; store them with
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
      <div className={styles.resultPanel} aria-live="polite">
          <div className={styles.successLine}>
            <Check aria-hidden="true" />
            <p>Answer-based routing summary</p>
          </div>

          <p className={styles.resultLabel}>
            This planning heuristic maps your answers to a public FiveMCoach offer. It is not a
            technical inspection, personalized advice, or an outcome prediction.
          </p>

          <div className={styles.recommendation}>
            <div className={styles.recommendationHeader}>
              <h2>{rec.tier}</h2>
              <span>{rec.price}</span>
            </div>
            <p className={styles.resultCopy}>{rec.reason}</p>
            <a
              href={localizedPath(locale, rec.href)}
              className={`${styles.primaryAction} ${styles.submitButton}`}
            >
              {rec.cta}
            </a>
          </div>

          <div>
            <p className={styles.fallbackCopy}>
              Not ready to commit?{" "}
              <a
                href={DISCORD_INVITE_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Join our free Discord community
              </a>
            </p>
          </div>
      </div>
    );
  }

  // ─── Form View ──────────────────────────────────────────

  return (
    <div className={styles.formFrame}>
      <div className={styles.progressBlock}>
        <div className={styles.progressMeta}>
          <span>
            Step {step + 1} of {TOTAL_STEPS}
          </span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-label="Routing progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <div
            className={styles.progressBar}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div
        key={step}
        className={styles.stepPanel}
      >
        <h2 ref={questionRef} tabIndex={-1} className={styles.stepTitle}>{current.question}</h2>

        {current.type === "radio" && current.options && (
          <div className={styles.choiceGrid}>
            {current.options.map((option) => {
              const selected = answers[current.key] === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => selectOption(option)}
                  aria-pressed={selected}
                  className={`${styles.choice} ${selected ? styles.choiceSelected : ""}`}
                >
                  <span className={styles.choiceMark} aria-hidden="true">
                    {selected && (
                      <Check />
                    )}
                  </span>
                  <span className={styles.choiceText}>{option}</span>
                </button>
              );
            })}
          </div>
        )}

        {current.type === "input" && (
          <form onSubmit={handleSubmit} className={styles.fieldStack} noValidate>
            <div>
              <label
                htmlFor="audit-email"
                className={styles.fieldLabel}
              >
                Email address <span aria-hidden="true">*</span>
              </label>
              <div className={styles.inputWrap}>
                <Mail className={styles.inputIcon} aria-hidden="true" />
                <input
                  id="audit-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={answers.email}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "audit-error" : undefined}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, email: e.target.value }))
                  }
                  className={styles.inputWithIcon}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="audit-discord"
                className={styles.fieldLabel}
              >
                Discord username{" "}
                <span className={styles.fieldHint}>(optional)</span>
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
                className={styles.input}
              />
            </div>

            {error && (
              <p id="audit-error" className={styles.error} role="alert">{error}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`${styles.primaryAction} ${styles.submitButton}`}
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                Sending...
                </>
              ) : (
                "Email my routing summary"
              )}
            </button>
          </form>
        )}

        <div className={styles.stepNavigation}>
          {step > 0 ? (
            <button
              type="button"
              onClick={goBack}
              className={styles.backButton}
            >
              <ArrowLeft aria-hidden="true" />
              Back
            </button>
          ) : (
            <span />
          )}

          {current.type === "radio" && answers[current.key] && !isLastStep && (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className={styles.nextButton}
            >
              Next
              <CtaIndicator />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
