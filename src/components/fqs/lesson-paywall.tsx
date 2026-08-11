import type { ReactNode } from "react";
import Link from "next/link";
import { Lock, ArrowRight } from "lucide-react";
import { localePathPrefix } from "@/i18n/config";

export interface LockedSection {
  label: string;
}

interface LessonPaywallProps {
  locale: string;
  isLoggedIn: boolean;
  /** Rendered first section of the lesson, extracted server-side. */
  freeContent: ReactNode | null;
  /** Section headings that sit behind the paywall, for a crawlable "what's inside". */
  lockedSections: LockedSection[];
  lessonTitle: string;
}

/**
 * Paywall body for a gated school lesson. Rendered as the children of
 * LessonShell, so the page chrome (roadmap, TOC, nav) is identical to a real
 * lesson — only the body is truncated. The free first section is shown in full,
 * fades into a lock card, and the remaining section titles stay as crawlable
 * text so search engines and AI see what the lesson covers.
 */
export function LessonPaywall({
  locale,
  isLoggedIn,
  freeContent,
  lockedSections,
  lessonTitle,
}: LessonPaywallProps) {
  const upgradeHref = `${localePathPrefix(locale)}/#pricing`;
  const loginHref = `${localePathPrefix(locale)}/login`;

  return (
    <div className="prose">
      {freeContent ? (
        <div className="lesson-preview-body">
          <div>{freeContent}</div>
          <div className="lesson-preview-fade" aria-hidden="true" />
        </div>
      ) : null}

      <section className="lesson-paywall" aria-label="Unlock the full lesson">
        <span className="lesson-paywall-icon" aria-hidden="true">
          <Lock size={20} strokeWidth={2} />
        </span>
        <h2 className="fqs-h" style={{ fontSize: 22, margin: "0 0 8px" }}>
          {freeContent ? "Keep reading the full lesson" : "Unlock this lesson"}
        </h2>
        <p style={{ color: "var(--fg-2)", margin: "0 0 18px", maxWidth: "52ch" }}>
          {isLoggedIn
            ? "You are signed in on the free plan. Unlock every step of this lesson, the full FiveM School, and the toolkit with a membership."
            : "Sign in to start, then unlock every step of this lesson and the full FiveM School with a membership."}
        </p>

        {lockedSections.length ? (
          <div className="lesson-paywall-toc">
            <div className="eyebrow" style={{ marginBottom: 10 }}>
              Still ahead in this lesson
            </div>
            <ul>
              {lockedSections.map((s) => (
                <li key={s.label}>
                  <Lock size={13} strokeWidth={2} aria-hidden="true" />
                  <span>{s.label}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="lesson-paywall-actions">
          {isLoggedIn ? (
            <Link className="btn btn-primary" href={upgradeHref}>
              Unlock with membership <ArrowRight size={16} />
            </Link>
          ) : (
            <Link className="btn btn-primary" href={loginHref}>
              Sign in with Discord <ArrowRight size={16} />
            </Link>
          )}
          <Link className="btn btn-ghost" href={`${localePathPrefix(locale)}/school`}>
            Browse the school
          </Link>
        </div>
      </section>

      <p className="sr-only">
        The remainder of {lessonTitle} is available to FiveM School members.
      </p>
    </div>
  );
}

