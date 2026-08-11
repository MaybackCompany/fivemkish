"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";

// Non-blank state for /services. Two cases: (a) no services are live yet (the
// owner has not flipped SKUs active in /admin — the launch window), (b) the
// active path filter has no matches but other paths do. Never renders a bare
// line — always offers the Done4U lane + Discord so the page still converts.

import Link from "next/link";
import { PackageOpen, Filter } from "lucide-react";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { localizedPath } from "@/lib/member-navigation";

const DISCORD_URL = DISCORD_INVITE_URL;

export function ServicesEmptyState({
  locale,
  hasAnyServices,
  onResetFilter,
}: {
  locale: string;
  hasAnyServices: boolean;
  onResetFilter: () => void;
}) {
  if (hasAnyServices) {
    // Case (b): filter mismatch — cheap recovery.
    return (
      <div className="flex flex-col items-center gap-4 rounded-[var(--r-card)] border border-[var(--border)] bg-[color-mix(in_oklab,var(--surface)_60%,transparent)] px-6 py-14 text-center">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-[var(--surface-2)] text-muted-foreground">
          <Filter className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="text-sm text-muted-foreground">No services for this path yet.</p>
        <button
          type="button"
          onClick={onResetFilter}
          className="inline-flex items-center gap-1.5 rounded-[var(--r-ctl)] border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-accent"
        >
          Show all paths
          <CtaIndicator />
        </button>
      </div>
    );
  }

  // Case (a): nothing active — launch window.
  return (
    <div className="flex flex-col items-center gap-4 rounded-[var(--r-card)] border border-[var(--border)] bg-[color-mix(in_oklab,var(--surface)_60%,transparent)] px-6 py-16 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--surface-2)] text-accent">
        <PackageOpen className="h-6 w-6" aria-hidden="true" />
      </span>
      <div>
        <h3 className="font-display text-lg font-semibold text-foreground">The service menu is opening soon</h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">
          We are putting the finishing touches on the à-la-carte menu. Need something now? Have us build it for you, or ask in Discord.
        </p>
      </div>
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <Link
          href={`${localizedPath(locale, "/services")}#packages`}
          className="co-cta inline-flex h-11 items-center gap-1.5 px-5 text-sm"
        >
          See our packages
          <CtaIndicator />
        </Link>
        <a
          href={DISCORD_URL}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline"
        >
          Ask in Discord
        </a>
      </div>
    </div>
  );
}

export default ServicesEmptyState;

