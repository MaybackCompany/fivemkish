import Link from "next/link";

import { FiveMCoachLogo } from "@/components/brand/FiveMCoachLogo";

const LEGAL_LINKS = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refund", label: "Refund policy" },
] as const;

/**
 * Compact footer for retained member catalog surfaces.
 *
 * The dashboard and admin shells remain footerless. This component is only a
 * quiet brand/legal boundary for member pages that already require a footer.
 */
export function MemberFooter() {
  return (
    <footer
      aria-label="Member legal and brand information"
      className="border-t border-border bg-card/60 font-sans text-muted-foreground"
    >
      <div className="mx-auto max-w-[1200px] px-6 py-4">
        <div className="flex flex-col gap-3 text-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <FiveMCoachLogo className="h-6 w-6" decorative variant="mark" />
            <span suppressHydrationWarning>
              &copy; {new Date().getFullYear()} FiveMCoach by KGA TECH FZ LLC
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <nav aria-label="Member legal links" className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {LEGAL_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-sm transition-colors duration-150 hover:text-foreground"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <span>Not affiliated with Rockstar Games or Cfx.re</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
