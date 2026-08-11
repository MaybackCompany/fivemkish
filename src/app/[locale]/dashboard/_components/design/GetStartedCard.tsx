"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import { pathClassroomHref } from "@/lib/user-path";
import type { PathValue } from "../types";

interface GetStartedCardProps {
  locale: string;
  /** Current persona; anchors the classroom course the CTA opens. */
  selectedPath: PathValue | null;
}

/**
 * GET STARTED — the accent-bordered gradient card with the play glyph,
 * "Start your first course" copy, and a "Start course" button that links to the
 * persona's anchor classroom course (already locale-prefixed).
 */
export function GetStartedCard({ locale, selectedPath }: GetStartedCardProps): ReactElement {
  const courseHref = pathClassroomHref(selectedPath, locale);

  return (
    <div
      style={{
        border: "1px solid var(--accent-line)",
        borderRadius: 18,
        background:
          "linear-gradient(135deg, var(--accent-soft), transparent 60%)",
        padding: "30px 32px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 24,
        flexWrap: "wrap",
        marginBottom: 26,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
        <span
          aria-hidden="true"
          style={{
            width: 48,
            height: 48,
            borderRadius: 13,
            background: "var(--accent)",
            display: "grid",
            placeItems: "center",
            color: "#fff",
            flexShrink: 0,
            boxShadow: "0 8px 22px -8px var(--accent-line)",
          }}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
            <path d="M7 5l12 7-12 7z" />
          </svg>
        </span>
        <div>
          <div
            className="dc-mono"
            style={{
              fontSize: 11,
              letterSpacing: "0",
              textTransform: "uppercase",
              color: "var(--accent)",
            }}
          >
            Get started
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "-0.02em",
              marginTop: 5,
            }}
          >
            Start your first course
          </div>
          <div style={{ fontSize: 13.5, color: "var(--muted)", marginTop: 4 }}>
            Your first lesson is the fastest win.
          </div>
        </div>
      </div>
      <Link
        href={courseHref}
        className="dc-cta"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 9,
          height: 46,
          padding: "0 22px",
          borderRadius: 12,
          background: "var(--accent)",
          color: "#fff",
          fontSize: 14,
          fontWeight: 600,
          boxShadow: "0 10px 26px -10px var(--accent-line)",
        }}
      >
        Start course
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </Link>
    </div>
  );
}

