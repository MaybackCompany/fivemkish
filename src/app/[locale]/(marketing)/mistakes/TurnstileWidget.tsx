"use client";

import { useEffect, useRef } from "react";

// Cloudflare Turnstile widget (explicit render). Renders NOTHING until
// NEXT_PUBLIC_TURNSTILE_SITE_KEY is set, so the form keeps working before keys
// are provisioned; the server-side check (src/lib/turnstile.ts) likewise skips
// when TURNSTILE_SECRET_KEY is unset. Set both env vars + rebuild to activate.

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
}

function api(): TurnstileApi | undefined {
  return (window as unknown as { turnstile?: TurnstileApi }).turnstile;
}

let scriptPromise: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if (api()) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("turnstile script failed to load"));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

interface Props {
  /** Called with the solved token (or "" when expired/errored/reset). */
  onToken: (token: string) => void;
  /** Bump this (e.g. after a failed submit) to reset the single-use widget. */
  resetKey: number;
}

export function TurnstileWidget({ onToken, resetKey }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !ref.current) return;
    let active = true;
    loadScript()
      .then(() => {
        if (!active || !ref.current || widgetId.current) return;
        const t = api();
        if (!t) return;
        widgetId.current = t.render(ref.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: "dark",
          callback: (token: string) => onToken(token),
          "expired-callback": () => onToken(""),
          "error-callback": () => onToken(""),
        });
      })
      .catch(() => {
        // Script blocked/offline: leave dormant. The server gate decides whether
        // a missing token is fatal (only when the secret is configured).
      });
    return () => {
      active = false;
      const t = api();
      if (t && widgetId.current) {
        try {
          t.remove(widgetId.current);
        } catch {
          /* widget already gone */
        }
        widgetId.current = null;
      }
    };
  }, [onToken]);

  // Single-use token: reset the widget when the parent bumps resetKey.
  useEffect(() => {
    if (resetKey === 0) return;
    const t = api();
    if (t && widgetId.current) {
      t.reset(widgetId.current);
      onToken("");
    }
  }, [resetKey, onToken]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={ref} />;
}

