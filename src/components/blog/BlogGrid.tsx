import type { ReactNode } from "react";

interface BlogGridRowProps {
  children: ReactNode;
  className?: string;
  flush?: boolean;
}

/**
 * The narrow ruled rails and centered content cell used by Tailark's Grid 2
 * blog compositions. Keeping the frame shared prevents archive pages from
 * drifting back to a separate card language.
 */
export function BlogGridRow({ children, className = "", flush = false }: BlogGridRowProps) {
  return (
    <div className={`blog-grid2-row ${className}`.trim()} data-flush={flush ? "true" : undefined}>
      <span className="blog-grid2-row__rail" aria-hidden="true" />
      <div className="blog-grid2-row__cell">{children}</div>
      <span className="blog-grid2-row__rail" aria-hidden="true" />
    </div>
  );
}
