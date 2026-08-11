"use client";

import { useCallback, useState } from "react";
import { CalendarClock, Loader2 } from "lucide-react";

interface UndoCancelBannerProps {
  endDateLabel: string;
  onUndone: () => void;
}

/**
 * Persistent banner shown while a cancellation is pending. Not dismissible:
 * it only leaves the page when the member undoes the cancel (fade to 0,
 * then removed from the flow on transitionend; no height animation).
 */
export function UndoCancelBanner({ endDateLabel, onUndone }: UndoCancelBannerProps) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(false);

  const handleUndo = useCallback(async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/cancel/undo", { method: "POST" });
      if (!res.ok) {
        const data: unknown = await res.json().catch(() => null);
        const message =
          typeof data === "object" && data !== null && "error" in data
            ? String((data as { error: unknown }).error)
            : "Could not undo the cancellation. Please try again.";
        throw new Error(message);
      }
      const reduceMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduceMotion) {
        setGone(true);
        onUndone();
      } else {
        setLeaving(true);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not undo the cancellation. Please try again.",
      );
      setSubmitting(false);
    }
  }, [onUndone]);

  if (gone) return null;

  return (
    <div
      role="status"
      onTransitionEnd={(event) => {
        if (leaving && event.propertyName === "opacity") {
          setGone(true);
          onUndone();
        }
      }}
      className={`rounded-xl border border-warning/30 bg-warning/5 p-4 transition-opacity duration-200 motion-reduce:transition-none ${
        leaving ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <CalendarClock className="h-4 w-4 shrink-0 text-warning" aria-hidden />
        <p className="min-w-0 flex-1 text-sm text-foreground">
          <span className="font-semibold">Your plan ends on {endDateLabel}.</span>{" "}
          <span className="text-muted-foreground">
            You keep full access until then.
          </span>
        </p>
        <button
          type="button"
          onClick={handleUndo}
          disabled={submitting || leaving}
          className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin" aria-hidden />
              Undoing...
            </>
          ) : (
            "Undo cancellation"
          )}
        </button>
      </div>
      {error && (
        <p className="mt-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

