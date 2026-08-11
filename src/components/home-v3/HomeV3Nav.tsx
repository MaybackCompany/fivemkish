import Image from "next/image";
import Link from "next/link";
import type { HomeV3Availability } from "./types";
import { XrayOfferCta } from "./XrayOfferCta";

interface HomeV3NavProps {
  ariaLabel: string;
  homeHref: string;
  homeLabel: string;
  links: readonly { href: string; label: string }[];
  ctaLabel: string;
  fullCtaLabel: string;
  availability: HomeV3Availability;
}

export function HomeV3Nav({
  ariaLabel,
  homeHref,
  homeLabel,
  links,
  ctaLabel,
  fullCtaLabel,
  availability,
}: HomeV3NavProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md">
      <nav
        aria-label={ariaLabel}
        className="mx-auto flex min-h-16 max-w-6xl items-center gap-5 px-4 md:px-8"
      >
        <Link href={homeHref} className="shrink-0" aria-label={homeLabel}>
          <Image
            src="/logos/logoazul.webp"
            alt="FiveM Coach"
            width={136}
            height={32}
            className="h-7 w-auto"
            priority
          />
        </Link>
        <div className="ml-auto hidden items-center gap-6 sm:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </div>
        {availability.slotStatus.full ? (
          <Link
            href={availability.checkupHref}
            className="ml-auto inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover sm:ml-2"
          >
            {fullCtaLabel}
          </Link>
        ) : (
          <XrayOfferCta
            href={availability.checkoutHref}
            label={ctaLabel}
            remaining={availability.slotStatus.remaining}
            source="home-v3-nav"
            className="ml-auto inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover sm:ml-2"
          />
        )}
      </nav>
    </header>
  );
}

