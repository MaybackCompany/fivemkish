"use client";

import * as React from "react";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";

/* ---------------------------------------------------------------------------
   Stepped slider over a small set of labelled stops.

   One component, two jobs: the Enterprise scope (Base / Branded / Custom) and
   the billing period (Monthly / Yearly / Lifetime). Both are ordinal — more
   scope, longer commitment — which is what makes a progress bar the honest
   control here rather than just a nice-looking one.

   step=1 and max=stops.length-1, so the handle snaps and can never land
   between two stops. Radix carries role="slider", aria-valuemin/max/now, the
   arrow/Home/End keys and pointer capture.

   The labels underneath are pointer shortcuts, not extra controls: tabIndex -1
   and aria-hidden, so assistive tech sees exactly one control for the one
   value, and a mouse or thumb can still jump straight to a stop in one tap
   instead of dragging. That is the answer to the usual objection to sliders
   for a 3-option choice — clicking "Lifetime" is one action, same as a tab.
--------------------------------------------------------------------------- */

export interface Stop {
  id: string;
  label: string;
}

export function StopSlider({
  stops,
  index,
  onChange,
  ariaLabel,
  id,
  className,
  badge,
  badgeAtIndex,
}: {
  stops: readonly Stop[];
  index: number;
  onChange: (i: number) => void;
  ariaLabel: string;
  id: string;
  className?: string;
  /** Floats above one stop — used for "Save 2 months" over Yearly. */
  badge?: React.ReactNode;
  badgeAtIndex?: number;
}) {
  const last = stops.length - 1;
  /** Same inset as the tick marks: half a thumb in from each edge. */
  const at = (i: number) => `${(i / last) * 100}%`;

  return (
    <div className={cn("relative", className)}>
      {badge ? (
        /* Always rendered, only faded, so showing and hiding it never reflows
           the slider or the cards below. */
        <div className="relative mb-2.5 h-8">
          <div
            className="absolute right-2.5 left-2.5 top-0"
            aria-hidden={badgeAtIndex === undefined ? undefined : false}
          >
            <div
              style={{ left: at(badgeAtIndex ?? 0) }}
              className="absolute -translate-x-1/2"
            >
              {badge}
            </div>
          </div>
        </div>
      ) : null}

      <Slider
        id={id}
        min={0}
        max={last}
        step={1}
        value={[index]}
        onValueChange={([v]) => onChange(v)}
        thumbLabel={ariaLabel}
        valueText={stops[index].label}
        trackChildren={
          /* Stop marks. Without them the first stop reads as an empty progress
             bar — 0% filled looks like "nothing chosen yet". The ones already
             passed take the fill colour.

             Inset by half the thumb, because Radix parks the thumb at
             `calc(0% + 10px)` to keep it inside the track — marks measured from
             the raw edges sit 10px off the handle at both ends. */
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-2.5 left-2.5"
          >
            {stops.map((stop, i) => (
              <span
                key={stop.id}
                style={{ left: `calc(${at(i)} - 2px)` }}
                className={cn(
                  "absolute top-1/2 size-1 -translate-y-1/2 rounded-full",
                  "transition-colors duration-[var(--fc-dur-micro)]",
                  // Unpassed marks were --fc-border-strong at first: 1.5:1 on
                  // the near-black dark track, so the later stops were
                  // invisible and the control looked like a plain empty bar.
                  i <= index
                    ? "bg-[var(--fc-accent-ink)]/50"
                    : "bg-[var(--fc-text-tertiary)]"
                )}
              />
            ))}
          </span>
        }
      />

      <div className="mt-2.5 flex items-start justify-between gap-1">
        {stops.map((stop, i) => (
          <button
            key={stop.id}
            type="button"
            tabIndex={-1}
            aria-hidden
            onClick={() => onChange(i)}
            className={cn(
              "cursor-pointer text-[12px] font-semibold uppercase tracking-[0.06em]",
              // Padding grows the tap target; the negative margin keeps the
              // row's layout height unchanged so shared bands still fit.
              "-my-1.5 py-1.5",
              "transition-colors duration-[var(--fc-dur-micro)]",
              i === 0 && "text-left",
              i === last && "text-right",
              i === index
                ? "text-[var(--fc-text-primary)]"
                : "text-[var(--fc-text-tertiary)] hover:text-[var(--fc-text-secondary)]"
            )}
          >
            {stop.label}
          </button>
        ))}
      </div>
    </div>
  );
}

