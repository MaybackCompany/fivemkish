"use client";

import * as React from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function getSnapshot(): boolean {
  return window.matchMedia(QUERY).matches;
}

/**
 * Reduced-motion preference, kept live if the user changes the OS setting
 * mid-session.
 *
 * Uses `useSyncExternalStore` rather than an effect + setState: matchMedia is an
 * external store, and subscribing to it this way avoids the cascading render an
 * effect would cause. The server snapshot is `true` so animation is opt-in
 * during SSR and hydration rather than opt-out.
 */
export function usePrefersReducedMotion(): boolean {
  return React.useSyncExternalStore(subscribe, getSnapshot, () => true);
}

