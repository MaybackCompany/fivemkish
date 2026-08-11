"use client";

import Link from "next/link";
import { GraduationCap, PlayCircle, Store, MessageSquare, Wrench } from "lucide-react";
import { localizedPath } from "@/lib/member-navigation";

// The whop continue-course card footer: one "EXPLORE" row of calm shortcuts into
// the rest of the membership, plus an accent pill for the done-for-you build.
// Route targets reuse the app's canonical member routes (Videos = /classroom).

interface ExploreStripProps {
  locale: string;
  /** Enterprise-only build configurator link (with key); falls back to the public build page. */
  buildLink?: string | null;
}

interface ExploreItem {
  label: string;
  href: string;
  icon: typeof GraduationCap;
}

export function ExploreStrip({ locale, buildLink }: ExploreStripProps) {
  const items: ExploreItem[] = [
    { label: "School", href: localizedPath(locale, "/school"), icon: GraduationCap },
    { label: "Videos", href: localizedPath(locale, "/classroom"), icon: PlayCircle },
    { label: "Store", href: localizedPath(locale, "/services"), icon: Store },
    { label: "1:1 coaching", href: localizedPath(locale, "/services"), icon: MessageSquare },
  ];
  const dfyHref = buildLink || localizedPath(locale, "/services#packages");

  return (
    <div className="dc-explore">
      <span className="dc-explore-label">Explore</span>
      <div className="dc-explore-items">
        {items.map((it) => (
          <Link key={it.label} href={it.href} className="dc-explore-item">
            <it.icon size={14} aria-hidden />
            <span>{it.label}</span>
          </Link>
        ))}
      </div>
      <Link href={dfyHref} className="dc-explore-cta">
        <Wrench size={13} aria-hidden />
        <span>Done-for-you services</span>
      </Link>
    </div>
  );
}

