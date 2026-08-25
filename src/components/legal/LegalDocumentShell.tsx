import type { ReactNode } from "react";
import Link from "next/link";

import { FiveMCoachLogo } from "@/components/brand/FiveMCoachLogo";
import { localizedPath } from "@/lib/member-navigation";

const LEGAL_DOCUMENTS = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refund", label: "Refunds" },
  { href: "/eula", label: "EULA" },
] as const;

interface LegalDocumentShellProps {
  children: ReactNode;
  locale: string;
  summary: string;
  title: string;
  updated: string;
}

export function LegalDocumentShell({
  children,
  locale,
  summary,
  title,
  updated,
}: LegalDocumentShellProps) {
  return (
    <main id="main-content" className="border-b border-border bg-background px-5 pb-24 pt-16 sm:pt-24">
      <header className="mx-auto max-w-5xl text-center">
        <FiveMCoachLogo variant="horizontal" className="mx-auto mb-8 h-11 sm:h-12" />
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          FiveMCoach legal
        </p>
        <h1 className="mx-auto mt-5 max-w-4xl text-balance font-display text-4xl font-medium leading-[1.08] tracking-[-0.04em] text-foreground sm:text-6xl">
          {title}
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-7 text-muted-foreground sm:text-lg">
          {summary}
        </p>
        <p className="mt-4 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Effective date:</span> {updated}
        </p>
      </header>

      <nav aria-label="Legal documents" className="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-2">
        {LEGAL_DOCUMENTS.map((document) => (
          <Link
            key={document.href}
            href={localizedPath(locale, document.href)}
            className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {document.label}
          </Link>
        ))}
      </nav>

      <article className="mx-auto mt-12 max-w-3xl rounded-3xl border border-border bg-card p-7 shadow-xl shadow-black/[0.04] sm:p-10 lg:p-16">
        {children}
      </article>
    </main>
  );
}
