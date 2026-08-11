"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { TrackChooser } from "@/components/dashboard/TrackChooser";
import type { UserPath } from "@/lib/user-path";

/**
 * Account-side path switcher. Self-fetches the saved track so the account page
 * stays a thin shell, and reuses the same TrackChooser as the dashboard so the
 * "switch anytime, both tracks" behavior is identical in both places.
 */
export function AccountPathSwitcher() {
  const locale = useLocale();
  const [path, setPath] = useState<UserPath | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/user/path")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { selectedPath?: UserPath | null } | null) => {
        if (!cancelled) setPath(d?.selectedPath ?? null);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!loaded) return null;

  return (
    <section className="rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5">
      <header className="mb-4 border-b border-border pb-4">
        <h2 className="font-display text-sm font-semibold">Your learning track</h2>
        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
          Switch between running a server and writing scripts anytime.
        </p>
      </header>
      <TrackChooser locale={locale} selectedPath={path} />
    </section>
  );
}

