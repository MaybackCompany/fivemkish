"use client";

import Link from "next/link";
import { PlayCircle, BookOpen, Wrench, CalendarDays } from "lucide-react";
import { localizedPath } from "@/lib/member-navigation";
import { CARD_STYLE } from "./cardStyles";

// Sidebar "GO TO" quick-nav — the whop pill row. A compact orientation shortcut
// that mirrors the top navbar's destinations for one-tap reach on the dashboard.

interface GoToNavProps {
  locale: string;
}

interface GoToItem {
  label: string;
  href: string;
  icon: typeof PlayCircle;
}

export function GoToNav({ locale }: GoToNavProps) {
  const items: GoToItem[] = [
    { label: "Courses", href: localizedPath(locale, "/classroom"), icon: PlayCircle },
    { label: "Guides", href: localizedPath(locale, "/school/guides"), icon: BookOpen },
    { label: "Tools", href: localizedPath(locale, "/toolkit"), icon: Wrench },
    { label: "Calendar", href: localizedPath(locale, "/calendar"), icon: CalendarDays },
  ];

  return (
    <div style={{ ...CARD_STYLE, display: "flex", flexDirection: "column", gap: 12, padding: "18px 20px" }}>
      <span
        className="dc-mono"
        style={{
          fontSize: 11,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "var(--faint)",
        }}
      >
        Go to
      </span>
      <div className="dc-goto">
        {items.map((it) => (
          <Link key={it.label} href={it.href} className="dc-goto-item">
            <it.icon size={13} aria-hidden />
            <span>{it.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

