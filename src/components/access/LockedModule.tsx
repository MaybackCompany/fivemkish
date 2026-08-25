import type { ReactNode } from "react";
import { GraduationCap } from "@/components/icons";
import { FiveMCoachLogo } from "@/components/brand/FiveMCoachLogo";

/**
 * Shared "locked-visible" wrapper for gated modules (Phase-2 access UI).
 *
 * Locked-visible is the product rule: a non-entitled viewer is NEVER redirected
 * to a wall — the module still renders, but blurred and non-interactive behind
 * a lock overlay carrying an upsell CTA. Entitled viewers get the children
 * rendered plainly with zero overhead.
 *
 * The blurred preview is wrapped in an inert layer (aria-hidden + pointer-events
 * off + tab traps removed via `inert`) so keyboard and screen-reader users land
 * directly on the unlock overlay instead of tabbing through a teased-but-dead UI.
 *
 * Static markup only — safe to render from a server component.
 */
export interface LockedModuleProps {
  /** When true, render the locked overlay; when false, render children plainly. */
  locked: boolean;
  /** Short title for the lock overlay, e.g. "The Library is a member feature". */
  title: string;
  /** The real module UI. Rendered plainly when unlocked, blurred when locked. */
  children: ReactNode;
  /** Optional upsell CTA (typically an <UpsellBanner />) shown in the overlay. */
  upsell?: ReactNode;
}

export function LockedModule({
  locked,
  title,
  children,
  upsell,
}: LockedModuleProps) {
  if (!locked) return <>{children}</>;

  return (
    <div className="relative isolate">
      {/* Teased preview: dimmed + blurred, inert so it can't be focused or read.
          React 19 types `inert` as a native boolean prop — it removes the whole
          subtree from tab order AND the accessibility tree. */}
      <div
        inert
        className="pointer-events-none select-none opacity-40 blur-[3px] saturate-[0.6]"
      >
        {children}
      </div>

      {/* Unlock overlay — the only interactive layer when locked. */}
      <div className="absolute inset-0 z-10 flex items-start justify-center px-4 py-10 sm:py-16">
        <div className="w-full max-w-md rounded-[var(--r-card)] border border-[var(--border-strong)] bg-card/95 p-5 text-center shadow-[var(--shadow-lift)] backdrop-blur-md sm:p-6">
          <div className="mx-auto flex w-fit items-center gap-2.5">
            <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-xl border border-white/10 bg-black">
              <FiveMCoachLogo className="h-8 w-8" variant="mark" />
            </span>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/35 bg-sky-400/10 text-sky-500 dark:text-sky-300">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <h2 className="mt-4 font-display text-lg font-semibold leading-snug text-foreground">
            {title}
          </h2>
          {upsell && <div className="mt-4 text-left">{upsell}</div>}
        </div>
      </div>
    </div>
  );
}
