"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";
import Link from "next/link";
import type { ReactElement } from "react";
import { BookOpen, GraduationCap } from "lucide-react";
import { localizedPath } from "@/lib/member-navigation";
import { pathClassroomHref, type UserPath } from "@/lib/user-path";
import type { EntitlementView } from "../entitlementView";
import type { ContinueLearning, EntitlementTier } from "../types";
import { ExploreStrip } from "./ExploreStrip";

interface ContinueCourseCardProps {
  locale: string;
  persona: UserPath;
  entitlement: EntitlementView;
  continueLearning: ContinueLearning | null;
  /** Enterprise-only build configurator link (with key), when present. */
  buildLink?: string | null;
}

const TIER_WORD: Partial<Record<EntitlementTier, string>> = {
  enterprise: "Enterprise",
  elite: "Elite",
  builder: "Builder",
  basic: "Basic",
  oneToOne: "Coaching",
};

interface CardCopy {
  eyebrow: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
}

/**
 * Copy for the no-course-in-progress state, driven by BOTH what the member
 * bought (tier) and who they are (persona). Ported from the old NextStepCard so
 * the whop continue-card shell can render it directly (art panel + EXPLORE
 * footer) instead of a separate flat card.
 */
function nextStepCopy(
  locale: string,
  persona: UserPath,
  entitlement: EntitlementView,
  buildLink: string | null | undefined,
): CardCopy {
  const isOwner = persona === "server_owner";
  const courseHref = pathClassroomHref(persona, locale);
  const beginnerHref = isOwner ? localizedPath(locale, "/classroom/make-a-fivem-server") : courseHref;

  switch (entitlement.tier) {
    case "enterprise":
      return {
        eyebrow: "Your done-for-you build",
        title: "Configure your package and book your kickoff",
        body: "Set your scope in the configurator, then our team builds and delivers it.",
        ctaLabel: "Open your configurator",
        ctaHref: buildLink || localizedPath(locale, "/services"),
      };
    case "elite":
      return {
        eyebrow: "Elite is live",
        title: `Continue your path to ${isOwner ? "run your server" : "build your scripts"}`,
        body: "Work through your course, join the next live session, and open a ticket any time you get stuck.",
        ctaLabel: "Continue your course",
        ctaHref: courseHref,
      };
    case "builder":
      return {
        eyebrow: "Start here",
        title: isOwner ? "Get your FiveM server running" : "Write your first FiveM script",
        body: isOwner
          ? "Begin with Make a FiveM Server: setup, fundamentals, errors, and debugging, step by step."
          : "Begin the scripting path: fundamentals, events and callbacks, then your first real system.",
        ctaLabel: "Start the first lesson",
        ctaHref: beginnerHref,
      };
    case "oneToOne":
      return {
        eyebrow: "Direct access",
        title: "Your private room, straight to us",
        body: "No calls to schedule, no queue. You have a private room with the team for your server and your code, ask anything and get answers directly, whenever you are stuck.",
        ctaLabel: "Open your room",
        // The private 1:1 room lives on Discord (the on-site community was removed).
        ctaHref: DISCORD_INVITE_URL,
      };
    default:
      return {
        eyebrow: "Get started",
        title: isOwner ? "Get your FiveM server running" : "Write your first FiveM script",
        body: "Start the beginner path, then unlock live help and the full library.",
        ctaLabel: "Start the first lesson",
        ctaHref: beginnerHref,
      };
  }
}

/**
 * The whop hero "continue-course" card — ALWAYS the same shell (accent art
 * panel + content + EXPLORE footer). With a course in progress it shows the
 * live module label and progress percent from the viewer's real lesson
 * completion; without one it shows the tier x persona next step (no progress
 * bar). No upsell block — matches the supplied design.
 */
export function ContinueCourseCard({
  locale,
  persona,
  entitlement,
  continueLearning,
  buildLink,
}: ContinueCourseCardProps): ReactElement {
  const isOwner = persona === "server_owner";
  const guideHref = localizedPath(locale, isOwner ? "/school/track/server" : "/school/track/scripts");
  const hasProgress = !!continueLearning && continueLearning.totalLessons > 0;

  let eyebrow: string;
  let title: string;
  let body: string;
  let ctaLabel: string;
  let ctaHref: string;
  let percent: number | null = null;

  if (hasProgress && continueLearning) {
    const tierWord = TIER_WORD[entitlement.tier] ?? "";
    const pathWord = isOwner ? "Run your server" : "Build your scripts";
    eyebrow = tierWord ? `${tierWord} is live · Your course` : "Your course";
    title = `${pathWord} · Module ${continueLearning.moduleNumber}: ${continueLearning.moduleTitle}`;
    body = "Work through your course, join the next live session, and open a ticket any time you get stuck.";
    ctaLabel = "Continue";
    ctaHref = localizedPath(locale, continueLearning.resumeHref);
    percent = Math.min(
      100,
      Math.max(0, Math.round((continueLearning.completedLessons / continueLearning.totalLessons) * 100)),
    );
  } else {
    const copy = nextStepCopy(locale, persona, entitlement, buildLink);
    eyebrow = copy.eyebrow;
    title = copy.title;
    body = copy.body;
    ctaLabel = copy.ctaLabel;
    ctaHref = copy.ctaHref;
  }

  return (
    <div className="dc-course">
      <div className="dc-course-art" aria-hidden="true">
        <GraduationCap size={64} strokeWidth={1.4} color="#fff" style={{ opacity: 0.92 }} />
      </div>
      <div className="dc-course-body">
        <span className="dc-course-eyebrow">{eyebrow}</span>
        <h2 className="dc-course-title">{title}</h2>
        <p className="dc-course-desc">{body}</p>
        {percent !== null && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 4 }}>
            <div className="dc-progress-track">
              <div className="dc-progress-fill" style={{ width: `${percent}%` }} />
            </div>
            <span className="dc-mono" style={{ fontSize: 12, fontWeight: 600, color: "var(--accent)" }}>
              {percent}%
            </span>
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 8, flexWrap: "wrap" }}>
          <Link href={ctaHref} className="dc-nextstep-cta">
            {ctaLabel}
          </Link>
          <Link
            href={guideHref}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 7,
              fontSize: 13,
              fontWeight: 600,
              color: "var(--muted)",
            }}
          >
            <BookOpen size={14} aria-hidden />
            Read the written guide
          </Link>
        </div>
      </div>
      <ExploreStrip locale={locale} buildLink={buildLink} />
    </div>
  );
}

