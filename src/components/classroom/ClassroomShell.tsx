"use client";

import type { ReactNode } from "react";
import { Navbar } from "@/components/Navbar";

interface ClassroomShellProps {
  children: ReactNode;
  /**
   * `catalog` (default) is a normal scrolling browse page and uses the standard
   * floating pill Navbar — matching every other member surface (store, tools,
   * community). `player` is the fixed-height lesson view whose CSS reserves 56px
   * for a solid flush bar (a floating pill collided with the player toolbar,
   * build171→172).
   */
  variant?: "catalog" | "player";
}

/**
 * App-shell wrapper for the redesigned classroom. Renders the SAME member
 * `Navbar` as the rest of the app so navigation never changes identity between
 * sections (previously this rendered the marketing `LandingNav`, which swapped
 * the member tabs for marketing links and pointed the logo at the landing page).
 *
 * The Navbar renders OUTSIDE the `.lv2-root` token scope on purpose: inside it,
 * `--background` / `--orange` (brand blue) / `--font-sans` are remapped to the
 * dark classroom palette, and the nav would stop matching the rest of the member
 * area. The `.lv2-root` scope wraps only the page content below.
 */
export function ClassroomShell({ children, variant = "catalog" }: ClassroomShellProps) {
  if (variant === "player") {
    return (
      <>
        <Navbar flush spacerClassName="h-[56px]" pillMaxWidthClassName="max-w-none" />
        {/* `cls-root--app` cancels the base `.cls-root` min-height:100vh: the flush
            nav now sits outside this scope (its 56px spacer is above), so the
            player must not stack another 100vh or the page overflows by 56px.
            `.cls-player` already sizes itself to calc(100dvh - 56px). */}
        <div className="lv2-root cls-root cls-root--app">{children}</div>
      </>
    );
  }
  return (
    <>
      <Navbar />
      <div className="lv2-root cls-root">{children}</div>
    </>
  );
}

