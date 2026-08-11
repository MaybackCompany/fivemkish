import { Lock } from "lucide-react";

const PAYMENT_BADGES = [
  { name: "Stripe", href: "https://stripe.com", src: "/logos/socials/stripe.svg" },
  { name: "PayPal", href: "https://paypal.com", src: "/logos/socials/paypal.svg" },
] as const;

/**
 * Minimal footer for authenticated member pages (dashboard shell).
 * Carries only the bottom-bar trust strip from SiteFooter:
 * copyright, Secure Stripe checkout, payment badges, legal disclaimer.
 *
 * Do NOT import or modify SiteFooter — this component is self-contained.
 */
export function MemberFooter() {
  return (
    <footer className="border-t border-border font-sans text-muted-foreground">
      <div className="mx-auto max-w-[1200px] px-6 py-5">
        <div className="flex flex-col gap-4 text-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logos/quasar-store-mini2.webp"
              alt=""
              width={16}
              height={16}
              className="h-4 w-4 opacity-60"
            />
            <span suppressHydrationWarning>
              &copy; {new Date().getFullYear()} KGA TECH FZ LLC &middot; Built by FiveM operators
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3 w-3 text-[var(--brand)]" strokeWidth={2} aria-hidden="true" />
              Secure Stripe checkout
            </span>
            {PAYMENT_BADGES.map((badge) => (
              <a
                key={badge.name}
                href={badge.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 transition-colors duration-200 hover:text-foreground"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={badge.src}
                  alt=""
                  width={14}
                  height={14}
                  className="h-3.5 w-3.5 opacity-75 invert"
                />
                <span>{badge.name}</span>
              </a>
            ))}
            <span>Not affiliated with Rockstar Games or Cfx.re</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

