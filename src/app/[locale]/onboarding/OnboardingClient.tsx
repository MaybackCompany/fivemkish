"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { FiveMCoachLogo } from "@/components/brand/FiveMCoachLogo";
import {
  Server, Code, Store, Wrench,
  ArrowRight, ArrowLeft, CheckCircle2,
  Target, MessageSquare, Calendar, BookOpen,
} from "@/components/icons";
import type { AudiencePath } from "@/lib/audience-path";
import { localizedPath } from "@/lib/member-navigation";
import { PATHS as CURRICULUM_PATHS } from "@/lib/curriculum";
import CheckedIcon from "@/components/ui/checked-icon";
import { PlayOnMount } from "@/components/ui/icon-on-mount";
import { CalBookButton, VipCallBookButton } from "@/components/CalEmbed";
import type { VipCallQuota } from "@/lib/vip-call-quota";
import { completeOnboarding } from "./onboarding-flow";

type PathValue = AudiencePath;

// FiveM School track ids backing each onboarding path. Persisted DB values stay
// the legacy "server_owner" / "developer" (downstream emails + logic depend on
// them); the School routes use the curriculum ids "server" / "scripts".
const SCHOOL_TRACK_ID: Record<PathValue, "server" | "scripts"> = {
  server_owner: "server",
  developer: "scripts",
  tebex_seller: "scripts",
  existing_server: "server",
};

/** Total lessons in a curriculum track. Track B ("scripts") absorbs Track C
 *  ("gameworld") in this build, so its count includes gameworld's lessons. */
function trackLessonCount(id: "server" | "scripts"): number {
  const own = CURRICULUM_PATHS.find((p) => p.id === id);
  const base = own ? own.modules.reduce((n, m) => n + m.lessons.length, 0) : 0;
  if (id === "scripts") {
    const c = CURRICULUM_PATHS.find((p) => p.id === "gameworld");
    return base + (c ? c.modules.reduce((n, m) => n + m.lessons.length, 0) : 0);
  }
  return base;
}

interface PathOption {
  value: PathValue;
  icon: React.ReactNode;
  title: string;
  description: string;
  startIf: string;
  finishWith: string;
  lessonCount: number;
}

function buildPathOption(
  value: PathValue,
  icon: React.ReactNode,
  title?: string,
  description?: string,
): PathOption {
  const trackId = SCHOOL_TRACK_ID[value];
  const track = CURRICULUM_PATHS.find((p) => p.id === trackId)!;
  return {
    value,
    icon,
    title: title ?? track.title,
    description: description ?? track.desc,
    startIf: track.startIf,
    finishWith: track.firstProof,
    lessonCount: trackLessonCount(trackId),
  };
}

const PATHS: PathOption[] = [
  buildPathOption("server_owner", <Server className="h-10 w-10" />, "Start a FiveM server", "Plan the stack, configure the foundation, and move toward a launch you can operate."),
  buildPathOption("developer", <Code className="h-10 w-10" />, "Build FiveM resources", "Learn the patterns, debug the work, and package resources more professionally."),
  buildPathOption("tebex_seller", <Store className="h-10 w-10" />, "Improve a Tebex product", "Work on product quality, documentation, store presentation, support, and delivery."),
  buildPathOption("existing_server", <Wrench className="h-10 w-10" />, "Improve an existing server", "Prioritize stability, performance, retention, economy, and technical debt."),
];

const GOAL_PLACEHOLDERS: Record<PathValue, string> = {
  server_owner:
    "e.g. Launch a roleplay server with 30 active players and a working economy",
  developer:
    "e.g. Ship and sell my first paid script on Tebex with 20 customers",
  tebex_seller:
    "e.g. Repackage my main resource with clearer compatibility, documentation, and support",
  existing_server:
    "e.g. Identify and fix the highest-impact stability problem in the current server",
};

interface FirstAction {
  icon: React.ReactNode;
  title: string;
  body: string;
  cta: string;
  /** Internal navigation target. Omitted when `kind === "cal"`. */
  href?: string;
  /** "cal" is Enterprise; "vip-cal" verifies recurring VIP quota first. */
  kind: "link" | "cal" | "vip-cal";
}

/** The track destination inside FiveM School for each path. */
function trackHref(value: PathValue): string {
  return `/school/track/${SCHOOL_TRACK_ID[value]}`;
}

/** First action that routes the member into their FiveM School written track. */
function trackFirstAction(value: PathValue): FirstAction {
  const track = PATHS.find((p) => p.value === value)!;
  return {
    icon: <BookOpen className="h-6 w-6" />,
    title: `Open your track: ${track.title}`,
    body: `${track.description} You finish with: ${track.finishWith}`,
    cta: `Start ${track.title}`,
    href: trackHref(value),
    kind: "link",
  };
}

/** Enterprise-only strategy-call step shown before the member opens their track.
 *  Opens the cal.com scheduler popup (the same calendar every other book-call
 *  CTA uses) — NOT the community /calendar events page. */
const BOOK_CALL_ACTION: FirstAction = {
  icon: <Calendar className="h-6 w-6" />,
  title: "Book your strategy call",
  body: "Use the call to review your current project, define the intended outcome, and identify the highest-priority next step before implementation begins.",
  cta: "Book my strategy call",
  kind: "cal",
};

const VIP_CALL_ACTION: FirstAction = {
  icon: <Calendar className="h-6 w-6" />,
  title: "Request your private mentorship call",
  body: "Request one of your two monthly VIP calls. We will contact you to arrange the time and focus.",
  cta: "Request my private call",
  kind: "vip-cal",
};

interface OnboardingClientProps {
  /** Enterprise members get the optional "book a strategy call" step. */
  isEnterprise: boolean;
  /** Server-resolved recurring VIP quota; the booking API verifies it again. */
  vipCallQuota: VipCallQuota;
  initialPath: PathValue | null;
  initialPathPersisted: boolean;
}

export default function OnboardingPage({
  isEnterprise,
  vipCallQuota,
  initialPath,
  initialPathPersisted,
}: OnboardingClientProps) {
  return <OnboardingContent
    isEnterprise={isEnterprise}
    vipCallQuota={vipCallQuota}
    initialPath={initialPath}
    initialPathPersisted={initialPathPersisted}
  />;
}

const TOTAL_STEPS = 5;

function OnboardingContent({
  isEnterprise,
  vipCallQuota,
  initialPath,
  initialPathPersisted,
}: OnboardingClientProps) {
  const router = useRouter();
  const locale = useLocale();

  const [step, setStep] = useState(1);
  const [selectedPath, setSelectedPath] = useState<PathValue | null>(initialPath);
  const [goal, setGoal] = useState("");
  // Must match MAX_GOAL_LEN in /api/user/goal — which matches the DB column
  // (VARCHAR(191)). A longer client limit made every specific answer 500 on
  // save (P2000), which is what locked members out of onboarding.
  const GOAL_MAX = 191;
  // Step 4 gate: Continue stays disabled until the member actually opens their
  // first-action card (track link or strategy-call popup). Stops the wizard from
  // advancing past the step without the member taking the step.
  const [actionVisited, setActionVisited] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimResult, setClaimResult] = useState<"idle" | "success" | "partial" | "error">("idle");
  const [claimError, setClaimError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Completion is set ONLY by goToDashboard (finish / "Skip and finish"), never
  // on view. Marking complete on mount looked like a show-once guarantee but
  // locked members out with nothing saved: open wizard (flag set) -> a save
  // fails -> refresh to retry -> page gate sees the flag -> dashboard, forever.
  // An abandoned member is not trapped either: the dashboard redirects back
  // here until they finish or skip, and both are one click.

  // Track what was last persisted (not just "saved once") so going Back and
  // changing an answer actually saves the new value instead of silently
  // discarding the edit.
  const [savedPathValue, setSavedPathValue] = useState<PathValue | null>(
    initialPathPersisted ? initialPath : null,
  );
  const [savedGoalValue, setSavedGoalValue] = useState<string | null | undefined>(undefined);

  async function savePath() {
    if (!selectedPath) return true;
    if (savedPathValue === selectedPath) return true;
    try {
      const res = await fetch("/api/user/path", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: selectedPath }),
      });
      if (!res.ok) throw new Error("Could not save your path");
      setSavedPathValue(selectedPath);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your path");
      return false;
    }
  }

  async function saveGoal(skip: boolean) {
    const value = skip ? null : goal.trim();
    if (savedGoalValue !== undefined && savedGoalValue === value) return true;
    try {
      const res = await fetch("/api/user/goal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: value }),
      });
      if (!res.ok) throw new Error("Could not save your goal");
      setSavedGoalValue(value);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your goal");
      return false;
    }
  }

  async function claimRole() {
    setClaiming(true);
    setClaimError(null);
    try {
      const res = await fetch("/api/discord/claim-role", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setClaimResult("error");
        setClaimError(data?.error || "Could not assign your role");
      } else if (data.failed?.length > 0 && data.assigned?.length === 0) {
        setClaimResult("error");
        setClaimError("Discord did not accept the role assignment. Open a ticket so the FiveMCoach team can review it.");
      } else if (data.failed?.length > 0) {
        setClaimResult("partial");
      } else {
        setClaimResult("success");
      }
    } catch {
      setClaimResult("error");
      setClaimError("Network error. Please try again.");
    } finally {
      setClaiming(false);
    }
  }

  async function next(target: number) {
    setError(null);
    if (step === 2) {
      const ok = await savePath();
      if (!ok) return;
    }
    setStep(target);
  }

  const [finishing, setFinishing] = useState(false);

  // Persist completion before navigating. Failed writes stay on this screen so
  // the member can retry instead of bouncing between dashboard and onboarding.
  async function goToDashboard() {
    if (finishing) return;
    setError(null);
    setFinishing(true);
    try {
      await completeOnboarding();
      router.push(localizedPath(locale, "/dashboard"));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not finish onboarding. Please try again.",
      );
      setFinishing(false);
    }
  }

  // Enterprise receives the scoped strategy call. VIP receives its recurring
  // private-call action while quota remains. Everyone can still start a track.
  const trackAction = selectedPath ? trackFirstAction(selectedPath) : null;
  const hasVipCall = vipCallQuota.eligible && vipCallQuota.remaining > 0;
  const action = selectedPath
    ? isEnterprise
      ? BOOK_CALL_ACTION
      : hasVipCall
        ? VIP_CALL_ACTION
        : trackAction
    : null;
  const goalPlaceholder = selectedPath ? GOAL_PLACEHOLDERS[selectedPath] : "What outcome would make the next 90 days a clear win?";

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
      <div className="max-w-2xl w-full">
        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2 mb-10" aria-label={`Step ${step} of ${TOTAL_STEPS}`}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => {
            const s = i + 1;
            return (
              <div
                key={s}
                className={`
                  h-2.5 rounded-full transition-[width,background-color] duration-200
                  ${s === step ? "w-8 bg-accent" : s < step ? "w-2.5 bg-accent/50" : "w-2.5 bg-border"}
                `}
              />
            );
          })}
        </div>

        {/* ── Step 1: Welcome ── */}
        {step === 1 && (
          <div className="flex flex-col items-center text-center">
            <FiveMCoachLogo variant="horizontal" className="mb-8 h-16 w-auto" priority />
            <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight mb-3">
              Welcome to FiveMCoach
            </h1>
            <p className="text-muted-foreground max-w-md mb-2 leading-relaxed">
              You are joining a practical system for learning, deciding, and building in FiveM.
            </p>
            <p className="text-xs text-muted-foreground/80 max-w-md mb-10">
              Start with the path that matches your current work. You can change it later.
            </p>
            <button
              type="button"
              onClick={() => next(2)}
              className="inline-flex items-center gap-2 rounded-lg bg-accent px-8 py-3 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* ── Step 2: Path picker ── */}
        {step === 2 && (
          <div>
            <div className="flex flex-col items-center text-center mb-8">
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight mb-2">
                Choose your track
              </h1>
              <p className="text-muted-foreground max-w-md">
                Your FiveM School track. Pick the outcome closest to your goal. You can change it anytime.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
              {PATHS.map((p) => {
                const isSelected = selectedPath === p.value;
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setSelectedPath(p.value)}
                    className={`
                      bg-card rounded-xl border-2 p-6 text-left cursor-pointer
                      transition-colors duration-200
                      focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
                      hover:border-accent
                      ${isSelected ? "border-accent bg-accent/5" : "border-border"}
                    `}
                    aria-pressed={isSelected}
                  >
                    <span className="block mb-3 text-accent" aria-hidden="true">
                      {p.icon}
                    </span>
                    <h2 className="font-display text-lg font-semibold mb-1.5">
                      {p.title}
                    </h2>
                    <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                      {p.description}
                    </p>
                    <dl className="space-y-2 text-sm">
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">Pick this if</dt>
                        <dd className="text-foreground">{p.startIf}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">You finish with</dt>
                        <dd className="text-foreground">{p.finishWith}</dd>
                      </div>
                    </dl>
                    <p className="mt-4 text-xs font-medium text-muted-foreground tabular-nums">
                      {p.lessonCount} lessons
                    </p>
                    {isSelected && (
                      <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-accent">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Selected
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <NavRow
              onBack={() => setStep(1)}
              onNext={() => next(3)}
              nextDisabled={!selectedPath}
              error={error}
            />
          </div>
        )}

        {/* ── Step 3: 90-day goal ── */}
        {step === 3 && (
          <div>
            <div className="flex flex-col items-center text-center mb-8">
              <span className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-accent/10 text-accent mb-4">
                <Target className="h-6 w-6" />
              </span>
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight mb-2">
                What is your 90-day outcome?
              </h1>
              <p className="text-muted-foreground max-w-md">
                Be specific. The clearer this is, the easier it is for us to point you at the right courses, calls, and people.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-5 mb-6">
              <label htmlFor="goal" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                Your 90-day goal
              </label>
              <textarea
                id="goal"
                value={goal}
                onChange={(e) => setGoal(e.target.value.slice(0, GOAL_MAX))}
                placeholder={goalPlaceholder}
                rows={3}
                className="w-full resize-none rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              />
              <div className="flex items-center justify-between mt-2">
                <p className="text-xs text-muted-foreground">
                  Specific beats vague. &quot;30 active players&quot; beats &quot;grow my server&quot;.
                </p>
                <p className="text-xs text-muted-foreground/60 tabular-nums">
                  {goal.length}/{GOAL_MAX}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-lg px-4 py-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={async () => { if (await saveGoal(true)) setStep(4); }}
                  className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-lg px-4 py-2"
                >
                  Not sure yet
                </button>
                <button
                  type="button"
                  disabled={goal.trim().length < 6}
                  onClick={async () => { if (await saveGoal(false)) setStep(4); }}
                  className="inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            {error && <p className="text-sm text-destructive text-center mt-4" role="alert">{error}</p>}
          </div>
        )}

        {/* ── Step 4: First action ── */}
        {step === 4 && action && (
          <div>
            <div className="flex flex-col items-center text-center mb-8">
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight mb-2">
                Your first move
              </h1>
              <p className="text-muted-foreground max-w-md">
                One step today. The fastest path to a real result for your path.
              </p>
            </div>

            {(() => {
              const cardInner = (
                <div className="flex items-start gap-4">
                  <span className="shrink-0 inline-flex items-center justify-center h-12 w-12 rounded-lg bg-accent text-accent-foreground" aria-hidden="true">
                    {action.icon}
                  </span>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-display text-lg font-semibold text-foreground mb-1">
                      {action.title}
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                      {action.body}
                    </p>
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent">
                      {action.cta}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              );
              const cardClass =
                "group block w-full text-left rounded-xl border-2 border-accent bg-accent/5 p-6 mb-6 transition-colors hover:bg-accent/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
              if (action.kind === "vip-cal") {
                return (
                  <VipCallBookButton
                    className={cardClass}
                    onClick={() => setActionVisited(true)}
                  >
                    {cardInner}
                  </VipCallBookButton>
                );
              }
              return action.kind === "cal" ? (
                <CalBookButton
                  className={cardClass}
                  onClick={() => setActionVisited(true)}
                >
                  {cardInner}
                </CalBookButton>
              ) : (
                <a
                  href={localizedPath(locale, action.href ?? "/dashboard")}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setActionVisited(true)}
                  className={cardClass}
                >
                  {cardInner}
                </a>
              );
            })()}

            {/* Call-eligible plans retain the learning track as a second path. */}
            {action.kind !== "link" && trackAction && (
              <a
                href={localizedPath(locale, trackAction.href ?? "/dashboard")}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setActionVisited(true)}
                className="group mb-6 flex items-center justify-between rounded-xl border border-border bg-card px-5 py-4 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="flex items-center gap-3">
                  <BookOpen className="h-5 w-5 text-accent" aria-hidden="true" />
                  <span className="text-sm font-medium text-foreground">
                    Or start your track now: {PATHS.find((p) => p.value === selectedPath)?.title}
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </a>
            )}

            {!actionVisited && (
              <p className="text-xs text-center text-muted-foreground mb-3" id="step4-continue-hint">
                {action.kind === "cal"
                  ? "Open your strategy call or start your track to continue."
                  : action.kind === "vip-cal"
                     ? "Submit your private call request or start your track to continue."
                    : "Open your track to continue."}
              </p>
            )}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-lg px-4 py-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                disabled={!actionVisited}
                aria-disabled={!actionVisited}
                aria-describedby={!actionVisited ? "step4-continue-hint" : undefined}
                onClick={() => setStep(5)}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* ── Step 5: Claim Discord role ── */}
        {step === 5 && (
          <div>
            <div className="flex flex-col items-center text-center mb-8">
              <span className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-accent/10 text-accent mb-4">
                <MessageSquare className="h-6 w-6" />
              </span>
              <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight mb-2">
                Claim your Academy Member role
              </h1>
              <p className="text-muted-foreground max-w-md">
                One click. We assign your role on Discord so live classes, partner perks, and Q&amp;A unlock instantly.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-6 mb-6">
              {claimResult === "idle" && (
                <button
                  type="button"
                  onClick={claimRole}
                  disabled={claiming}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {claiming ? (
                    <>
                      <span className="h-4 w-4 motion-safe:animate-spin rounded-full border-2 border-accent-foreground/30 border-t-accent-foreground" />
                      Assigning your role...
                    </>
                  ) : (
                    <>
                      Claim my role
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              )}
              {claimResult === "success" && (
                <div className="text-center">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-success">
                    <PlayOnMount icon={CheckedIcon} size={16} />
                    Role assigned. You are in.
                  </span>
                  <p className="text-sm text-muted-foreground mt-2 mb-4">
                    Your role is live on Discord. If it does not show up immediately, log out and back into Discord.
                  </p>
                  <a
                    href={DISCORD_INVITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Open Discord
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              )}
              {claimResult === "partial" && (
                <div className="text-center">
                  <p className="text-sm text-warning-foreground bg-warning/15 border border-warning/30 rounded-lg p-3 mb-4">
                    Base role assigned. Tier role did not stick. Open a ticket on Discord so the FiveMCoach team can review it.
                  </p>
                  <a
                    href={DISCORD_INVITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Open Discord
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              )}
              {claimResult === "error" && (
                <div className="text-center">
                  <p className="text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-lg p-3 mb-4" role="alert">
                    {claimError || "Something went wrong."}
                  </p>
                  <button
                    type="button"
                    onClick={claimRole}
                    className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Try again
                  </button>
                </div>
              )}
            </div>

            <p className="text-xs text-center text-muted-foreground mb-6">
              You can always claim or re-sync your role from your dashboard.
            </p>

            {error && (
              <p className="mb-4 text-center text-sm text-destructive" role="alert">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-lg px-4 py-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                onClick={goToDashboard}
                disabled={finishing}
                aria-disabled={finishing}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-8 py-3 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {finishing
                  ? "Finishing..."
                  : claimResult === "success"
                    ? "Go to dashboard"
                    : "Skip and finish"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

interface NavRowProps {
  onBack: () => void;
  onNext: () => void;
  nextDisabled?: boolean;
  nextLabel?: string;
  error?: string | null;
}

function NavRow({ onBack, onNext, nextDisabled, nextLabel = "Continue", error }: NavRowProps) {
  return (
    <div>
      {error && <p className="text-sm text-destructive text-center mb-4" role="alert">{error}</p>}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded-lg px-4 py-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <button
          type="button"
          disabled={nextDisabled}
          onClick={onNext}
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-6 py-2.5 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {nextLabel}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
