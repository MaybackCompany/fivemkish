"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Crosshair,
  DoorOpen,
  Loader2,
  Mail,
  MessageCircle,
  Skull,
  UserX,
  Users,
  Wallet,
  Wrench,
  type LucideIcon,
} from "@/components/icons";
import { trackEvent } from "@/lib/analytics";
import { hasAnalyticsConsent } from "@/lib/consent";
import { MISTAKES, MISTAKES_MAGNET_SLUG, scoreTierFor } from "./mistakes-data";
import { TurnstileWidget, TURNSTILE_SITE_KEY } from "./TurnstileWidget";
import styles from "./Mistakes.module.css";

const DISCORD_URL = DISCORD_INVITE_URL;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ICONS: Record<string, LucideIcon> = {
  Crosshair,
  Wrench,
  UserX,
  Wallet,
  DoorOpen,
  Copy,
  Users,
};

const PROOF = [
  { value: "7", label: "server checks" },
  { value: "3", label: "review outputs" },
  { value: "0", label: "fields required to start" },
];

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

export function MistakesClient() {
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [email, setEmail] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const resultsRef = useRef<HTMLDivElement>(null);
  const scoredFired = useRef(false);

  const count = flagged.size;
  const tier = useMemo(() => scoreTierFor(count), [count]);

  useEffect(() => {
    trackEvent("lead_magnet_view", { source: utmSource(), magnet: MISTAKES_MAGNET_SLUG });
  }, []);

  useEffect(() => {
    if (count >= 1 && !scoredFired.current) {
      scoredFired.current = true;
      trackEvent("lead_magnet_scored", { mistake_count: count, magnet: MISTAKES_MAGNET_SLUG });
    }
  }, [count]);

  function toggle(id: number) {
    setFlagged((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        trackEvent("lead_magnet_mistake_checked", {
          mistake_id: id,
          magnet: MISTAKES_MAGNET_SLUG,
        });
      }
      return next;
    });
  }

  function scrollToChecklist() {
    document.getElementById("checklist")?.scrollIntoView({
      behavior: scrollBehavior(),
      block: "start",
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const value = email.trim();

    if (!EMAIL_RE.test(value)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setError("Please complete the verification below.");
      return;
    }

    setSubmitting(true);
    try {
      const mistakes = [...flagged].sort((a, b) => a - b);
      const response = await fetch("/api/mistakes/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: value,
          mistakes,
          mistake_count: mistakes.length,
          locale: document.documentElement.lang || "en",
          source: utmSource(),
          marketingConsent,
          turnstileToken,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "Something went wrong. Please try again.");
      }

      trackEvent("lead_magnet_submit", {
        mistake_count: count,
        source: utmSource(),
        magnet: MISTAKES_MAGNET_SLUG,
      });
      setSubmitted(true);
      requestAnimationFrame(() =>
        resultsRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: "start" }),
      );
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Something went wrong.");
      setTurnstileToken("");
      setTurnstileReset((value) => value + 1);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="mistakes-title">
        <div className={styles.heroInner}>
          <p className={styles.eyebrow}>
            <Skull aria-hidden="true" />
            Free server diagnostic
          </p>
          <h1 id="mistakes-title">
            Review Seven FiveM Patterns That Can <span className={styles.highlight}>Block Progress</span>
          </h1>
          <p className={styles.heroCopy}>
            A short planning diagnostic. No email is required to start, and you will see which
            patterns apply to you instantly. The result is a planning heuristic, not a promise
            about priority, revenue, player count, or launch outcomes.
          </p>
          <button type="button" onClick={scrollToChecklist} className={styles.primaryAction}>
            Diagnose my server
            <ArrowRight aria-hidden="true" />
          </button>
          <p className={styles.microcopy}>
            We ask for your email only at the end to send the review summary.
          </p>

          <dl className={styles.proof} aria-label="Diagnostic facts">
            {PROOF.map((item) => (
              <div key={item.label}>
                <dt>{item.value}</dt>
                <dd>{item.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section id="checklist" className={styles.checklist} aria-labelledby="checklist-title">
        <div className={styles.checklistLayout}>
          <div className={styles.checklistIntro}>
            <p className={styles.eyebrow}>Your diagnostic</p>
            <h2 id="checklist-title">Seven operational patterns</h2>
            <p>Choose every pattern that sounds like your server. Your score updates as you go.</p>
            <div className={styles.scoreCard} aria-live="polite">
              <div className={styles.scoreHeading}>
                <span>You have flagged {count} of 7</span>
                <strong>{tier.label}</strong>
              </div>
              <div
                className={styles.progressTrack}
                role="progressbar"
                aria-label="Mistakes flagged"
                aria-valuemin={0}
                aria-valuemax={7}
                aria-valuenow={count}
              >
                <span
                  className={count >= 4 ? styles.progressHigh : undefined}
                  style={{ width: `${(count / 7) * 100}%` }}
                />
              </div>
              <p>{tier.message}</p>
            </div>
          </div>

          <div className={styles.mistakeList}>
            {MISTAKES.map((mistake) => {
              const Icon = ICONS[mistake.icon] ?? AlertTriangle;
              const selected = flagged.has(mistake.id);

              return (
                <button
                  key={mistake.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggle(mistake.id)}
                  className={styles.mistake}
                >
                  <span className={styles.mistakeNumber}>{String(mistake.id).padStart(2, "0")}</span>
                  <span className={styles.mistakeIcon}><Icon aria-hidden="true" /></span>
                  <span className={styles.mistakeContent}>
                    <span className={styles.mistakeTitleRow}>
                      <strong>{mistake.title}</strong>
                      <span className={styles.selectionLabel}>
                        {selected ? <><Check aria-hidden="true" /> This is me</> : "Select if this is you"}
                      </span>
                    </span>
                    <em>{mistake.looksLike}</em>
                    <span className={styles.explanation}>{mistake.whyKills}</span>
                    <span className={styles.selfCheck}>{mistake.selfCheck}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className={styles.capture} aria-labelledby="report-title">
        <div ref={resultsRef} className={styles.captureInner}>
          {submitted ? (
            <div className={styles.success} role="status" aria-live="polite">
              <span className={styles.successIcon}><Check aria-hidden="true" /></span>
              <div>
                <p className={styles.eyebrow}>Report sent</p>
                <h2 id="report-title">Report incoming. Check your inbox.</h2>
                <p>We just sent your selected patterns and suggested review sequence.</p>
                <ul>
                  <li><strong>Selected:</strong> the {count} patterns you flagged.</li>
                  <li><strong>Included:</strong> one review question and suggested action for each.</li>
                  <li><strong>Boundary:</strong> the sequence is a planning heuristic to verify against your server.</li>
                </ul>
                <div className={styles.successActions}>
                  <a
                    href="/sample-audit"
                    onClick={() => trackEvent("lead_magnet_audit_booked", {
                      mistake_count: count,
                      magnet: MISTAKES_MAGNET_SLUG,
                    })}
                    className={styles.primaryAction}
                  >
                    <ArrowRight aria-hidden="true" />
                    View the sample audit
                  </a>
                  <a
                    href={DISCORD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.secondaryAction}
                  >
                    <MessageCircle aria-hidden="true" />
                    Join the free Discord
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className={styles.formCard}>
              <div className={styles.formCopy}>
                <p className={styles.eyebrow}>Your next step</p>
                <h2 id="report-title">
                  {count > 0
                    ? `You flagged ${count} pattern${count === 1 ? "" : "s"}. Want the summary?`
                    : "Want the review summary?"}
                </h2>
                <p>
                  We will send a summary with a review question and suggested next action for each
                  pattern you selected. The sequence is a planning heuristic, not a measured impact ranking.
                </p>
              </div>
              <form onSubmit={handleSubmit} className={styles.form} noValidate>
                <label htmlFor="mistakes-email">Email address</label>
                <div className={styles.inputWrap}>
                  <Mail aria-hidden="true" />
                  <input
                    id="mistakes-email"
                    type="email"
                    required
                    autoComplete="email"
                    inputMode="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "mistakes-error mistakes-privacy" : "mistakes-privacy"}
                  />
                </div>
                <TurnstileWidget onToken={setTurnstileToken} resetKey={turnstileReset} />
                <label className={styles.formNote}>
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={(event) => setMarketingConsent(event.target.checked)}
                  />{" "}
                  Also send occasional FiveMCoach guidance. Optional; unsubscribe anytime.
                </label>
                <button type="submit" disabled={submitting} className={styles.primaryAction}>
                  {submitting ? (
                    <><Loader2 className={styles.spinner} aria-hidden="true" /> Sending report</>
                  ) : (
                    "Send my review summary"
                  )}
                </button>
                {error && <p id="mistakes-error" className={styles.error} role="alert">{error}</p>}
                <p id="mistakes-privacy" className={styles.formNote}>
                  The requested summary is transactional. If sending fails, your selections and email stay here so you can retry.
                </p>
              </form>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function utmSource(): string {
  if (typeof window === "undefined") return "direct";
  if (!hasAnalyticsConsent()) return "direct";
  const source = new URLSearchParams(window.location.search).get("source");
  return source && source.length <= 40 ? source : "direct";
}
