"use client";

import { ArrowRight, Gauge } from "lucide-react";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import { localizedPath } from "@/lib/member-navigation";
import { trackEvent } from "@/lib/analytics";

// Post-purchase LTV strip: exactly ONE powerup cross-sell card on the success
// page (no carousel). Links to the product checkout route; the charge price
// is resolved server-side, this label is the catalog USD price.

const OFFER = {
  slug: "server-growth-audit",
  title: "Server Growth Audit",
  outcome:
    "A written review of your config, economy, and retention with a prioritized action plan.",
  priceCents: 7900,
  currency: "USD",
} as const;

export interface SuccessCrossSellProps {
  locale: string;
}

export function SuccessCrossSell({ locale }: SuccessCrossSellProps) {
  const priceLabel = formatMinorUnits(OFFER.priceCents, OFFER.currency);
  return (
    <div className="mt-4 rounded-[var(--r-lg)] border border-border bg-card p-5 text-left">
      <div className="flex items-start gap-3">
        <span className="co-tile mt-0.5" aria-hidden="true">
          <Gauge strokeWidth={2.25} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[14px] font-bold text-foreground">
            Power up: {OFFER.title}
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
            {OFFER.outcome}
          </p>
          <a
            href={localizedPath(
              locale,
              `/checkout?productId=${encodeURIComponent(OFFER.slug)}`,
            )}
            onClick={() =>
              trackEvent("success_crosssell_click", {
                mechanic: "success_crosssell",
                productSlug: OFFER.slug,
              })
            }
            className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-accent transition-colors hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded"
          >
            Add it for {priceLabel}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}

