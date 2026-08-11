import type { CSSProperties, ReactNode } from "react";

interface DcSurfaceProps {
  /** The design body to render inside the scoped surface. */
  children: ReactNode;
  /** Extra classes appended after `dc-surface`. */
  className?: string;
  /** Inline style overrides merged onto the surface root. */
  style?: CSSProperties;
}

/**
 * DcSurface — the scoped root for the Claude Design reskin of the
 * dashboard, community, and calendar routes.
 *
 * Renders a `.dc-surface` <div> that:
 *  - activates the scoped token layer in src/styles/dc-surface.css
 *    (children resolve `--bg`, `--text`, `--accent`, … to the DESIGN
 *    palette; nothing leaks outside this subtree),
 *  - follows the app's existing dark/light toggle (the tokens key off
 *    the same `data-theme` signal the ThemeProvider sets on <html>),
 *  - paints its own background/text and switches to the Geist font.
 *
 * It is meant to sit BELOW the app's real <Navbar/>: pages keep the
 * Navbar and wrap only their body content in <DcSurface>.
 *
 *   <Navbar />
 *   <DcSurface>
 *     {/* design body *\/}
 *   </DcSurface>
 */
export function DcSurface({ children, className, style }: DcSurfaceProps) {
  return (
    <div
      className={className ? `dc-surface ${className}` : "dc-surface"}
      style={{
        minHeight: "100vh",
        background: "var(--bg)",
        color: "var(--text)",
        fontFamily: "var(--font-geist), ui-sans-serif, system-ui, sans-serif",
        paddingBottom: "4rem",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export default DcSurface;

