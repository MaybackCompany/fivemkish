// Vendored from kokonutui (github.com/kokonut-labs/kokonutui) loader.tsx.
// Copyright (c) 2025 kokonutUI — MIT. This notice must remain.
// Adapted 2026-07-20 for the fivemcoach LoadingState: the original renders
// eight motion/react layers (4 light + 4 dark duplicates) animating rotate via
// the motion runtime. This port keeps the visual (concentric conic-gradient
// ring arcs, masked to thin rings, counter-rotating) but drops the JS runtime
// entirely: three layers, theme handled by tokens, spun by the CSS `spin`
// keyframe on transform only — compositor-friendly, zero per-frame JS, so the
// loader itself can never lag the page it is covering.

import type { CSSProperties, ReactElement } from "react";

function ringMask(inner: number, a: number, b: number, outer: number): CSSProperties {
  const mask = `radial-gradient(circle at 50% 50%, transparent ${inner}%, black ${a}%, black ${b}%, transparent ${outer}%)`;
  return { WebkitMask: mask, mask };
}

// Tailwind arbitrary animate-[...] classes (not inline `animation:`) so the
// v4 engine both generates the utility AND emits the `spin` keyframes.
const RINGS: { background: string; mask: CSSProperties; spinClass: string; opacity: number }[] = [
  {
    background:
      "conic-gradient(from 0deg, transparent 0deg, var(--orange) 120deg, color-mix(in oklab, var(--orange) 50%, transparent) 240deg, transparent 360deg)",
    mask: ringMask(42, 44, 48, 50),
    spinClass: "animate-[spin_2.2s_linear_infinite]",
    opacity: 0.9,
  },
  {
    background:
      "conic-gradient(from 0deg, transparent 0deg, color-mix(in oklab, var(--foreground) 80%, transparent) 90deg, transparent 180deg)",
    mask: ringMask(35, 37, 39, 41),
    spinClass: "animate-[spin_3s_linear_infinite]",
    opacity: 0.55,
  },
  {
    background:
      "conic-gradient(from 180deg, transparent 0deg, color-mix(in oklab, var(--foreground) 55%, transparent) 45deg, transparent 90deg)",
    mask: ringMask(52, 54, 56, 58),
    spinClass: "animate-[spin_4s_linear_infinite_reverse]",
    opacity: 0.35,
  },
];

/** Concentric spinning ring arcs, sized by the wrapping element. */
export function RingSpinner({ className = "" }: { className?: string }): ReactElement {
  return (
    <span className={`absolute inset-0 ${className}`} aria-hidden="true">
      {RINGS.map((ring, i) => (
        <span
          key={i}
          className={`absolute inset-0 rounded-full motion-reduce:animate-none ${ring.spinClass}`}
          style={{ background: ring.background, ...ring.mask, opacity: ring.opacity }}
        />
      ))}
    </span>
  );
}

export default RingSpinner;

