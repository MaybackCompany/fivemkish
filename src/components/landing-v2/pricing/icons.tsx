import * as React from "react";

/* ---------------------------------------------------------------------------
   Custom marks.

   These replace the three most generic stock icons (Sparkles, ServerCog,
   Code2) at the spots a visitor actually looks at: the audience switch and the
   savings badge. Stock icons there are what make a page read as assembled
   rather than designed.

   Drawn on the same 24-unit grid as lucide with a 1.75 stroke, round caps and
   round joins, so they sit beside the remaining lucide icons without an
   optical mismatch. Solid fills are used only for the "charged" details (bolt,
   status lights) — that contrast is what gives them a bit of personality.
--------------------------------------------------------------------------- */

type IconProps = React.SVGProps<SVGSVGElement>;

const BASE = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/** Savings badge mark: a bolt held inside a squared badge. */
export function BoltBadge(props: IconProps) {
  return (
    <svg {...BASE} {...props} aria-hidden="true">
      <rect x="3.25" y="3.25" width="17.5" height="17.5" rx="5.25" />
      {/* Bolt sized to actually fill the badge — at 16px the previous version
          read as a smudge. Bounds x 9.2-15.2, y 6.5-17.5, centred on (12.2,12). */}
      <path
        d="M13.8 6.5 9.2 13.2h2.9L10.9 17.5 15.2 10.6h-2.9z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

/** Server-owner mark: a two-unit rack with live status lights. */
export function ServerRack(props: IconProps) {
  return (
    <svg {...BASE} {...props} aria-hidden="true">
      <rect x="3.25" y="4" width="17.5" height="6.75" rx="2.25" />
      <rect x="3.25" y="13.25" width="17.5" height="6.75" rx="2.25" />
      <circle cx="7" cy="7.375" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="7" cy="16.625" r="1.15" fill="currentColor" stroke="none" />
      <path d="M11 7.375h6" />
      <path d="M11 16.625h6" />
    </svg>
  );
}

/**
 * Script-seller mark: brackets over a baseline rule.
 *
 * The earlier version hung a dot off the top-right corner; at 16px it read as
 * a stray artifact rather than part of the glyph. The baseline rule does the
 * same job of separating this from a stock code icon, and it survives being
 * shrunk because it is a single straight stroke.
 */
export function ScriptMark(props: IconProps) {
  return (
    <svg {...BASE} {...props} aria-hidden="true">
      <path d="M8.5 6.9 4.6 10.9l3.9 4" />
      <path d="M15.5 6.9l3.9 4-3.9 4" />
      <path d="M13.3 5.6 10.7 16.2" />
      <path d="M6.2 19.6h11.6" />
    </svg>
  );
}

/** Billing-period mark: a calendar carrying a charge. */
export function CalendarBolt(props: IconProps) {
  return (
    <svg {...BASE} {...props} aria-hidden="true">
      <rect x="3.4" y="5" width="17.2" height="15.5" rx="3.2" />
      <path d="M8.2 3.1v3.4" />
      <path d="M15.8 3.1v3.4" />
      <path d="M3.4 10.1h17.2" />
      <path d="M13.35 11.75 10.3 16.1h2.15l-.6 2.85 3.05-4.35H12.75z"
        fill="currentColor" stroke="none" />
    </svg>
  );
}

