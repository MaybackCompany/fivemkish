"use client";

// Vendored from react-bits (github.com/DavidHDev/react-bits) SpotlightCard.
// Copyright (c) 2026 David Haz — MIT + Commons Clause v1.0 (use inside an
// application/website is expressly permitted; this notice must remain).
// Adapted 2026-07-20 for the fivemcoach storefront: TSX, tokens instead of
// hardcoded hex, pseudo-element replaced by a child span, spotlight opacity
// transition capped at 200ms (house motion rules), focus-within parity for
// keyboard users. The T0 glass recipe (docs/plans/SERVICES-STOREFRONT-
// REDESIGN-PLAN.md) supplies the surface itself via className.

import { useRef, type ReactNode, type MouseEvent } from "react";

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  /** Radial glow color under the cursor. Defaults to the brand accent at low alpha. */
  spotlightColor?: string;
}

export function SpotlightCard({
  children,
  className = "",
  spotlightColor = "color-mix(in oklab, var(--orange) 14%, transparent)",
}: SpotlightCardProps) {
  const divRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = divRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={divRef}
      onMouseMove={handleMouseMove}
      className={`group/spot relative overflow-hidden ${className}`}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-200 group-hover/spot:opacity-100 group-focus-within/spot:opacity-100"
        style={{
          background: `radial-gradient(circle at var(--spot-x, 50%) var(--spot-y, 50%), ${spotlightColor}, transparent 78%)`,
        }}
      />
      <div className="relative z-[1] flex h-full flex-col">{children}</div>
    </div>
  );
}

export default SpotlightCard;

