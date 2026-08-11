// Community post-type styling tokens — single source of truth.
// CSS tokens (--level-1 .. --level-9) are defined in globals.css using OKLCH.

// Post type left-border colors (PostCard cue).
export const POST_TYPE_BORDER: Record<string, string> = {
  discussion: "border-l-[var(--level-1)]",
  question: "border-l-[var(--level-5)]",
  showcase: "border-l-[var(--level-6)]",
  resource: "border-l-[var(--level-9)]",
};

// Post type dot/indicator colors (PostComposer radio buttons etc.).
export const POST_TYPE_DOT: Record<string, string> = {
  discussion: "bg-[var(--level-1)]",
  question: "bg-[var(--level-5)]",
  showcase: "bg-[var(--level-6)]",
  resource: "bg-[var(--level-9)]",
};

export const POST_TYPE_LABEL: Record<string, string> = {
  discussion: "Discussion",
  question: "Question",
  showcase: "Showcase",
  resource: "Resource",
};

