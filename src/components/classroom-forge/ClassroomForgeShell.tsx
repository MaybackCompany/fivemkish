"use client";

import type { ReactNode } from "react";
import { Navbar } from "@/components/Navbar";
import { MemberFooter } from "@/components/MemberFooter";

interface ClassroomForgeShellProps {
  children: ReactNode;
  /**
   * `catalog` (default): a normal scrolling browse/library page. Floating pill
   * `Navbar` + `MemberFooter`, matching every other member surface.
   *
   * `player`: the fixed-height lesson workspace. Flush solid `Navbar` (its CSS
   * reserves 56px), full-height content, no footer.
   */
  variant?: "catalog" | "player";
}

/**
 * App-shell for the reskinned classroom (Classroom Forge). Unlike the legacy
 * `ClassroomShell`, this deliberately does NOT wrap content in the `.lv2-root`
 * token scope — the new classroom is meant to read as NATIVE to the site, so it
 * inherits the app's own brand tokens (`--background`, `--orange` = brand blue,
 * Geist / Space Grotesk) rather than the old classroom's dark-blue Jakarta
 * reskin. `data-surface="app"` scopes the app-surface token layer, same as the
 * dashboard.
 */
export function ClassroomForgeShell({ children, variant = "catalog" }: ClassroomForgeShellProps) {
  if (variant === "player") {
    return (
      <div
        data-surface="app"
        className="fcm-member-scope member-shell min-h-dvh bg-background text-foreground"
      >
        <Navbar flush spacerClassName="h-[56px]" pillMaxWidthClassName="max-w-none" />
        {/* Fixed-height workspace: fills the viewport minus the 56px flush nav.
            The lesson workspace inside manages its own grid + internal scroll. */}
        <div className="h-[calc(100dvh-56px)] overflow-hidden">{children}</div>
      </div>
    );
  }
  return (
    <div
      data-surface="app"
      className="fcm-member-scope member-shell flex min-h-dvh flex-col bg-background text-foreground"
    >
      <Navbar />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <MemberFooter />
    </div>
  );
}
