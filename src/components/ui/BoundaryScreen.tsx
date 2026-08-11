import type { ReactNode } from "react";

// Full-viewport shell for route loading + error boundaries. Paints the themed
// canvas (pure-black dark / cream light) with a soft brand-blue glow so these
// states fill the screen and never cut off to a black void below the content.
export function BoundaryScreen({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="relative grid min-h-[100dvh] place-items-center overflow-hidden bg-background px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[42%] h-[42vh] w-[70vw] max-w-3xl -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/15 blur-[120px]"
      />
      <div className="relative w-full">{children}</div>
    </div>
  );
}

export default BoundaryScreen;

