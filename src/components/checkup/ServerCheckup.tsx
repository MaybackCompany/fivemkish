"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "@/components/icons";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { trackEvent } from "@/lib/analytics";
import {
  CHECKUP_QUESTIONS,
  parseCheckupAnswers,
  resolveCheckupResult,
  type CheckupAnswers,
  type CheckupQuestionId,
  type CheckupRoute,
} from "@/lib/checkup-result";
import { localizedPath } from "@/lib/member-navigation";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import styles from "@/app/[locale]/(marketing)/Diagnostics.module.css";

type AnswersDraft = Partial<CheckupAnswers>;
type Stage = "quiz" | "result";

const ROUTE_TO_PLAN = {
  membership: PUBLIC_PLAN_PAGES.membership,
  vip: PUBLIC_PLAN_PAGES.vip,
  enterprise: PUBLIC_PLAN_PAGES.enterprise,
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ServerCheckup() {
  const t = useTranslations("checkup");
  const locale = useLocale();
  const [stage, setStage] = useState<Stage>("quiz");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<AnswersDraft>({});
  const questionRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    trackEvent("quiz_started");
  }, []);

  useEffect(() => {
    if (step > 0 || stage === "result") questionRef.current?.focus();
  }, [stage, step]);

  const question = CHECKUP_QUESTIONS[step];
  const progress = stage === "result"
    ? 100
    : Math.round(((step + 1) / CHECKUP_QUESTIONS.length) * 100);
  const completeAnswers = useMemo(() => parseCheckupAnswers(answers), [answers]);
  const result = completeAnswers ? resolveCheckupResult(completeAnswers) : null;

  function pick(value: string) {
    const next = { ...answers, [question.id]: value } as AnswersDraft;
    setAnswers(next);
    trackEvent("quiz_step", { step: step + 1, question: question.id, value });
    if (step < CHECKUP_QUESTIONS.length - 1) {
      setStep((current) => current + 1);
      return;
    }

    const completed = parseCheckupAnswers(next);
    if (!completed) return;
    const resolved = resolveCheckupResult(completed);
    trackEvent("quiz_completed", {
      route: resolved.route,
      audience_path: resolved.audiencePath,
    });
    setStage("result");
  }

  function editAnswers() {
    setStage("quiz");
    setStep(0);
  }

  function startAgain() {
    setAnswers({});
    setStep(0);
    setStage("quiz");
    trackEvent("quiz_restarted");
  }

  return (
    <div className={styles.diagnosticFrame}>
      <div className={styles.progressBlock}>
        <div className={styles.progressMeta}>
          <span>{stage === "quiz"
            ? t("progress.step", { current: step + 1, total: CHECKUP_QUESTIONS.length })
            : t("progress.complete")}</span>
          <span>{progress}%</span>
        </div>
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-label={t("progress.label")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className={styles.progressBar} style={{ width: `${progress}%` }} />
        </div>
      </div>

      {stage === "quiz" ? (
        <div className={styles.stepPanel} key={question.id}>
          <p className={styles.stepLabel}>{t("questionLabel", { current: step + 1 })}</p>
          <h2 ref={questionRef} tabIndex={-1} className={styles.stepTitle}>
            {t(`questions.${question.id}.title`)}
          </h2>
          <p className={styles.stepHelper}>{t(`questions.${question.id}.helper`)}</p>

          <div className={styles.choiceGrid}>
            {question.choices.map((choice) => {
              const selected = answers[question.id] === choice;
              return (
                <button
                  key={choice}
                  type="button"
                  onClick={() => pick(choice)}
                  aria-pressed={selected}
                  className={`${styles.choice} ${selected ? styles.choiceSelected : ""}`}
                >
                  <span className={styles.choiceText}>
                    {t(`questions.${question.id}.choices.${choice}`)}
                  </span>
                  <ArrowRight className={styles.choiceArrow} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((current) => current - 1)}
              className={`${styles.backButton} ${styles.quizBack}`}
            >
              <ArrowLeft aria-hidden="true" /> {t("back")}
            </button>
          ) : null}
        </div>
      ) : result && completeAnswers ? (
        <ResultView
          answers={completeAnswers}
          result={result}
          locale={locale}
          onEdit={editAnswers}
          onRestart={startAgain}
          headingRef={questionRef}
        />
      ) : null}
    </div>
  );
}

function ResultView({
  answers,
  result,
  locale,
  onEdit,
  onRestart,
  headingRef,
}: {
  answers: CheckupAnswers;
  result: ReturnType<typeof resolveCheckupResult>;
  locale: string;
  onEdit: () => void;
  onRestart: () => void;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const t = useTranslations("checkup");
  const [email, setEmail] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [capture, setCapture] = useState<"idle" | "saving" | "done">("idle");
  const [captureError, setCaptureError] = useState("");
  const emailValid = EMAIL_RE.test(email.trim());
  const plan = result.route === "compare" ? null : ROUTE_TO_PLAN[result.route];
  const routeName = plan?.publicName ?? t("results.routes.compare.name");
  const routeDescription = t(`results.routes.${result.route}.description`);
  const destination = localizedPath(locale, result.destination);

  useEffect(() => {
    trackEvent("quiz_result_view", {
      route: result.route,
      audience_path: result.audiencePath,
    });
  }, [result.audiencePath, result.route]);

  async function captureLead(event: React.FormEvent) {
    event.preventDefault();
    if (!emailValid || capture !== "idle") return;
    setCapture("saving");
    setCaptureError("");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          source: "quiz",
          leadMagnet: "server-checkup",
          locale,
          checkupAnswers: answers,
          marketingConsent,
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? t("email.error"));
      }
      trackEvent("quiz_lead_submit", {
        route: result.route,
        audience_path: result.audiencePath,
        marketing_consent: marketingConsent,
      });
      setCapture("done");
    } catch (error) {
      setCapture("idle");
      setCaptureError(error instanceof Error ? error.message : t("email.error"));
    }
  }

  return (
    <div className={styles.stepPanel} aria-live="polite">
      <p className={styles.resultLabel}>{t("results.label")}</p>
      <h2 ref={headingRef} tabIndex={-1} className={styles.resultRouteTitle}>{routeName}</h2>
      <p className={styles.resultCopy}>{routeDescription}</p>

      <h3 className={styles.riskHeading}>{t("results.why")}</h3>
      <ul className={styles.reasonList}>
        {result.reasonKeys.map((reason, index) => (
          <li key={reason} className={styles.reasonItem}>
            <span className={styles.reasonNumber} aria-hidden="true">{index + 1}</span>
            <span>{t(`results.reasons.${reason}`)}</span>
          </li>
        ))}
      </ul>

      <div className={styles.recommendation}>
        <h3>{t("results.next")}</h3>
        <ul className={styles.boundaryList}>
          <li>{t(`results.routes.${result.route}.boundaryOne`)}</li>
          <li>{t(`results.routes.${result.route}.boundaryTwo`)}</li>
        </ul>
        <div className={styles.actionRow}>
          <Link
            href={destination}
            data-checkup-primary="true"
            onClick={() => trackEvent("quiz_plan_click", {
              route: result.route,
              audience_path: result.audiencePath,
            })}
            className={styles.primaryAction}
          >
            {t(`results.routes.${result.route}.cta`)} <CtaIndicator />
          </Link>
          {result.showSampleAudit ? (
            <Link href={localizedPath(locale, "/sample-audit")} className={styles.secondaryAction}>
              {t("results.sampleAudit")}
            </Link>
          ) : null}
        </div>
        <p className={styles.calendarHint}>{t("results.boundary")}</p>
      </div>

      <div className={styles.resultControls}>
        <button type="button" className={styles.backButton} onClick={onEdit}>
          <ArrowLeft aria-hidden="true" /> {t("results.edit")}
        </button>
        <button type="button" className={styles.backButton} onClick={onRestart}>
          {t("results.restart")}
        </button>
      </div>

      <div className={styles.leadCapture}>
        {capture === "done" ? (
          <p className={styles.captureSuccess}><Check aria-hidden="true" /> {t("email.success")}</p>
        ) : (
          <form onSubmit={captureLead} noValidate>
            <div className={styles.leadCaptureIntro}>
              <p>{t("email.title")}</p>
              <p>{t("email.body")}</p>
            </div>
            <div className={styles.captureFieldsSingle}>
              <label>
                <span className={styles.fieldLabel}>{t("email.label")}</span>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder={t("email.placeholder")}
                  className={styles.input}
                />
              </label>
              <button
                type="submit"
                disabled={!emailValid || capture === "saving"}
                className={`${styles.primaryAction} ${styles.captureButton}`}
              >
                {capture === "saving"
                  ? <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  : null}
                {t("email.cta")}
              </button>
            </div>
            <label className={styles.consentRow}>
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(event) => setMarketingConsent(event.target.checked)}
              />
              <span>{t("email.marketingOptIn")}</span>
            </label>
            {captureError
              ? <p role="alert" className="mt-2 text-xs text-destructive">{captureError}</p>
              : null}
            <p className={styles.privacyCopy}>{t("email.privacy")}</p>
          </form>
        )}
      </div>
    </div>
  );
}

export type { CheckupAnswers, CheckupQuestionId, CheckupRoute };

export default ServerCheckup;
