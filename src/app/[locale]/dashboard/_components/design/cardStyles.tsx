import type { CSSProperties, ReactElement } from "react";

/**
 * Shared surface + link primitives for the dashboard's whop-style cards.
 * Extracted from the old monolithic DesignRail so the sidebar/main-column
 * cards each live in their own file but stay visually identical. Every value
 * reads a dc-surface token, so both dark and light themes follow automatically.
 */
export const CARD_STYLE: CSSProperties = {
  background: "var(--surface)",
  border: "1px solid var(--border)",
  borderRadius: 16,
  padding: 18,
  boxShadow: "var(--shadow)",
};

export const SECTION_LINK_STYLE: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  fontSize: 12.5,
  fontWeight: 600,
  color: "var(--accent)",
};

export const ARROW_RIGHT: ReactElement = (
  <svg
    width="13"
    height="13"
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
);

