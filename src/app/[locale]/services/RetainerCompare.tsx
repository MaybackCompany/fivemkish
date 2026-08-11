"use client";

// Monthly Support comparison block (2026-07-20 storefront redesign, copy deck
// section 4): the two locked monthly plans side by side, MAINTAIN vs BUILD
// fence (DECISIONS 2026-07-14 D3). Both plans are cta=book SKUs — no cart
// path, so no member-rate math here (mirrors the pre-redesign card behavior:
// a discounted number would be enforced nowhere).

import { CalendarClock, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { CalBookButton } from "@/components/CalEmbed";
import { localizedPath } from "@/lib/member-navigation";
import { useCurrency } from "@/providers/CurrencyProvider";
import { isTier1Currency } from "@/i18n/config";
import { formatMinorUnits, localizedAddonMinor } from "@/lib/pricing-matrix";
import { SpotlightCard } from "@/components/vendor/react-bits/SpotlightCard";
import { MotifHeader, type Service } from "./ServiceCard";
import { RETAINER_COMPARE, copyOverride } from "./storefront-presentation";
import { GLASS_CARD } from "./glass";

export function RetainerCompare({
  services,
  locale,
}: {
  services: ReadonlyMap<string, Service>;
  locale: string;
}) {
  const { currency } = useCurrency();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const ccy = mounted ? (isTier1Currency(currency) ? currency : "AED") : "EUR";

  const plans = RETAINER_COMPARE.plans
    .map((p) => ({ plan: p, service: services.get(p.slug) ?? null }))
    .filter((x): x is { plan: (typeof RETAINER_COMPARE.plans)[number]; service: Service } =>
      Boolean(x.service),
    );
  if (plans.length === 0) return null;

  return (
    <div>
      <h4 className="mb-4 font-display text-[15px] font-semibold text-foreground">
        {RETAINER_COMPARE.heading}
      </h4>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {plans.map(({ plan, service }) => {
        const override = copyOverride(service.slug);
        const minor = localizedAddonMinor(service.price, ccy);
        return (
          <SpotlightCard key={service.id} spotlightColor="transparent" className={`${GLASS_CARD} h-full`}>
            {/* Image header for parity with the other storefront cards
                (both retainers are category monthly-support). */}
            <MotifHeader sceneKey={service.slug} />
            <div className="flex flex-1 flex-col p-5">
              <h3 className="font-display text-[16px] font-semibold text-foreground">{service.title}</h3>
              <p className="mt-1 flex items-start gap-1.5 text-[12.5px] font-medium text-foreground/85">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />
                {plan.forLine}
              </p>
              <p className="mt-2 line-clamp-3 min-h-[3.75em] text-[13px] leading-relaxed text-muted-foreground">
                {override.outcome ?? service.outcomePromise}
              </p>

              <div className="mt-auto pt-4">
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-2xl font-bold tabular-nums text-foreground">
                    {formatMinorUnits(minor, ccy)}
                  </span>
                  <span className="text-xs font-medium text-muted-foreground">/mo</span>
                </div>
                <div className="mt-3 flex flex-col gap-1.5">
                  <CalBookButton
                    className="inline-flex items-center justify-center gap-1.5 rounded-[var(--r-ctl)] bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    config={{ notes: `Service: ${service.title}` }}
                  >
                    <CalendarClock className="h-4 w-4" />
                    {override.ctaLabel ?? "Book a call"}
                  </CalBookButton>
                  <Link
                    href={localizedPath(locale, `/store/${service.slug}`)}
                    className="inline-flex items-center justify-center gap-1 rounded-[var(--r-ctl)] border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    View plan
                    <CtaIndicator />
                  </Link>
                </div>
              </div>
            </div>
          </SpotlightCard>
        );
      })}
      </div>
    </div>
  );
}

export default RetainerCompare;

