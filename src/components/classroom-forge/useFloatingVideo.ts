"use client";

// classroom-forge/useFloatingVideo.ts — floating "keep playing" mini-player state.
//
// Small React-context hook, no persistence: the floating video resets on
// navigation/reload, same as the quasar-next-classroom reference
// (`classroom-app.tsx` `floatingVideo`/`floatingMinimized` state).

import { createContext, createElement, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

import type { PlayableMedia } from "@/lib/classroom-forge/types";

/** A resolved video handed to the floating player, plus the title shown in its header. */
export interface FloatingVideo extends PlayableMedia {
  title: string;
}

interface FloatingVideoContextValue {
  /** The video currently floating, or `null` when no mini-player is shown. */
  floating: FloatingVideo | null;
  /** Whether the floating player is collapsed to just its header bar. */
  minimized: boolean;
  /** Opens (or replaces) the floating player with `video`, expanded. */
  open: (video: FloatingVideo) => void;
  /** Collapses the floating player to its header bar. */
  minimize: () => void;
  /** Expands a minimized floating player. */
  expand: () => void;
  /** Closes the floating player entirely. */
  close: () => void;
}

const FloatingVideoContext = createContext<FloatingVideoContextValue | null>(null);

interface FloatingVideoProviderProps {
  children: ReactNode;
}

/** Provides floating-player state to the classroom tree. Mount once near the shell root. */
export function FloatingVideoProvider({ children }: FloatingVideoProviderProps) {
  const [floating, setFloating] = useState<FloatingVideo | null>(null);
  const [minimized, setMinimized] = useState(false);

  const open = useCallback((video: FloatingVideo) => {
    setFloating(video);
    setMinimized(false);
  }, []);

  const minimize = useCallback(() => setMinimized(true), []);
  const expand = useCallback(() => setMinimized(false), []);
  const close = useCallback(() => {
    setFloating(null);
    setMinimized(false);
  }, []);

  const value = useMemo<FloatingVideoContextValue>(
    () => ({ floating, minimized, open, minimize, expand, close }),
    [floating, minimized, open, minimize, expand, close]
  );

  // `.ts` (no JSX) — build via `createElement` so this hook file stays free of `.tsx` syntax.
  return createElement(FloatingVideoContext.Provider, { value }, children);
}

/** Reads the floating-player context. Throws when used outside `FloatingVideoProvider`. */
export function useFloatingVideo(): FloatingVideoContextValue {
  const context = useContext(FloatingVideoContext);
  if (!context) throw new Error("useFloatingVideo must be used within a FloatingVideoProvider");
  return context;
}

