// Hand-drawn guidance note + arrow ("start here", "click here") for pointing
// members at THE next action on a page. Styles live in globals.css
// (.hand-note). House rule: max 3 per page, important moments only - this is
// a highlighter, and highlighting everything highlights nothing.

interface HandNoteProps {
  children: React.ReactNode;
  /** Which way the arrow bends from the text toward the target. */
  direction?: "down-right" | "down-left" | "right";
  className?: string;
}

function Arrow({ direction }: { direction: NonNullable<HandNoteProps["direction"]> }) {
  if (direction === "right") {
    return (
      <svg className="hand-note__arrow" viewBox="0 0 56 24" width="44" height="19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 14 C 18 6, 36 6, 50 12" />
        <path d="M42 6 l8.5 5.5 -10 4" />
      </svg>
    );
  }
  if (direction === "down-left") {
    return (
      <svg className="hand-note__arrow" viewBox="0 0 64 44" width="50" height="34" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M58 5 C 36 8, 20 16, 13 33" />
        <path d="M22 28 l-9.5 6 -2 -11" />
      </svg>
    );
  }
  return (
    <svg className="hand-note__arrow" viewBox="0 0 64 44" width="50" height="34" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 5 C 28 8, 44 16, 51 33" />
      <path d="M42 28 l9.5 6 2 -11" />
    </svg>
  );
}

export function HandNote({ children, direction = "down-right", className = "" }: HandNoteProps) {
  return (
    <span className={`hand-note ${className}`} aria-hidden="true">
      <span className="hand-note__text">{children}</span>
      <Arrow direction={direction} />
    </span>
  );
}

