"use client";

import * as React from "react";
import { Slider as SliderPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/* ---------------------------------------------------------------------------
   shadcn-shaped Slider on the Radix primitive already in `radix-ui`.

   Radix supplies the parts we would otherwise get wrong by hand: role="slider"
   with aria-valuemin/max/now, Arrow/Home/End/PageUp keys, pointer capture,
   RTL, and step snapping. We only theme it.

   Themed against the token layer, with the measured margins:
     light — range vs track 3.33:1, thumb ring vs track 3.33:1, ring vs thumb 3.65:1
     dark  — range vs track 5.56:1, thumb vs track 17.38:1
   so the filled portion and the handle both clear WCAG 1.4.11's 3:1 for
   identifying a control and its state.
--------------------------------------------------------------------------- */

export function Slider({
  className,
  trackClassName,
  trackChildren,
  thumbLabel,
  valueText,
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root> & {
  trackClassName?: string;
  /* Rendered inside the Track, after the Range. Anything painted as a sibling
     BEFORE Root disappears: both are positioned, so Root wins on DOM order and
     the track covers it. Inside the Track it lands above the fill and below the
     thumb, which is where stop marks belong. */
  trackChildren?: React.ReactNode;
  /* Radix puts role="slider" on the Thumb and does NOT forward Root's
     aria-label or aria-valuetext to it — verified in the rendered DOM, where
     the thumb came out with valuemin/max/now and no accessible name at all.
     These two props exist so the control is announced as
     "Enterprise scope, Branded" rather than "slider, 1". */
  thumbLabel?: string;
  valueText?: string;
}) {
  /* Dragging is tracked here, not by Radix, because Radix exposes no such
     state — and the liquid transitions have to come off while a pointer is
     driving the handle, or the handle appears to lag behind the finger.
     pointerup is bound to the window: releasing outside the track is normal. */
  const [dragging, setDragging] = React.useState(false);
  React.useEffect(() => {
    if (!dragging) return;
    const stop = () => setDragging(false);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
  }, [dragging]);

  return (
    <SliderPrimitive.Root
      data-fc-dragging={dragging ? "" : undefined}
      onPointerDown={() => setDragging(true)}
      className={cn(
        "fc-slider group/slider relative flex w-full touch-none items-center select-none",
        // Radix listens for pointer events on Root, so Root's box IS the touch
        // target. The 20px thumb is absolutely positioned and does not grow it,
        // so a 6px track with py-1 measured 14px — under WCAG 2.5.8's 24px.
        // py-2.5 puts it at 26px.
        "py-2.5",
        "data-[disabled]:opacity-50",
        className
      )}
      {...props}
    >
      <SliderPrimitive.Track
        className={cn(
          "relative h-1.5 w-full grow overflow-hidden rounded-full",
          "border border-[var(--fc-border-strong)] bg-[var(--fc-track)]",
          trackClassName
        )}
      >
        {/* Brighter at the leading edge, so the fill has a head and a body and
            reads as liquid rather than as a growing rectangle. */}
        <SliderPrimitive.Range
          data-fc-range=""
          className={cn(
            "absolute h-full rounded-full",
            "bg-linear-to-r from-[var(--fc-accent-press)] to-[var(--fc-accent)]",
            "shadow-[0_0_10px_-1px_var(--fc-accent-glow)]"
          )}
        />
        {trackChildren}
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        aria-label={thumbLabel}
        aria-valuetext={valueText}
        className={cn(
          "block size-5 shrink-0 rounded-full bg-[var(--fc-select)]",
          // Opaque ring, not a translucent one: a white handle on a pale track
          // separates by 1.4:1 on luminance alone, so the edge carries it.
          "ring-2 ring-[var(--fc-select-ring)]",
          "shadow-[var(--fc-select-glow)] outline-none",
          "transition-[transform,box-shadow] duration-[var(--fc-dur-micro)] ease-out",
          "hover:scale-110 active:scale-95",
          // A hair of extra glow while it travels sells the momentum.
          "group-data-[fc-dragging]/slider:shadow-[var(--fc-select-glow)]",
          "focus-visible:ring-[3px] focus-visible:ring-[var(--fc-accent)]"
        )}
      />
    </SliderPrimitive.Root>
  );
}

