import type { ReactElement } from "react";

interface BuildCardProps {
  /** Enterprise-only link to the private custom-build configurator (with key). */
  href: string;
}

/**
 * Enterprise-only "Build your custom package" entry — links into the private
 * configurator. Extracted from DashboardClient so the shell stays lean; only
 * rendered when the viewer has an enterprise build link.
 */
export function BuildCard({ href }: BuildCardProps): ReactElement {
  return (
    <a
      href={href}
      className="dc-build-card"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "16px 20px",
        borderRadius: 14,
        border: "1px solid var(--border)",
        background: "var(--surface)",
        textDecoration: "none",
        transition: "border-color 180ms ease",
      }}
    >
      <span
        aria-hidden
        style={{
          flex: "none",
          display: "grid",
          placeItems: "center",
          width: 40,
          height: 40,
          borderRadius: 10,
          background: "var(--accent-soft)",
          color: "var(--accent)",
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <path d="M17.5 14v7M14 17.5h7" />
        </svg>
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ display: "block", color: "var(--text)", fontSize: 15 }}>
          Build your custom package
        </strong>
        <span style={{ color: "var(--muted)", fontSize: 13 }}>
          Configure your server à la carte, scripts, branding, website and maintenance, with an
          instant estimate.
        </span>
      </span>
      <span style={{ flex: "none", color: "var(--accent)", fontSize: 13, fontWeight: 600, whiteSpace: "nowrap" }}>
        Open configurator &rarr;
      </span>
    </a>
  );
}

