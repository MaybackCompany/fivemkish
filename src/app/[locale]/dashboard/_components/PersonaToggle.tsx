"use client";

import { useCallback, useTransition } from "react";
import { PERSONA_OPTIONS, type UserPath } from "@/lib/user-path";

interface PersonaToggleProps {
  /** Current persona; falls back to "developer" framing when null. */
  selectedPath: UserPath | null;
  /** Lifts the new persona to the parent's client state — the instant, no-refresh swap. */
  onChange: (path: UserPath) => void;
}

/**
 * Compact segmented Server-owner | Developer control. On click it updates the
 * lifted client persona state immediately (instant, no page refresh, no
 * frozen hero) and fires PUT /api/user/path in the background to persist the
 * choice — that request never blocks the UI. On failure it reverts both the
 * lifted state and the local optimistic pill.
 *
 * The selected pill reads from the `selectedPath` prop (so it stays in sync
 * with the parent's persona state); the control is only disabled for the
 * in-flight request itself, never the rest of the dashboard.
 */
export function PersonaToggle({ selectedPath, onChange }: PersonaToggleProps) {
  const [isPending, startTransition] = useTransition();
  // Optimistic selection — defaults to "developer" (the canonical fallback)
  // so the control always has an active pill, matching normalizePath.
  const active = selectedPath ?? "developer";

  const onSelect = useCallback(
    (value: UserPath) => {
      if (value === active || isPending) return;
      const previous = active;
      onChange(value);
      startTransition(async () => {
        try {
          const res = await fetch("/api/user/path", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path: value }),
          });
          if (!res.ok) {
            onChange(previous);
          }
        } catch {
          onChange(previous);
        }
      });
    },
    [active, isPending, onChange],
  );

  return (
    <div
      role="group"
      aria-label="Choose your path"
      data-pending={isPending ? "" : undefined}
      className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-2)] p-0.5"
    >
      {PERSONA_OPTIONS.map((option) => {
        const isActive = option.value === active;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onSelect(option.value)}
            disabled={isPending}
            aria-pressed={isActive}
            className={
              isActive
                ? "inline-flex h-7 items-center rounded-full bg-accent px-3 text-xs font-semibold text-accent-foreground transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none disabled:cursor-default"
                : "inline-flex h-7 items-center rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none disabled:cursor-default disabled:opacity-60"
            }
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

