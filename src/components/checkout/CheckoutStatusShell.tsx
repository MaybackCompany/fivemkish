"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { LockKeyhole } from "@/components/icons";
import { useLocale } from "next-intl";

import { FiveMCoachLogo } from "@/components/brand/FiveMCoachLogo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";
import { localizedPath } from "@/lib/member-navigation";

type StatusShellWidth = "sm" | "md" | "lg";

interface CheckoutStatusShellProps {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  surface?: boolean;
  width?: StatusShellWidth;
}

const widthClasses: Record<StatusShellWidth, string> = {
  sm: "max-w-md",
  md: "max-w-xl",
  lg: "max-w-2xl",
};

/**
 * Compact Landing V3 frame for post-checkout verification and status routes.
 * Transaction state and route behavior stay owned by each checkout client.
 */
export function CheckoutStatusShell({
  children,
  className,
  contentClassName,
  surface = false,
  width = "md",
}: CheckoutStatusShellProps) {
  const locale = useLocale();

  return (
    <div
      className={cn(
        "relative isolate flex min-h-dvh flex-col overflow-x-clip bg-[var(--fcm-canvas)] text-[var(--fcm-ink)]",
        className,
      )}
      data-checkout-status-shell="landing-v3"
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-48 border-b border-[var(--fcm-border)] bg-[color-mix(in_oklab,var(--fcm-highlight)_24%,var(--fcm-canvas))] [mask-image:linear-gradient(to_bottom,black,transparent)]"
        aria-hidden="true"
      />

      <header className="relative z-10 border-b border-[var(--fcm-border)] bg-[color-mix(in_oklab,var(--fcm-canvas)_88%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex min-h-16 w-full max-w-[1120px] items-center justify-between gap-4 px-3.5 sm:px-6">
          <Link
            href={localizedPath(locale, "/")}
            aria-label="FiveMCoach home"
            className="inline-flex min-h-11 items-center rounded-md"
          >
            <FiveMCoachLogo priority variant="horizontal" className="h-7 sm:h-8" />
          </Link>

          <div className="flex items-center gap-2">
            <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[var(--fcm-border)] bg-[var(--fcm-surface)] px-3 text-[11px] font-semibold text-[var(--fcm-muted)] shadow-[var(--fcm-shadow-card)]">
              <LockKeyhole className="h-3.5 w-3.5 text-[var(--fcm-accent)]" aria-hidden="true" />
              <span className="hidden min-[340px]:inline">Secure checkout</span>
            </span>
            <ThemeToggle size={44} />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="relative z-[1] flex flex-1 items-center px-3.5 py-8 sm:px-6 sm:py-10"
      >
        <div className={cn("mx-auto w-full", widthClasses[width], contentClassName)}>
          {surface ? (
            <div className="rounded-[var(--fcm-radius-feature)] border border-[var(--fcm-border)] bg-[var(--fcm-surface)] p-6 shadow-[var(--fcm-shadow-preview)] sm:p-8">
              {children}
            </div>
          ) : (
            children
          )}
        </div>
      </main>

      <footer className="relative z-10 border-t border-[var(--fcm-border)] bg-[var(--fcm-canvas)]">
        <div className="mx-auto flex min-h-14 w-full max-w-[1120px] flex-wrap items-center justify-center gap-x-4 gap-y-1 px-3.5 py-3 text-center text-[11px] text-[var(--fcm-subtle)] sm:justify-between sm:px-6">
          <span>FiveMCoach checkout</span>
          <nav aria-label="Checkout legal" className="flex items-center gap-4">
            <Link className="hover:text-[var(--fcm-ink)]" href={localizedPath(locale, "/terms")}>
              Terms
            </Link>
            <Link className="hover:text-[var(--fcm-ink)]" href={localizedPath(locale, "/privacy")}>
              Privacy
            </Link>
            <Link className="hover:text-[var(--fcm-ink)]" href={localizedPath(locale, "/refund")}>
              Refunds
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
