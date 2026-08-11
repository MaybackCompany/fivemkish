"use client";

/* eslint-disable @next/next/no-img-element */

import type { ReactElement } from "react";
import { PersonaToggle } from "../PersonaToggle";
import type { PathValue } from "../types";

interface DesignHeroProps {
  /**
   * Full display name for the welcome line (rendered verbatim, so any emoji the
   * user has in their Discord/display name shows through). Null falls back to
   * neutral copy.
   */
  name: string | null;
  /** 1-2 char uppercase initials for the avatar. */
  initials: string;
  /** Profile image; falls back to the gradient initials chip. */
  image: string | null;
  /** Current persona for the Server owner / Developer toggle. */
  selectedPath: PathValue | null;
  /** Lifts a persona switch to the client-side dashboard state (instant, no refresh). */
  onSelectedPathChange: (path: PathValue) => void;
}

/** "Tuesday 16 June" — real current date, uppercased in the mono eyebrow. */
function todayLabel(): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
}

/**
 * HERO (whop) — avatar, today's date (mono uppercase), "Welcome back,
 * {firstName}", with the persona toggle pushed to the top-right. The membership
 * identity chrome (plan pill, Admin, Manage) now lives in the sidebar
 * ProfileCard, so the header stays clean.
 */
export function DesignHero({
  name,
  initials,
  image,
  selectedPath,
  onSelectedPathChange,
}: DesignHeroProps): ReactElement {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: 16,
        flexWrap: "wrap",
        margin: "14px 2px 24px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16, minWidth: 0 }}>
        {image ? (
          <img
            src={image}
            alt=""
            style={{
              width: 52,
              height: 52,
              borderRadius: 15,
              objectFit: "cover",
              flexShrink: 0,
              border: "1px solid var(--border)",
            }}
          />
        ) : (
          <div
            aria-hidden="true"
            style={{
              width: 52,
              height: 52,
              borderRadius: 15,
              background: "linear-gradient(135deg,var(--accent),var(--accent-2))",
              display: "grid",
              placeItems: "center",
              color: "#fff",
              fontWeight: 700,
              fontSize: 17,
              fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
              flexShrink: 0,
            }}
          >
            {initials}
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 0 }}>
          <span
            className="dc-mono"
            style={{
              fontSize: 11,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--faint)",
            }}
          >
            {todayLabel()}
          </span>
          <h1
            style={{
              margin: 0,
              fontSize: 30,
              fontWeight: 800,
              letterSpacing: "-0.03em",
              lineHeight: 1.1,
            }}
          >
            {name ? `Welcome back, ${name}` : "Welcome back"}
          </h1>
        </div>
      </div>

      <PersonaToggle selectedPath={selectedPath} onChange={onSelectedPathChange} />
    </div>
  );
}

