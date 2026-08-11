"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
  /** The user's stored choice — may be "system". */
  preference: ThemePreference;
  /** The actual theme in effect ("light" | "dark"), system resolved. */
  resolved: ResolvedTheme;
  setPreference: (p: ThemePreference) => void;
  /** Toggle the *effective* theme to its opposite (sets an explicit choice). */
  toggle: () => void;
}

const STORAGE_KEY = "qu-theme";

const ThemeContext = createContext<ThemeContextValue | null>(null);

const MQ = "(prefers-color-scheme: dark)";

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || !window.matchMedia) return "dark";
  return window.matchMedia(MQ).matches ? "dark" : "light";
}

function readStoredPreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  const v = window.localStorage.getItem(STORAGE_KEY);
  return v === "light" || v === "dark" || v === "system" ? v : "system";
}

function resolveTheme(pref: ThemePreference): ResolvedTheme {
  return pref === "system" ? getSystemTheme() : pref;
}

function applyResolved(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  const cl = document.documentElement.classList;
  if (resolved === "dark") cl.add("dark");
  else cl.remove("dark");
  // Sync data-theme attribute so landing-v2.css [data-theme="light"] rules also flip.
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.style.colorScheme = resolved;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => readStoredPreference());
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolveTheme(readStoredPreference()));

  // Apply on preference change (and on mount, picking up the OS value). The blog
  // (Blog-OS) ships its own dark tokens and joins the site's one-canvas theme, so
  // it follows the toggle like every other route.
  useEffect(() => {
    const next = resolveTheme(preference);
    setResolved(next);
    applyResolved(next);
  }, [preference]);

  // While following the system, react live to OS theme changes.
  useEffect(() => {
    if (preference !== "system" || typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(MQ);
    const onChange = () => {
      const next = getSystemTheme();
      setResolved(next);
      applyResolved(next);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [preference]);

  const setPreference = useCallback((p: ThemePreference) => {
    setPreferenceState(p);
    try {
      window.localStorage.setItem(STORAGE_KEY, p);
    } catch {
      // ignore storage failures (private mode, quota, etc.)
    }
  }, []);

  const toggle = useCallback(() => {
    setPreferenceState((prev) => {
      const next: ThemePreference = resolveTheme(prev) === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return (
    <ThemeContext value={{ preference, resolved, setPreference, toggle }}>
      {children}
    </ThemeContext>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      preference: "system",
      resolved: "light",
      setPreference: () => {},
      toggle: () => {},
    };
  }
  return ctx;
}

