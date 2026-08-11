"use client";
/* ===== Server Checkup, gamified diagnostic funnel =====
   6 questions -> email+Discord gate -> result (compatibility score, top
   risks, money-waste flag, recommended plan + checkout, cal.com for
   Elite/Enterprise). Lead is captured via the existing /api/leads pipeline. */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Loader2, CalendarClock } from "lucide-react";
import { CalInlineEmbed } from "@/components/CalEmbed";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { trackEvent } from "@/lib/analytics";


type Tier = "pro" | "elite" | "enterprise";

interface PlanInfo {
  tier: Tier;
  name: string;
  pitch: string;
}

const PLANS: Record<Tier, PlanInfo> = {
  pro: {
    tier: "pro",
    name: "Builder",
    pitch: "Get your roadmap and learn the right order to build, install, and fix.",
  },
  elite: {
    tier: "elite",
    name: "Elite",
    pitch: "Personalized roadmap, stack reviews, and a real operator in your corner.",
  },
  enterprise: {
    tier: "enterprise",
    name: "Enterprise",
    pitch: "Senior operators rebuild your architecture and execution alongside your team.",
  },
};

interface Choice {
  value: string;
  label: string;
  /** points toward each tier */
  w?: Partial<Record<Tier, number>>;
  /** points subtracted from the compatibility score */
  deduct?: number;
  /** risk id surfaced when chosen */
  risk?: string;
}

interface Question {
  id: string;
  question: string;
  helper: string;
  choices: Choice[];
}

const QUESTIONS: Question[] = [
  {
    id: "role",
    question: "What are you building?",
    helper: "So we tailor the plan to you.",
    choices: [
      { value: "owner", label: "A FiveM server", w: { elite: 1 } },
      { value: "developer", label: "Scripts / dev skills", w: { pro: 1 } },
      { value: "seller", label: "A Tebex store", w: { elite: 1 } },
    ],
  },
  {
    id: "stage",
    question: "Where are you right now?",
    helper: "Be honest, it changes the plan.",
    choices: [
      { value: "idea", label: "Just an idea", w: { pro: 2 }, deduct: 10 },
      { value: "building", label: "Building it now", w: { pro: 1, elite: 1 }, deduct: 15 },
      { value: "broken", label: "Live, but breaking", w: { elite: 2 }, deduct: 30, risk: "conflicts" },
      { value: "scale", label: "Live, want to scale", w: { elite: 1, enterprise: 1 }, deduct: 5 },
    ],
  },
  {
    id: "framework",
    question: "Which framework?",
    helper: "The base everything runs on.",
    choices: [
      { value: "esx", label: "ESX" },
      { value: "qbcore", label: "QBCore" },
      { value: "qbox", label: "Qbox" },
      { value: "unsure", label: "Not sure yet", w: { pro: 1 }, deduct: 15, risk: "framework" },
    ],
  },
  {
    id: "blocker",
    question: "Biggest blocker right now?",
    helper: "Your top pain.",
    choices: [
      { value: "crashes", label: "Crashes & conflicts", w: { elite: 1 }, deduct: 25, risk: "conflicts" },
      { value: "direction", label: "Don't know what to build", w: { pro: 1 }, deduct: 10, risk: "direction" },
      { value: "money", label: "Monetization / Tebex", w: { elite: 1 }, deduct: 10, risk: "money" },
      { value: "perf", label: "Performance / lag", w: { elite: 1, enterprise: 1 }, deduct: 18, risk: "perf" },
      { value: "growth", label: "Growth & players", w: { enterprise: 1 }, deduct: 8, risk: "growth" },
    ],
  },
  {
    id: "scripts",
    question: "How many paid scripts are running?",
    helper: "Rough number is fine.",
    choices: [
      { value: "none", label: "None yet", w: { pro: 1 } },
      { value: "few", label: "1 to 10" },
      { value: "many", label: "10 to 30", w: { elite: 1 }, deduct: 6 },
      { value: "lots", label: "30+", w: { enterprise: 1 }, deduct: 12, risk: "bloat" },
    ],
  },
  {
    id: "goal",
    question: "Your goal in the next 90 days?",
    helper: "Where we point the roadmap.",
    choices: [
      { value: "launch", label: "Launch my server", w: { elite: 1 } },
      { value: "fix", label: "Fix & stabilize", w: { elite: 1 } },
      { value: "earn", label: "Start earning on Tebex", w: { elite: 1 } },
      { value: "grow", label: "Grow my player base", w: { enterprise: 1 } },
      { value: "learn", label: "Learn to build myself", w: { pro: 1 } },
    ],
  },
];

const RISK_LABELS: Record<string, string> = {
  conflicts: "Script conflicts are likely crashing or stalling your server.",
  framework: "No framework decision locked in, so scripts will keep fighting.",
  direction: "No clear roadmap, so you risk building in the wrong order.",
  money: "No Tebex monetization plan, so the work is not paying you back yet.",
  perf: "Performance and optimization issues that scare players away.",
  growth: "Player growth has stalled with no differentiation plan.",
  bloat: "Script bloat: paying for scripts that overlap or sit unused.",
};

const RISK_PRIORITY = ["conflicts", "perf", "framework", "bloat", "money", "direction", "growth"];

// Distinct filler risks so a clean stack never shows the same line twice.
const FALLBACK_RISKS = [
  "No single next step prioritized, so momentum leaks every week.",
  "Stack decisions get made ad hoc instead of planned, which compounds later.",
  "No review loop, so small mistakes ship straight to your players.",
];

type Answers = Record<string, string>;

interface Result {
  score: number;
  tier: Tier;
  risks: string[];
  moneyWaste: boolean;
}

function computeResult(answers: Answers): Result {
  const points: Record<Tier, number> = { pro: 0, elite: 0, enterprise: 0 };
  const riskIds: string[] = [];
  let deduction = 0;

  for (const q of QUESTIONS) {
    const choice = q.choices.find((c) => c.value === answers[q.id]);
    if (!choice) continue;
    if (choice.w) {
      (Object.keys(choice.w) as Tier[]).forEach((t) => {
        points[t] += choice.w![t] ?? 0;
      });
    }
    if (choice.deduct) deduction += choice.deduct;
    if (choice.risk) riskIds.push(choice.risk);
  }

  const score = Math.max(22, Math.min(95, 100 - deduction));

  // tie-break order favors the flagship Elite, then Builder, then Enterprise
  const order: Tier[] = ["elite", "pro", "enterprise"];
  let tier: Tier = "elite";
  let best = -Infinity;
  for (const t of order) {
    if (points[t] > best) {
      best = points[t];
      tier = t;
    }
  }
  // strong scale signal overrides toward Enterprise
  if (points.enterprise >= 2 && points.enterprise >= points.elite) tier = "enterprise";

  const risks = [...new Set(riskIds)]
    .sort((a, b) => RISK_PRIORITY.indexOf(a) - RISK_PRIORITY.indexOf(b))
    .slice(0, 3)
    .map((id) => RISK_LABELS[id]);
  for (const filler of FALLBACK_RISKS) {
    if (risks.length >= 3) break;
    if (!risks.includes(filler)) risks.push(filler);
  }

  const heavyStack = answers.scripts === "many" || answers.scripts === "lots";
  const moneyWaste = heavyStack && (answers.blocker === "crashes" || answers.framework === "unsure");

  return { score, tier, risks, moneyWaste };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Stage = "quiz" | "result";

export function ServerCheckup({ checkoutBase }: { checkoutBase: string }) {
  const [stage, setStage] = useState<Stage>("quiz");
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});

  // Instrument the dominant funnel (was a black box) so drop-off is measurable.
  useEffect(() => {
    trackEvent("quiz_started");
  }, []);

  const result = useMemo(() => (stage === "result" ? computeResult(answers) : null), [stage, answers]);

  const q = QUESTIONS[step];
  const progress = stage === "result" ? 100 : Math.round((step / QUESTIONS.length) * 100);

  function pick(value: string) {
    const next = { ...answers, [q.id]: value };
    setAnswers(next);
    trackEvent("quiz_step", { step: step + 1, question: q.id, value });
    if (step < QUESTIONS.length - 1) {
      setStep((s) => s + 1);
    } else {
      // Ungated: show the result immediately. Email/Discord becomes a soft,
      // optional ask ON the result screen (value first, capture second). The old
      // required email + Discord wall was killing quiz completion.
      const r = computeResult(next);
      trackEvent("quiz_completed", { tier: r.tier, score: r.score });
      setStage("result");
    }
  }

  function back() {
    if (step > 0) setStep((s) => s - 1);
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
      {/* progress */}
      <div className="mb-6 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out motion-reduce:transition-none"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">{progress}%</span>
      </div>

      {stage === "quiz" && (
        <div>
          <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
            Step {step + 1} of {QUESTIONS.length}
          </span>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight">{q.question}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{q.helper}</p>

          <div className="mt-6 grid gap-2.5">
            {q.choices.map((c) => {
              const on = answers[q.id] === c.value;
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => pick(c.value)}
                  className={
                    "group flex items-center justify-between rounded-xl border px-4 py-3.5 text-left text-[15px] font-medium transition-colors " +
                    (on
                      ? "border-accent bg-accent/10 text-foreground"
                      : "border-border bg-background text-foreground hover:border-accent/60 hover:bg-accent/5")
                  }
                >
                  {c.label}
                  <ArrowRight className="size-4 -translate-x-1 text-muted-foreground opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100" />
                </button>
              );
            })}
          </div>

          {step > 0 && (
            <button
              type="button"
              onClick={back}
              className="mt-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-4" /> Back
            </button>
          )}
        </div>
      )}

      {stage === "result" && result && (
        <ResultView result={result} answers={answers} checkoutBase={checkoutBase} />
      )}
    </div>
  );
}

function ResultView({
  result,
  answers,
  checkoutBase,
}: {
  result: Result;
  answers: Answers;
  checkoutBase: string;
}) {
  const plan = PLANS[result.tier];
  const highTouch = result.tier === "elite" || result.tier === "enterprise";
  // Carry the buyer's actual role into checkout instead of hardcoding server_owner.
  const path = answers.role === "developer" ? "developer" : "server_owner";
  const [showCalendar, setShowCalendar] = useState(false);

  // Soft, optional lead capture — never blocks the result or checkout.
  const [email, setEmail] = useState("");
  const [discord, setDiscord] = useState("");
  const [capture, setCapture] = useState<"idle" | "saving" | "done">("idle");
  const emailValid = EMAIL_RE.test(email.trim());

  useEffect(() => {
    trackEvent("quiz_result_view", { tier: result.tier, score: result.score });
  }, [result.tier, result.score]);

  const circumference = 2 * Math.PI * 34;
  const dash = (result.score / 100) * circumference;

  // If the buyer opted to give an email here, carry it into checkout (which
  // prefills from ?email=) so the highest-intent hand-off never asks twice.
  //
  // T1.10: source=checkup tags the surface that produced the click. Checkout
  // reads it into begin_checkout, so Checkup-driven purchases stop being
  // indistinguishable from someone who opened /checkout cold. Without it the
  // Checkup's contribution can be argued about but not measured.
  const checkoutHref =
    `${checkoutBase}?tier=${result.tier}&billing=monthly&path=${path}&step=1&source=checkup` +
    (emailValid ? `&email=${encodeURIComponent(email.trim())}` : "");

  async function captureLead(e: React.FormEvent) {
    e.preventDefault();
    if (!emailValid || capture !== "idle") return;
    setCapture("saving");
    trackEvent("quiz_lead_submit", { tier: result.tier });
    try {
      await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          discordUsername: discord.trim() || undefined,
          source: "quiz",
          leadMagnet: "server-checkup",
          quizTier: result.tier,
          quizScore: result.score,
        }),
      });
    } catch {
      // best-effort; capture never blocks anything
    }
    setCapture("done");
  }

  return (
    <div>
      <div className="flex items-center gap-5">
        <div className="relative size-20 shrink-0">
          <svg viewBox="0 0 80 80" className="size-20 -rotate-90">
            <circle cx="40" cy="40" r="34" fill="none" stroke="var(--border)" strokeWidth="7" />
            <circle
              cx="40"
              cy="40"
              r="34"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference}`}
            />
          </svg>
          <span className="absolute inset-0 grid place-items-center font-display text-xl font-bold tabular-nums">
            {result.score}
          </span>
        </div>
        <div>
          <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
            Compatibility score
          </span>
          <h2 className="font-display text-2xl font-semibold tracking-tight">
            Here&apos;s what your stack needs.
          </h2>
        </div>
      </div>

      <h3 className="mt-7 text-sm font-semibold">Your top 3 risks</h3>
      <ul className="mt-3 grid gap-2.5">
        {result.risks.map((r, i) => (
          <li key={i} className="flex gap-3 rounded-xl border border-border bg-background p-3.5 text-sm">
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-destructive/15 font-mono text-[11px] font-bold text-destructive">
              {i + 1}
            </span>
            <span className="text-muted-foreground">{r}</span>
          </li>
        ))}
      </ul>

      {result.moneyWaste && (
        <p className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm text-foreground">
          <strong>Money-waste flag:</strong> with this many scripts and these conflicts, you are likely
          paying for resources that fight each other. We fix that first.
        </p>
      )}

      {/* recommended plan */}
      <div className="mt-7 rounded-2xl border border-accent/40 bg-accent/[0.06] p-5">
        <span className="font-mono text-xs uppercase tracking-wide text-accent">Your next best step</span>
        <div className="mt-1 flex items-center gap-2">
          <Check className="size-5 text-accent" />
          <span className="font-display text-lg font-semibold">Start with {plan.name}</span>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">{plan.pitch}</p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link
            href={checkoutHref}
            onClick={() => trackEvent("quiz_checkout_click", { tier: result.tier })}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-transform hover:-translate-y-0.5"
          >
            Start with {plan.name} <CtaIndicator />
          </Link>

          {highTouch && (
            <button
              type="button"
              onClick={() => setShowCalendar((v) => !v)}
              aria-expanded={showCalendar}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-border bg-background px-5 py-3 text-sm font-semibold text-foreground transition-transform hover:-translate-y-0.5"
            >
              <CalendarClock className="size-4" />
              {showCalendar ? "Hide the calendar" : "Got questions? Book a quick call"}
            </button>
          )}
        </div>
        {highTouch && !showCalendar && (
          <p className="mt-3 text-xs text-muted-foreground">
            Not sure it fits? Book a 15-minute call and we&apos;ll point you the right way.
          </p>
        )}
        {highTouch && showCalendar && (
          <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card p-2">
            <CalInlineEmbed />
          </div>
        )}
      </div>

      {/* Soft, optional: email the full report + roadmap. Never blocks the
          result or checkout; recovers some lead value the old wall used to force. */}
      <div className="mt-5 rounded-xl border border-border bg-background p-4">
        {capture === "done" ? (
          <p className="flex items-center gap-2 text-sm text-foreground">
            <Check className="size-4 text-accent" /> Sent. Check your inbox for the full report and your roadmap.
          </p>
        ) : (
          <form onSubmit={captureLead} noValidate className="grid gap-3">
            <div>
              <p className="text-sm font-medium text-foreground">Want the full report and your build roadmap emailed?</p>
              <p className="text-xs text-muted-foreground">Optional. Your result is already above.</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                inputMode="email"
                autoComplete="email"
                aria-label="Email (optional)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
              <input
                type="text"
                autoComplete="off"
                aria-label="Discord username (optional)"
                value={discord}
                onChange={(e) => setDiscord(e.target.value)}
                placeholder="Discord (optional)"
                className="rounded-xl border border-border bg-card px-4 py-2.5 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-accent sm:w-44"
              />
              <button
                type="submit"
                disabled={!emailValid || capture === "saving"}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-foreground px-5 py-2.5 text-sm font-semibold text-background transition-transform hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0"
              >
                {capture === "saving" ? <Loader2 className="size-4 animate-spin" /> : null}
                Email it
              </button>
            </div>
            <p className="text-xs text-muted-foreground">No spam. Unsubscribe anytime.</p>
          </form>
        )}
      </div>
    </div>
  );
}

export default ServerCheckup;

