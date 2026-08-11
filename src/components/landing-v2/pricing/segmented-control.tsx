"use client";

import * as React from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/lib/use-prefers-reduced-motion";

/* ---------------------------------------------------------------------------
   Segmented control with a sliding, colour-shifting pill.

   The pill is a single element shared across options via Motion's `layoutId`,
   so switching options animates it from the old position to the new one rather
   than cross-fading two pills.

   Its fill is --fc-select (an ice surface), deliberately NOT --fc-accent: the
   electric fill is reserved for the CTA, so a selected toggle never competes
   with the one button we want pressed. The accent still shows up here as the
   pill's ring and glow, and those follow the audience hue — so the control
   slides AND shifts colour without borrowing the action colour.

   Roles: `tablist` when it swaps panels (needs aria-controls), `group` of
   toggle buttons when it only changes a value. Passed in by the caller.
--------------------------------------------------------------------------- */

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  /** Rendered before the label. Gray unless the segment is active. */
  icon?: React.ComponentType<{ className?: string }>;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  ariaLabel,
  role = "group",
  idPrefix,
  className,
}: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (next: T) => void;
  size?: "sm" | "md";
  ariaLabel: string;
  role?: "group" | "tablist";
  idPrefix?: string;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const isTabs = role === "tablist";
  const refs = React.useRef(new Map<T, HTMLButtonElement>());

  const move = (dir: 1 | -1) => {
    const i = options.findIndex((o) => o.value === value);
    const next = options[(i + dir + options.length) % options.length];
    onChange(next.value);
    refs.current.get(next.value)?.focus();
  };

  return (
    <div
      role={role}
      aria-label={ariaLabel}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          move(1);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          move(-1);
        }
      }}
      className={cn(
        // Full-width with equal halves on mobile: two long labels overflow a
        // 375px viewport at auto width, and equal halves are more symmetric.
        "flex w-full items-center rounded-full border border-[var(--fc-border)]",
        "bg-[var(--fc-track)] p-1 shadow-[inset_0_1px_0_var(--fc-hairline)] sm:inline-flex sm:w-auto",
        className
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            ref={(node) => {
              if (node) refs.current.set(option.value, node);
              else refs.current.delete(option.value);
            }}
            type="button"
            role={isTabs ? "tab" : undefined}
            id={isTabs && idPrefix ? `${idPrefix}-tab-${option.value}` : undefined}
            aria-controls={
              isTabs && idPrefix ? `${idPrefix}-panel-${option.value}` : undefined
            }
            aria-selected={isTabs ? active : undefined}
            aria-pressed={isTabs ? undefined : active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative inline-flex flex-1 items-center justify-center gap-2 rounded-full sm:flex-initial sm:shrink-0",
              "font-semibold outline-none transition-colors duration-[var(--fc-dur-micro)] ease-out",
              "focus-visible:ring-2 focus-visible:ring-[var(--fc-accent)] focus-visible:ring-offset-2",
              "focus-visible:ring-offset-[var(--fc-canvas)]",
              size === "md"
                ? "min-h-12 px-3 text-[14px] sm:px-6 sm:text-[15px]"
                : "min-h-11 px-3 text-[13px] sm:px-4 sm:text-[13.5px]",
              active
                ? "text-[var(--fc-select-ink)]"
                : "text-[var(--fc-text-tertiary)] hover:text-[var(--fc-text-primary)]"
            )}
          >
            {active ? (
              <motion.span
                layoutId={`${idPrefix ?? ariaLabel}-pill`}
                aria-hidden
                className="absolute inset-0 rounded-full bg-[var(--fc-select)]"
                style={{
                  boxShadow:
                    "inset 0 0 0 1px var(--fc-select-ring), var(--fc-select-glow)",
                }}
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 420, damping: 34 }
                }
              />
            ) : null}
            {Icon ? (
              <Icon
                className={cn(
                  "relative z-10 size-4 shrink-0",
                  active ? "text-[var(--fc-select-ink)]" : "text-[var(--fc-text-tertiary)]"
                )}
              />
            ) : null}
            <span className="relative z-10 whitespace-nowrap">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

