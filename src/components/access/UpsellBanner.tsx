import Link from "next/link";
import { ArrowRight, GraduationCap, TrendingUp } from "@/components/icons";
import { localePathPrefix } from "@/i18n/config";

/**
 * Shared upsell banner for locked modules (Phase-2 access UI).
 *
 * Two variants, mapping to the two locked-visible offers from the locked
 * product decisions (decision 4):
 *  - "discount": shown to no-membership viewers — SCHOOL15 takes 15% off the
 *    first monthly or annual Membership/VIP invoice.
 *  - "upgrade": shown to existing members on a higher-tier module — "upgrade to
 *    the next tier by paying only the difference".
 *
 * Single accent = electric blue (the token literally named `--accent` resolves
 * to #0091FF). No saturated colors, no real orange. Static markup only — safe
 * to render from a server component.
 */
export interface UpsellBannerProps {
  variant: "discount" | "upgrade";
  /** For "upgrade": the next tier to sell, e.g. "Elite". Ignored for discount. */
  tierLabel?: string;
  locale?: string;
}

export function UpsellBanner({ variant, tierLabel, locale = "en" }: UpsellBannerProps) {
  const base = localePathPrefix(locale);
  if (variant === "upgrade") {
    const next = tierLabel?.trim() || "the next tier";
    return (
      <div className="flex flex-col gap-3 rounded-[var(--r-card)] border border-accent/30 bg-[var(--accent-tint)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--r-ctl)] bg-accent/15 text-accent">
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-foreground">
              Upgrade to {next}
            </p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
              You only pay the difference from your current plan. Keep
              everything you have today.
            </p>
          </div>
        </div>
        <Link
          href={`${base}/checkout?tier=${tierToSlug(tierLabel)}&billing=yearly`}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-[var(--r-ctl)] bg-accent px-4 text-[13px] font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Upgrade
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  // variant === "discount"
  return (
    <div className="flex flex-col gap-3 rounded-[var(--r-card)] border border-accent/30 bg-[var(--accent-tint)] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--r-ctl)] bg-accent/15 text-accent">
          <GraduationCap className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-sm font-semibold text-foreground">
            15% off your first Membership or VIP invoice
          </p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
            Use SCHOOL15 on monthly or annual billing. We verify the offer and
            show the discount before payment.
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-col gap-2">
        <Link
          href={`${base}/checkout?tier=pro&billing=yearly&promo=SCHOOL15&source=school`}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[var(--r-ctl)] bg-accent px-4 text-[13px] font-semibold text-accent-foreground transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Claim 15% off
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <Link href={`${base}/blog`} className="inline-flex min-h-9 items-center justify-center text-[12px] font-semibold text-muted-foreground hover:text-foreground">
          Read free guides
        </Link>
      </div>
    </div>
  );
}

/** Map a human tier label to the checkout slug the pricing flow expects. */
function tierToSlug(tierLabel: string | undefined): string {
  switch ((tierLabel ?? "").trim().toLowerCase()) {
    case "builder":
      return "pro";
    case "elite":
      return "elite";
    case "enterprise":
      return "enterprise";
    default:
      return "elite";
  }
}
