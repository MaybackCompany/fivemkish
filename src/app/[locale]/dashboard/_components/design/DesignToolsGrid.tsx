"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import type { PublicTool } from "@/lib/tools-config";
import { ToolIcon } from "@/components/tools/ToolIcon";
import { localizedHref } from "../helpers";

interface DesignToolsGridProps {
  locale: string;
  /** Pre-fetched tools for the viewer's resolved persona audience. */
  tools: PublicTool[];
}

// At most 4 in the 2-up grid; the rest live behind "See all".
const GRID_LIMIT = 4;

/** A DOWNLOAD points at its asset (same tab); everything else is its external url. */
function toolHref(tool: PublicTool): { href: string; external: boolean } {
  if (tool.kind === "DOWNLOAD" && tool.downloadUrl) {
    return { href: tool.downloadUrl, external: false };
  }
  return { href: tool.url, external: true };
}

const ARROW_GLYPH = (
  <svg
    width="13"
    height="13"
    viewBox="0 0 24 24"
    fill="none"
    stroke="var(--faint)"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M7 17 17 7M8 7h9v9" />
  </svg>
);

function ToolCard({ tool }: { tool: PublicTool }): ReactElement {
  const { href, external } = toolHref(tool);

  return (
    <a
      href={href}
      {...(external
        ? { target: "_blank", rel: "noopener noreferrer" }
        : tool.kind === "DOWNLOAD"
          ? { download: "" }
          : {})}
      className="dc-tool"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: 16,
        padding: 18,
        display: "flex",
        gap: 15,
        alignItems: "flex-start",
        boxShadow: "var(--shadow)",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 46,
          height: 46,
          borderRadius: 12,
          background: "var(--surface-2)",
          border: "1px solid var(--border)",
          display: "grid",
          placeItems: "center",
          color: "var(--accent-2)",
          flexShrink: 0,
        }}
      >
        <ToolIcon
          iconKey={tool.iconKey}
          name={tool.name}
          url={tool.url}
          className="h-[22px] w-[22px]"
          onDark
        />
      </span>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: 15, fontWeight: 600 }}>{tool.name}</span>
          {ARROW_GLYPH}
        </div>
        <div
          style={{
            fontSize: 12.5,
            color: "var(--muted)",
            marginTop: 5,
            lineHeight: 1.5,
          }}
        >
          {tool.description}
        </div>
      </div>
    </a>
  );
}

/**
 * "Tools for you" — the 2-up tools grid. The parent fetches the curated tools
 * for the viewer's persona audience server-side (so it re-derives on a persona
 * refresh). Each card uses a real brand logo via ToolIcon. "See all" goes to
 * the full toolkit. Renders nothing when there are no tools for the audience.
 */
export function DesignToolsGrid({
  locale,
  tools,
}: DesignToolsGridProps): ReactElement | null {
  if (tools.length === 0) return null;

  const shown = tools.slice(0, GRID_LIMIT);

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          margin: "0 2px 14px",
        }}
      >
        <span
          className="dc-mono"
          style={{
            fontSize: 11,
            letterSpacing: "0",
            textTransform: "uppercase",
            color: "var(--faint)",
          }}
        >
          Tools for you
        </span>
        <Link
          href={localizedHref(locale, "/toolkit")}
          style={{
            fontSize: 12.5,
            fontWeight: 600,
            color: "var(--accent)",
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
          }}
        >
          See all
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>
      </div>
      <div className="dc-tools-grid">
        {shown.map((tool) => (
          <ToolCard key={tool.id} tool={tool} />
        ))}
      </div>
    </div>
  );
}

