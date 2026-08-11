"use client";

import { Suspense, useState, useCallback, useEffect, useRef, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Loader2,
  X,
  Sparkles,
  AlertTriangle,
  CalendarDays,
  Lock,
  Mail,
} from "lucide-react";
import { PATH_LABELS, type UserPath } from "@/lib/user-path";
import { ToolBadge } from "@/components/ToolBadge";
import { localizedPath } from "@/lib/member-navigation";
import { HOUR_PACKAGES } from "@/lib/enterprise-hours";
import { CalBookButton } from "@/components/CalEmbed";
import { trackEvent } from "@/lib/analytics";
import { PRICING, formatMinorUnits } from "@/lib/pricing-matrix";
import { resolveEnterprisePackage } from "@/lib/resolve-price";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// localStorage contract shared with CheckoutClient: a captured email written
// here pre-fills the checkout so the buyer never retypes it.
const CHECKOUT_LEAD_KEY = "qa_checkout_lead";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type Path = UserPath;
type Tier = "free" | "pro" | "elite" | "enterprise";
type Framework = "esx" | "qbcore" | "qbox" | "undecided";
type Experience = "beginner" | "intermediate" | "advanced";

interface Answer {
  label: string;
  sublabel?: string;
  value: string;
}

export interface Question {
  id: string;
  text: string;
  subtitle?: string;
  answers: Answer[];
  /** If set, only show this question when condition is met */
  showWhen?: (responses: Record<string, string>) => boolean;
}

export interface IntakeResult {
  path: Path;
  tier: Tier;
  framework: Framework;
  experience: Experience;
  /** Recommended Enterprise dev-hours starting point (only when tier === "enterprise"). */
  hours?: number;
}

/* ------------------------------------------------------------------ */
/*  Questions                                                          */
/* ------------------------------------------------------------------ */

export const QUESTIONS: Question[] = [
  {
    id: "goal",
    text: "What's your main goal with FiveM?",
    subtitle: "This determines your build path.",
    answers: [
      {
        label: "Build, fix, or launch a FiveM server",
        sublabel: "Framework, scripts, Discord, community, launch roadmap",
        value: "server_owner",
      },
      {
        label: "Learn Lua and build FiveM scripts",
        sublabel: "Client/server logic, SQL, NUI, debugging, resources",
        value: "developer",
      },
      {
        label: "Package and sell scripts on Tebex",
        sublabel: "Store structure, pricing, product pages, demos, support",
        value: "tebex_seller",
      },
    ],
  },
  {
    id: "experience",
    text: "How much FiveM experience do you have?",
    answers: [
      {
        label: "Complete beginner",
        sublabel: "Never set up a server or written a script",
        value: "beginner",
      },
      {
        label: "Some experience",
        sublabel: "Installed scripts, maybe configured a server",
        value: "intermediate",
      },
      {
        label: "Experienced",
        sublabel: "Run a server or sold scripts, looking to scale",
        value: "advanced",
      },
    ],
  },
  {
    id: "framework",
    text: "Which framework are you using (or want to use)?",
    subtitle: "Don't worry if you're not sure yet.",
    answers: [
      {
        label: "ESX",
        sublabel: "Most common, huge ecosystem",
        value: "esx",
      },
      {
        label: "QBCore",
        sublabel: "Modern, popular with newer servers",
        value: "qbcore",
      },
      {
        label: "QBox",
        sublabel: "Cutting-edge, built on top of QBCore",
        value: "qbox",
      },
      {
        label: "Not sure yet",
        sublabel: "Help me decide",
        value: "undecided",
      },
    ],
  },
  {
    id: "blocker",
    text: "What's holding you back right now?",
    answers: [
      {
        label: "Don't know where to start",
        value: "no_direction",
      },
      {
        label: "Started but not seeing results",
        value: "stuck",
      },
      {
        label: "Technical issues I can't solve",
        value: "technical",
      },
      {
        label: "Need a strategy, not just tutorials",
        value: "strategy",
      },
    ],
  },
  {
    id: "budget",
    text: "What's your monthly budget for FiveM?",
    subtitle: "Scripts, hosting, tools, everything.",
    answers: [
      { label: "Under $50/mo", value: "low" },
      { label: "$50-$150/mo", value: "medium" },
      { label: "$150-$500/mo", value: "high" },
      { label: "$500+/mo", value: "enterprise" },
      { label: "Not sure yet", value: "unsure" },
    ],
  },
  {
    id: "server_status",
    text: "What's the current state of your server?",
    showWhen: (r) => r.goal === "server_owner",
    answers: [
      { label: "Haven't started", value: "not_started" },
      { label: "Set up but not public", value: "private" },
      { label: "Public but low players", value: "low_players" },
      { label: "Active server, want to scale", value: "scaling" },
    ],
  },
  {
    id: "coding_level",
    text: "How comfortable are you with Lua?",
    showWhen: (r) => r.goal === "developer",
    answers: [
      { label: "Never written Lua", value: "none" },
      { label: "Edited existing scripts", value: "basic" },
      { label: "Written simple resources", value: "intermediate" },
      { label: "Built complex systems", value: "advanced" },
    ],
  },
  {
    id: "support_style",
    text: "How do you learn best?",
    answers: [
      {
        label: "Self-paced courses and docs",
        sublabel: "I'll follow the roadmap on my own",
        value: "self_paced",
      },
      {
        label: "Guided mentorship with accountability",
        sublabel: "I want someone checking in on my progress",
        value: "mentorship",
      },
      {
        label: "Hands-on help or done-for-me execution",
        sublabel: "I need implementation, custom work, or a private project channel",
        value: "hands_on",
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Derivation Logic                                                   */
/* ------------------------------------------------------------------ */

export function deriveResult(responses: Record<string, string>): IntakeResult {
  // Path, directly from question 1, normalize legacy "entrepreneur" -> "developer"
  const rawGoal = responses.goal;
  const path: Path =
    rawGoal === "server_owner" || rawGoal === "developer"
      ? rawGoal
      : rawGoal === "tebex_seller"
        ? "developer"
      : "server_owner";

  // Framework
  const framework = (responses.framework as Framework) ?? "undecided";

  // Experience
  const experience = (responses.experience as Experience) ?? "beginner";

  // Tier derivation, weighted signals
  let eliteSignals = 0;

  if (responses.experience === "intermediate" || responses.experience === "advanced") eliteSignals++;
  if (responses.blocker === "strategy" || responses.blocker === "stuck") eliteSignals++;
  if (responses.support_style === "mentorship" || responses.support_style === "hands_on") eliteSignals++;
  if (responses.budget === "medium" || responses.budget === "high" || responses.budget === "enterprise") eliteSignals++;

  // Path-specific escalation
  if (responses.server_status === "low_players" || responses.server_status === "scaling") eliteSignals++;
  if (responses.coding_level === "intermediate" || responses.coding_level === "advanced") eliteSignals++;

  // Builder is the beginner default: a green owner who just clicks
  // "mentorship + medium budget + stuck" (3 signals) should not be pushed past
  // the tripwire. Elite needs either real experience or a stronger signal (4+).
  const eliteQualified =
    eliteSignals >= 3 && (responses.experience !== "beginner" || eliteSignals >= 4);
  // Free branch. Three signals together, never one of them alone: no budget, no
  // direction, and a stated preference for going at their own pace. 15 of 55
  // historical intakes (27%). Chosen over budget=low alone (21) because budget
  // alone also catches people who are cheap and capable, who Builder does serve.
  //
  // This person is why the median Builder lifetime is 45 days: they convert,
  // find nobody is going to walk them through it, and churn. Sending them to the
  // free material costs a subscription we were going to lose and keeps someone
  // who might come back when they have direction.
  //
  // Cannot collide with the tiers below. enterprise needs budget=enterprise, and
  // elite needs 4 signals once experience is beginner while this combination
  // reaches at most 3. It carves strictly out of what would have been "pro".
  const freeQualified =
    responses.budget === "low" &&
    responses.experience === "beginner" &&
    responses.support_style === "self_paced";

  const tier: Tier = freeQualified
    ? "free"
    : responses.support_style === "hands_on" && responses.budget === "enterprise"
      ? "enterprise"
      : eliteQualified
        ? "elite"
        : "pro";

  const hours = tier === "enterprise" ? recommendEnterpriseHours(responses) : undefined;

  return { path, tier, framework, experience, hours };
}

// Map the intake to an Enterprise outcome package (internal key): 8 = Server
// Base (get live), 24 = Branded Launch (get players), 50 = Custom Build (stand
// out). Branded Launch is the default; custom/advanced needs go to Custom Build,
// brand-new owners start at Server Base.
function recommendEnterpriseHours(responses: Record<string, string>): number {
  if (
    responses.framework === "custom" ||
    responses.coding_level === "advanced" ||
    responses.budget === "enterprise"
  ) {
    return 50;
  }
  if (
    responses.experience === "beginner" ||
    responses.server_status === "not_started" ||
    responses.server_status === "private"
  ) {
    return 8;
  }
  return 24;
}

// Readiness score (0-100) derived from the same answers that drive the tier.
// Stored on the lead (in meta) and emitted to analytics — gives sales a "how
// hot is this lead" signal without showing a number to the user.
const SCORE_WEIGHTS: Record<string, Record<string, number>> = {
  experience: { beginner: 0, intermediate: 12, advanced: 20 },
  blocker: { no_direction: 0, stuck: 6, technical: 8, strategy: 10 },
  budget: { low: 0, medium: 8, high: 12, enterprise: 16, unsure: 2 },
  support_style: { self_paced: 4, mentorship: 8, hands_on: 10 },
  server_status: { not_started: 0, private: 4, low_players: 6, scaling: 10 },
  coding_level: { none: 0, basic: 4, intermediate: 8, advanced: 12 },
};

function deriveScore(responses: Record<string, string>): number {
  let score = 40;
  for (const [field, table] of Object.entries(SCORE_WEIGHTS)) {
    const answer = responses[field];
    if (answer && answer in table) score += table[answer];
  }
  return Math.max(0, Math.min(100, Math.round(score)));
}

// Group roadmap steps by phase. Shared by the gate teaser and the full result
// so the grouping lives in exactly one place.
function groupByPhase<T extends { phase: number; phaseTitle: string }>(
  steps: T[],
): Record<number, { title: string; steps: T[] }> {
  return steps.reduce(
    (acc, step) => {
      if (!acc[step.phase]) acc[step.phase] = { title: step.phaseTitle, steps: [] };
      acc[step.phase].steps.push(step);
      return acc;
    },
    {} as Record<number, { title: string; steps: T[] }>,
  );
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

/* The quiz result quotes the YEARLY plan (the result CTA links billing=yearly),
   so these strings MUST equal the checkout header or we break the shown==charged
   invariant (pricing-matrix.ts calls a mismatch fraud). Derive from the single
   source of truth in USD so they can never drift again: `price` = yearly total
   / 12 (the "/mo billed yearly" figure), `yearlyPrice` = the yearly total. */
const yearlyMonthly = (tier: "pro" | "elite") =>
  `${formatMinorUnits(Math.round(PRICING[tier].yearly.USD / 12), "USD")}/mo`;
const yearlyTotal = (tier: "pro" | "elite") =>
  `${formatMinorUnits(PRICING[tier].yearly.USD, "USD")}/yr`;

const TIER_INFO: Record<Tier, { label: string; price: string; yearlyPrice: string; tagline: string }> = {
  // COPY PLACEHOLDER — the copywriting session fills this. Deliberately not
  // written here: inventing a pitch for the branch whose entire point is not
  // pitching would be the same mistake in a smaller box. What it must not do is
  // sell anything; what it must do is hand over the free material and
  // /start-here. Everything below is a marker, not a proposal.
  free: {
    label: "Start free",
    price: "Free",
    yearlyPrice: "",
    tagline: "PLACEHOLDER: free-branch result copy, written in the copy session.",
  },
  pro: {
    label: "Builder",
    price: yearlyMonthly("pro"),
    yearlyPrice: yearlyTotal("pro"),
    tagline: "Structured courses and community support to build your foundation.",
  },
  elite: {
    label: "Elite",
    price: yearlyMonthly("elite"),
    yearlyPrice: yearlyTotal("elite"),
    tagline: "Guided diagnostic, roadmap reviews, audits, private support, and priority feedback.",
  },
  enterprise: {
    label: "Enterprise",
    price: "Apply",
    yearlyPrice: "scoped proposal",
    tagline: "Done-for-you implementation, custom work, project management, and formal scope.",
  },
};

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function ProgressBar({ current, total }: { current: number; total: number }) {
  const pct = Math.round((current / total) * 100);

  return (
    <div className="flex items-center gap-3">
      <div className="h-1 flex-1 rounded-full bg-[var(--surface-3)] overflow-hidden">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-200 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
        {current}/{total}
      </span>
    </div>
  );
}

function QuestionStep({
  question,
  questionNumber,
  totalQuestions,
  selected,
  onSelect,
  onBack,
  canGoBack,
}: {
  question: Question;
  questionNumber: number;
  totalQuestions: number;
  selected: string | null;
  onSelect: (value: string) => void;
  onBack: () => void;
  canGoBack: boolean;
}) {
  return (
    <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium text-muted-foreground">
            Question {questionNumber} of {totalQuestions}
          </p>
          {canGoBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="h-3 w-3" />
              Back
            </button>
          )}
        </div>
        <ProgressBar current={questionNumber} total={totalQuestions} />
      </div>

      <div>
        <h2 className="text-base font-semibold text-foreground leading-snug">
          {question.text}
        </h2>
        {question.subtitle && (
          <p className="mt-1 text-[12px] text-muted-foreground">
            {question.subtitle}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        {question.answers.map((answer) => {
          const isSelected = selected === answer.value;
          return (
            <button
              key={answer.value}
              type="button"
              onClick={() => onSelect(answer.value)}
              className={`group w-full rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                isSelected
                  ? "border-accent bg-[var(--accent-tint)]"
                  : "border-border bg-card hover:border-[var(--border-strong)]"
              }`}
            >
              <span className="flex items-center justify-between">
                <span>
                  <span className="block text-[13px] font-medium text-foreground">
                    {answer.label}
                  </span>
                  {answer.sublabel && (
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {answer.sublabel}
                    </span>
                  )}
                </span>
                <ChevronRight
                  className={`h-4 w-4 shrink-0 transition-[color,opacity] duration-150 ${
                    isSelected
                      ? "opacity-100 text-accent"
                      : "opacity-0 group-hover:opacity-40 text-muted-foreground"
                  }`}
                />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function GeneratingStep() {
  return (
    <div className="flex flex-col items-center justify-center gap-5 py-12 animate-in fade-in duration-500">
      <div className="relative">
        <div className="h-12 w-12 rounded-full border-2 border-border" />
        <Sparkles className="absolute inset-0 m-auto h-5 w-5 text-accent animate-pulse" />
      </div>
      <div className="text-center">
        <p className="text-[14px] font-semibold text-foreground">
          Building your roadmap
        </p>
        <p className="mt-1 text-[12px] text-muted-foreground">
          Analyzing your answers and matching you with the right courses and resources...
        </p>
      </div>
    </div>
  );
}

function ResultStep({
  result,
  roadmap,
  intakeId,
  onBack,
}: {
  result: IntakeResult;
  intakeId: string | null;
  roadmap: {
    title: string;
    summary: string;
    steps: Array<{
      phase: number;
      phaseTitle: string;
      title: string;
      description: string;
      estimatedDays: number;
      linkedCourseSlug: string | null;
      linkedProductSlug: string | null;
      toolIds?: string[];
      lessonUrl?: string | null;
      lessonLabel?: string | null;
    }>;
    warnings: string[];
  } | null;
  onBack: () => void;
}) {
  const router = useRouter();
  const locale = useLocale();
  const tierInfo = TIER_INFO[result.tier];
  const pathLabel = PATH_LABELS[result.path];
  const enterpriseHours = result.hours ?? 24;
  const enterprisePack = HOUR_PACKAGES.find((p) => p.hours === enterpriseHours) ?? HOUR_PACKAGES[1];
  // Price through the ONE price-derivation seam (resolveEnterprisePackage, ADR
  // 0002 01c) instead of hardcoding USD, so the quiz shares the enterprise
  // package derivation with the card, /for, and the schema. USD is the quiz's
  // display currency; formatMinorUnits renders it (was a hand-rolled "$" + string).
  const enterpriseResolved = resolveEnterprisePackage(enterprisePack.slug, "USD");
  const enterprisePrice =
    enterpriseResolved?.formatted ?? formatMinorUnits(enterprisePack.usdMinor, "USD");
  // Configured-cart handoff (AOV funnel). CheckoutClient reads exactly these
  // params: `tier` -> activeTier (pre-selects the plan), `path` -> activePath
  // (drives ADDONS_BY_PATH so the path-matched order bump pre-shows), and
  // `billing` -> activeBilling. result.path is UserPath ("server_owner" |
  // "developer"), which is already a valid CheckoutPath, so no mapping needed.
  // Param names are load-bearing: do not rename without updating CheckoutClient.
  // The free branch never reaches checkout. `/checkout?tier=free` would be a
  // purchase flow for a tier with no SubscriptionTier row, and the whole reason
  // this branch exists is that selling this person anything is how a 45-day
  // median lifetime gets made. It goes to the free material instead.
  const checkoutHref =
    result.tier === "free"
      ? localizedPath(locale, "/start-here")
      : result.tier === "enterprise"
        ? localizedPath(locale, `/checkout?tier=enterprise&hours=${enterpriseHours}&path=${result.path}${intakeId ? `&intakeId=${intakeId}` : ""}`)
        : localizedPath(locale, `/checkout?tier=${result.tier}&billing=yearly&path=${result.path}${intakeId ? `&intakeId=${intakeId}` : ""}`);

  // Group steps by phase (shared helper, see groupByPhase)
  const phases = roadmap ? groupByPhase(roadmap.steps) : null;

  return (
    <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-medium text-muted-foreground">
          Your personalized plan
        </p>
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="h-3 w-3" />
          Retake
        </button>
      </div>

      {/* Recommendation card */}
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-lg bg-accent/10 p-2">
            <Sparkles className="h-4 w-4 text-accent" />
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-foreground">
              {roadmap?.title ?? `Your ${pathLabel} Plan`}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
              {roadmap?.summary ??
                `Based on your answers, we recommend ${tierInfo.label} on the ${pathLabel} path.`}
            </p>
          </div>
        </div>
      </div>

      {/* Roadmap phases */}
      {phases && (
        <div className="flex flex-col gap-3">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Your roadmap
          </p>
          {Object.entries(phases).map(([phaseNum, phase]) => (
            <div
              key={phaseNum}
              className="rounded-xl border border-border bg-card overflow-hidden"
            >
              <div className="border-b border-border bg-muted/30 px-4 py-2.5">
                <p className="text-[12px] font-semibold text-foreground">
                  Phase {phaseNum}: {phase.title}
                </p>
              </div>
              <div className="divide-y divide-border/50">
                {phase.steps.map((step, i) => (
                  <div key={i} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[12px] font-medium text-foreground">
                          {step.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {step.description}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        ~{step.estimatedDays}d
                      </span>
                    </div>
                    {((step.toolIds && step.toolIds.length > 0) || step.lessonUrl) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {step.lessonUrl &&
                          (step.lessonUrl.startsWith("/") ? (
                            <Link
                              href={localizedPath(locale, step.lessonUrl)}
                              className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-0.5 text-[11px] font-medium text-accent transition-colors duration-150 hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              <BookOpen className="h-3 w-3" aria-hidden="true" />
                              {step.lessonLabel ?? "Open guide"}
                            </Link>
                          ) : (
                            <a
                              href={step.lessonUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-0.5 text-[11px] font-medium text-accent transition-colors duration-150 hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                            >
                              <BookOpen className="h-3 w-3" aria-hidden="true" />
                              {step.lessonLabel ?? "Open lesson"}
                            </a>
                          ))}
                        {step.toolIds?.map((toolId) => (
                          <ToolBadge key={toolId} toolId={toolId} />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Warnings */}
      {roadmap?.warnings && roadmap.warnings.length > 0 && (
        <div className="rounded-xl border border-warning/30 bg-warning/5 p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="h-3.5 w-3.5 text-warning" />
            <p className="text-[11px] font-semibold text-foreground">
              Heads up
            </p>
          </div>
          <ul className="flex flex-col gap-1">
            {roadmap.warnings.map((w, i) => (
              <li key={i} className="text-[11px] text-muted-foreground leading-relaxed">
                {w}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Tier recommendation */}
      <div className="rounded-xl border border-border bg-card p-5">
        <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-3">
          Recommended plan
        </p>
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-lg font-semibold text-foreground font-display">
              {tierInfo.label}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                for {pathLabel}s
              </span>
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground leading-relaxed">
              {tierInfo.tagline}
            </p>
          </div>
        </div>
        {result.tier === "enterprise" ? (
          <p className="mt-3 text-[13px] font-semibold text-foreground">
            {enterprisePrice}{" "}
            <span className="font-normal text-muted-foreground">
              one-time · {enterprisePack.name}
            </span>
          </p>
        ) : (
          <p className="mt-3 text-[13px] font-semibold text-foreground">
            {tierInfo.price}{" "}
            <span className="font-normal text-muted-foreground">
              billed yearly ({tierInfo.yearlyPrice})
            </span>
          </p>
        )}
      </div>

      {/* CTA */}
      <a
        href={checkoutHref}
        onClick={() =>
          trackEvent("intake_checkout_clicked", {
            tier: result.tier,
            path: result.path,
            // "none" on the free branch: it is not a billing choice, and
            // recording it as "yearly" would put a paid cadence on a click that
            // never reaches a price and quietly inflate yearly intent.
            billing:
              result.tier === "free"
                ? "none"
                : result.tier === "enterprise"
                  ? "one_time"
                  : "yearly",
          })
        }
        className="flex items-center justify-center rounded-lg bg-accent px-6 py-3 text-[13px] font-semibold text-accent-foreground transition-colors hover:bg-accent-hover active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {result.tier === "free"
          ? /* COPY PLACEHOLDER — copy session. Must not read as a purchase. */
            "PLACEHOLDER: free-branch CTA"
          : result.tier === "enterprise"
            ? `Start: ${enterprisePack.name} (${enterprisePrice})`
            : `Start my ${tierInfo.label} journey, ${tierInfo.price}`}
      </a>

      {/* Enterprise: booking a call is an option, not a gate */}
      {result.tier === "enterprise" && (
        <CalBookButton className="flex items-center justify-center gap-2 rounded-lg border border-border px-6 py-3 text-[13px] font-semibold text-foreground transition-colors hover:border-accent/40">
          <CalendarDays className="h-4 w-4 text-accent" />
          Or book a call to scope it first
        </CalBookButton>
      )}

      {/* Trust signals */}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span>Ship It Guarantee</span>
        <span className="text-border">&middot;</span>
        <span>Cancel anytime</span>
        <span className="text-border">&middot;</span>
        <span>60,000+ scripts sold</span>
      </div>

      {/* Alternative, view dashboard if logged in */}
      <button
        type="button"
        onClick={() => router.push(localizedPath(locale, "/dashboard"))}
        className="text-center text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        or view your dashboard →
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Gate Step — free teaser, then email to unlock the full roadmap     */
/* ------------------------------------------------------------------ */

function GateStep({
  result,
  roadmap,
  onSubmit,
}: {
  result: IntakeResult;
  roadmap: {
    title: string;
    summary: string;
    steps: Array<{
      phase: number;
      phaseTitle: string;
      title: string;
      description: string;
      estimatedDays: number;
    }>;
    warnings: string[];
  } | null;
  onSubmit: (email: string, discord: string) => Promise<void>;
}) {
  const pathLabel = PATH_LABELS[result.path];
  const [email, setEmail] = useState("");
  const [discord, setDiscord] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const phases = roadmap ? groupByPhase(roadmap.steps) : null;
  const phaseEntries = phases ? Object.entries(phases) : [];
  const firstPhase = phaseEntries[0];
  const lockedPhases = phaseEntries.slice(1);
  const totalSteps = roadmap?.steps.length ?? 0;

  const handle = async (e: FormEvent) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setErr("Enter a valid email so we can send your roadmap.");
      return;
    }
    if (discord.trim() && discord.trim().length < 2) {
      setErr("Enter a valid Discord username, or leave it blank.");
      return;
    }
    setErr(null);
    setSubmitting(true);
    // Non-blocking capture: onSubmit always resolves and reveals the result,
    // even if the network call failed. We never trap a user who gave us an email.
    await onSubmit(email.trim(), discord.trim());
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-medium text-muted-foreground">Your plan is ready</p>
      </div>

      {/* Verdict (free) */}
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 rounded-lg bg-accent/10 p-2">
            <Sparkles className="h-4 w-4 text-accent" />
          </div>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-foreground">
              {roadmap?.title ?? `Your ${pathLabel} plan`}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
              {roadmap?.summary ??
                `Based on your answers, here is the path we would put you on as a ${pathLabel}.`}
            </p>
          </div>
        </div>
      </div>

      {/* Phase 1 (free preview) */}
      {firstPhase && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Phase 1, free preview
          </p>
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="border-b border-border bg-muted/30 px-4 py-2.5">
              <p className="text-[12px] font-semibold text-foreground">
                Phase {firstPhase[0]}: {firstPhase[1].title}
              </p>
            </div>
            <div className="divide-y divide-border/50">
              {firstPhase[1].steps.map((step, i) => (
                <div key={i} className="px-4 py-3">
                  <p className="text-[12px] font-medium text-foreground">{step.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Locked rest + email gate */}
      <div className="rounded-xl border border-accent/30 bg-[var(--accent-tint)] p-5">
        {lockedPhases.length > 0 && (
          <div
            aria-hidden
            className="pointer-events-none mb-4 flex select-none flex-col gap-1.5 opacity-60 blur-[6px]"
          >
            {lockedPhases.map(([n, p]) => (
              <div
                key={n}
                className="rounded-lg border border-border bg-card px-3 py-2 text-[12px] font-medium text-foreground"
              >
                Phase {n}: {p.title}
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-accent" aria-hidden />
          <p className="text-[13px] font-semibold text-foreground">
            Unlock your full {totalSteps}-step roadmap
          </p>
        </div>
        <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
          {lockedPhases.length > 0
            ? `${lockedPhases.length} more phase${lockedPhases.length > 1 ? "s" : ""}, every linked guide, and the plan we recommend. `
            : "The full plan, every linked guide, and what we recommend. "}
          We email you a copy so you never lose it.
        </p>

        <form onSubmit={handle} className="mt-4 flex flex-col gap-2.5">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@email.com"
            autoComplete="email"
            aria-label="Email address"
            className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
          <input
            type="text"
            value={discord}
            onChange={(e) => setDiscord(e.target.value)}
            placeholder="Discord username (optional)"
            autoComplete="off"
            aria-label="Discord username, optional"
            className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-[13px] text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          />
          {err && (
            <p role="alert" className="text-[11px] text-destructive">
              {err}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="mt-1 flex items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3 text-[13px] font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Mail className="h-4 w-4" aria-hidden />
            )}
            {submitting ? "Unlocking" : "Unlock my full roadmap"}
          </button>
          <p className="text-center text-[11px] text-muted-foreground">
            No spam. Unsubscribe anytime.
          </p>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Flow                                                          */
/* ------------------------------------------------------------------ */

function IntakeFlow() {
  const locale = useLocale();
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [visibleQuestions, setVisibleQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<"questions" | "generating" | "gate" | "result">("questions");
  const [result, setResult] = useState<IntakeResult | null>(null);
  const [score, setScore] = useState(0);
  const [roadmap, setRoadmap] = useState<{
    title: string;
    summary: string;
    steps: Array<{
      phase: number;
      phaseTitle: string;
      title: string;
      description: string;
      estimatedDays: number;
      linkedCourseSlug: string | null;
      linkedProductSlug: string | null;
    }>;
    warnings: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intakeId, setIntakeId] = useState<string | null>(null);

  const submittedRef = useRef(false);

  // Fire once when the flow opens.
  useEffect(() => {
    trackEvent("intake_started", {});
  }, []);

  // Recompute visible questions whenever responses change
  useEffect(() => {
    const visible = QUESTIONS.filter(
      (q) => !q.showWhen || q.showWhen(responses),
    );
    setVisibleQuestions(visible);
  }, [responses]);

  const handleSelect = useCallback(
    (value: string) => {
      const question = visibleQuestions[currentIndex];
      if (!question) return;

      const next = { ...responses, [question.id]: value };
      setResponses(next);

      // Recompute visible with new responses to get accurate count
      const nextVisible = QUESTIONS.filter(
        (q) => !q.showWhen || q.showWhen(next),
      );

      // T1.10: per-question funnel step. intake_started and intake_completed
      // already existed, which made the quiz a black box between them: a drop
      // could only be seen as "they started and never finished", never at which
      // question. `total` is recomputed from nextVisible because branching
      // questions change the denominator mid-quiz, and a fixed total would make
      // completion look worse than it is on the shorter branches.
      trackEvent("intake_step", {
        questionId: question.id,
        // 1-based: "step 3 of 9" reads the same in PostHog as it does on screen.
        step: currentIndex + 1,
        total: nextVisible.length,
        // Option values are fixed enum keys chosen from a list, never free text,
        // so this carries no PII.
        answer: value,
      });

      // Find next question index
      const nextIdx = currentIndex + 1;
      if (nextIdx >= nextVisible.length) {
        // All questions answered, submit
        handleSubmit(next);
      } else {
        setCurrentIndex(nextIdx);
      }
    },
    [responses, currentIndex, visibleQuestions],
  );

  const handleBack = useCallback(() => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  }, [currentIndex]);

  const handleRetake = useCallback(() => {
    setResponses({});
    setCurrentIndex(0);
    setPhase("questions");
    setResult(null);
    setRoadmap(null);
    setError(null);
    setScore(0);
    submittedRef.current = false;
  }, []);

  // Capture the email, then reveal the full roadmap. Non-blocking: a failed
  // network call still reveals the result — we never trap a user who gave us
  // their email. tier/score travel in meta (the leads route doesn't persist
  // quizTier). source "intake" tells /api/leads to email the personalized
  // roadmap (built server-side from intakeId) and run the standard nurture drip.
  const handleUnlock = useCallback(
    async (email: string, discord: string) => {
      try {
        await fetch("/api/leads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            discordUsername: discord || undefined,
            source: "intake",
            leadMagnet: "full-intake",
            meta: {
              intakeId,
              tier: result?.tier,
              score,
              path: result?.path,
              framework: result?.framework,
              experience: result?.experience,
            },
          }),
        });
      } catch {
        // Non-blocking by design — see note above.
      }
      // Pre-fill checkout with the captured email so it flows straight through
      // (the ResultStep CTA deep-links to /checkout). Non-blocking.
      try {
        const raw = localStorage.getItem(CHECKOUT_LEAD_KEY);
        const prev = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
        localStorage.setItem(CHECKOUT_LEAD_KEY, JSON.stringify({ ...prev, email, captured: true }));
      } catch {
        // Storage blocked — non-blocking.
      }
      trackEvent("intake_email_captured", { tier: result?.tier, hasDiscord: !!discord });
      setPhase("result");
    },
    [intakeId, result, score],
  );

  // Fire when the full result becomes visible.
  useEffect(() => {
    if (phase === "result" && result) {
      trackEvent("intake_result_viewed", { tier: result.tier, path: result.path });
    }
  }, [phase, result]);

  const handleSubmit = useCallback(
    async (finalResponses: Record<string, string>) => {
      if (submittedRef.current) return;
      submittedRef.current = true;

      const derived = deriveResult(finalResponses);
      const derivedScore = deriveScore(finalResponses);
      setResult(derived);
      setScore(derivedScore);
      setPhase("generating");
      trackEvent("intake_completed", {
        path: derived.path,
        tier: derived.tier,
        framework: derived.framework,
        experience: derived.experience,
        score: derivedScore,
      });

      try {
        // Convert responses to array format for API
        const responsesArray = Object.entries(finalResponses).map(
          ([questionId, answer]) => ({ questionId, answer }),
        );

        // Save intake
        const intakeRes = await fetch("/api/intake", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            responses: responsesArray,
            derivedPath: derived.path,
            derivedTier: derived.tier,
            derivedFramework: derived.framework,
            derivedExperience: derived.experience,
          }),
        });

        if (!intakeRes.ok) {
          throw new Error("Failed to save intake");
        }

        const { id: createdIntakeId } = await intakeRes.json();
        setIntakeId(createdIntakeId);

        // Generate roadmap
        const roadmapRes = await fetch("/api/intake/roadmap", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ intakeId: createdIntakeId }),
        });

        let gotRoadmap = false;
        if (roadmapRes.ok) {
          const roadmapData = await roadmapRes.json();
          if (roadmapData) {
            try {
              const steps = roadmapData.steps ?? JSON.parse(roadmapData.stepsJson ?? "[]");
              const warnings = roadmapData.warnings ?? JSON.parse(roadmapData.warningsJson ?? "[]");
              setRoadmap({
                title: roadmapData.title,
                summary: roadmapData.summary,
                steps,
                warnings,
              });
              gotRoadmap = true;
            } catch {
              // Roadmap data malformed, show result without roadmap
            }
          }
        }

        if (gotRoadmap) {
          trackEvent("intake_roadmap_generated", { tier: derived.tier, path: derived.path });
        }
        // Gate the full roadmap behind email capture. With no roadmap to gate,
        // skip straight to the result so we never trap the user behind a wall
        // with nothing on the other side.
        setPhase(gotRoadmap ? "gate" : "result");
      } catch {
        // Intake submission error, don't log sensitive data to browser console
        setError("Something went wrong. Your answers were saved, try refreshing.");
        setPhase("result");
      }
    },
    [],
  );

  const currentQuestion = visibleQuestions[currentIndex];
  const totalVisible = visibleQuestions.length;

  return (
    <div className="relative mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-5 py-12">
      {/* The stepper UI is intentionally chromeless (question cards only), so the
          page's single H1 is visually hidden — crawlers and screen readers still
          get a real document heading. */}
      <h1 className="sr-only">FiveM Plan Finder Quiz</h1>
      {/* Close button */}
      <Link
        href={localizedPath(locale, "/")}
        aria-label="Close and return home"
        className="absolute right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <X className="h-4 w-4" strokeWidth={2} />
      </Link>

      {phase === "questions" && currentQuestion && (
        <QuestionStep
          question={currentQuestion}
          questionNumber={currentIndex + 1}
          totalQuestions={totalVisible}
          selected={responses[currentQuestion.id] ?? null}
          onSelect={handleSelect}
          onBack={handleBack}
          canGoBack={currentIndex > 0}
        />
      )}

      {phase === "generating" && <GeneratingStep />}

      {phase === "gate" && result && (
        <GateStep result={result} roadmap={roadmap} onSubmit={handleUnlock} />
      )}

      {phase === "result" && result && (
        <>
          {error && (
            <div className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-[12px] text-destructive">
              {error}
            </div>
          )}
          <ResultStep
            result={result}
            roadmap={roadmap}
            intakeId={intakeId}
            onBack={handleRetake}
          />
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page export                                                        */
/* ------------------------------------------------------------------ */

export default function QuizPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <IntakeFlow />
    </Suspense>
  );
}
