"use client";

/**
 * Card spotlight — MagicUI "Magic Card" (magicui.design/r/magic-card.json,
 * MIT), vendored and re-themed 2026-07-25 per the DECISIONS.md rule: adapt one
 * effect into the system, never bulk-install a registry.
 *
 * Three things had to change for it to work on `.pp-card`:
 *
 *  1. Upstream MagicCard is a WRAPPER that renders `<div className="relative
 *     z-40">{children}</div>`. The pricing grid uses a subgrid contract that
 *     requires each card to expose exactly 10 flow children (landing-v2.css),
 *     so an extra in-flow wrapper would collapse the cross-column alignment.
 *     Here the spotlight is a single absolutely-positioned overlay: out of flow,
 *     the same trick the featured crown pill already uses.
 *  2. Upstream paints its own background and border via background-clip against
 *     shadcn's `--color-background`. `.pp-card` already owns a double-background
 *     gradient ring plus the section's one backdrop-blur, and this project's
 *     tokens are `--surface` / `--accent`, not shadcn's. The overlay only tints.
 *  3. Upstream imports `next-themes` to pick a blend mode. This project has no
 *     next-themes dependency (theming is the `[data-theme]` attribute), so the
 *     tint is expressed in `color-mix(in oklab, …)` against tokens that already
 *     differ per theme. Zero new dependencies.
 *
 * Usage: put `<CardSpotlight />` inside a `position: relative` card and spread
 * `spotlightHandlers` onto that card.
 */

import type { PointerEvent as ReactPointerEvent } from "react";

/** Pointer handlers for the card that owns the spotlight. */
export const spotlightHandlers = {
  onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mc-x", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--mc-y", `${e.clientY - rect.top}px`);
  },
  onPointerLeave: (e: ReactPointerEvent<HTMLElement>) => {
    e.currentTarget.style.removeProperty("--mc-x");
    e.currentTarget.style.removeProperty("--mc-y");
  },
};

export function CardSpotlight() {
  return <span className="mc-spot" aria-hidden />;
}

export default CardSpotlight;

