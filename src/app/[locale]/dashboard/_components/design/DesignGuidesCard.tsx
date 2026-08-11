"use client";

import Link from "next/link";
import type { ReactElement } from "react";
import { BookOpen, Briefcase, Terminal, type LucideIcon } from "lucide-react";
import { SCHOOL_GUIDES } from "@/lib/guides";
import { localizedHref } from "../helpers";

// Guide iconKey (a plain string in the SSOT) -> lucide component. Falls back to
// BookOpen for any unmapped key.
const GUIDE_ICONS: Record<string, LucideIcon> = {
  BookOpen,
  Briefcase,
  Terminal,
};

/**
 * "Member guides" — the deep-dive reference docs, surfaced on the dashboard next
 * to the tools grid. Static list from the guides SSOT (src/lib/guides.ts); every
 * card links to the internal /school/guides page. "See all" opens the guides
 * index. Mirrors DesignToolsGrid's layout so the two read as one system.
 */
export function DesignGuidesCard({ locale }: { locale: string }): ReactElement {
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
          Member guides
        </span>
        <Link
          href={localizedHref(locale, "/school/guides")}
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
        {SCHOOL_GUIDES.map((guide) => {
          const Icon = GUIDE_ICONS[guide.iconKey] ?? BookOpen;
          return (
            <Link
              key={guide.slug}
              href={localizedHref(locale, `/school/guides/${guide.slug}`)}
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
                textDecoration: "none",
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
                <Icon size={22} />
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 600 }}>{guide.title}</div>
                <div
                  style={{
                    fontSize: 12.5,
                    color: "var(--muted)",
                    marginTop: 5,
                    lineHeight: 1.5,
                  }}
                >
                  {guide.blurb}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

