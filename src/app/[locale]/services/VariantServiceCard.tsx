"use client";

// Variant picker card (2026-07-20 storefront redesign): collapses sibling SKUs
// (dev-hour blocks, script-build sizes, website tiers) into ONE card with a
// segmented picker. The picker only selects WHICH existing SKU id the CTA adds
// to the basket — pricing, member discount and checkout semantics are exactly
// the plain ServiceCard's, per SKU. Money math mirrors ServiceCard: EUR SSR
// baseline, viewer currency after mount, member rate on checkout SKUs only.

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ShoppingCart, Clock } from "lucide-react";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { useTranslations } from "next-intl";
import { getGuarantee, GUARANTEE_PARAMS } from "@/lib/service-guarantees";
import { localizedPath } from "@/lib/member-navigation";
import { useCurrency } from "@/providers/CurrencyProvider";
import { isTier1Currency } from "@/i18n/config";
import { formatMinorUnits, localizedAddonMinor } from "@/lib/pricing-matrix";
import { memberRate } from "@/lib/cart-pricing";
import { storefrontMeta } from "@/lib/service-catalog";
import { SpotlightCard } from "@/components/vendor/react-bits/SpotlightCard";
import { MotifHeader, type Service, type MemberTier } from "./ServiceCard";
import type { VariantGroup } from "./storefront-presentation";
import { GLASS_CARD } from "./glass";

interface VariantServiceCardProps {
  group: VariantGroup;
  /** slug -> live Service row (absent slugs render as disabled options). */
  services: ReadonlyMap<string, Service>;
  locale: string;
  cart: Record<string, number>;
  memberTier: MemberTier | null;
  onAddToBasket: (service: Service) => void;
}

export function VariantServiceCard({
  group,
  services,
  locale,
  cart,
  memberTier,
  onAddToBasket,
}: VariantServiceCardProps) {
  const { currency } = useCurrency();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const ccy = mounted ? (isTier1Currency(currency) ? currency : "AED") : "EUR";

  const firstAvailable = group.options.find((o) => services.has(o.slug))?.slug ?? group.defaultSlug;
  const [selectedSlug, setSelectedSlug] = useState(
    services.has(group.defaultSlug) ? group.defaultSlug : firstAvailable,
  );
  const selected = services.get(selectedSlug) ?? null;

  const tRoot = useTranslations();
  const meta = selected ? storefrontMeta(selected.slug) : null;
  // Member rate only on checkout SKUs (mirrors ServiceCard) — a book SKU's
  // discount would be enforced nowhere. Today every variant slug is
  // cta:"checkout" (asserted in storefront-presentation.test.ts).
  const isCheckout = meta?.cta !== "book";
  const rate = isCheckout && memberTier ? memberRate(memberTier.slug, memberTier.isLifetime) : 0;
  const fullMinor = selected ? localizedAddonMinor(selected.price, ccy) : 0;
  const displayMinor = rate > 0 ? Math.round(fullMinor * (1 - rate)) : fullMinor;
  const guarantee = selected ? getGuarantee(selected.slug) : null;
  const sla = guarantee?.sla ?? null;
  const deliveryText = sla ? (/\d/.test(sla) && /day/i.test(sla) ? `Ships in ${sla}` : sla) : null;
  // See ServiceCard: only keyed entries render, so no untranslated legacy
  // string reaches a non-English buyer.
  const guaranteeText = guarantee?.guaranteeKey
    ? tRoot(guarantee.guaranteeKey, GUARANTEE_PARAMS)
    : null;
  const inCart = selected ? Boolean(cart[selected.id]) : false;

  const pdpHref = selected ? localizedPath(locale, `/store/${selected.slug}`) : null;

  return (
    <SpotlightCard spotlightColor="transparent" className={`${GLASS_CARD} h-full`}>
      <MotifHeader sceneKey={group.key} />

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 min-h-[2.6em] font-display text-[15px] font-semibold leading-snug text-foreground">
          {group.title}
        </h3>
        <p className="mt-1.5 line-clamp-3 min-h-[3.75em] text-[13px] leading-relaxed text-muted-foreground">
          {group.outcome}
        </p>

        <div className="mt-3">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {group.pickerLabel}
          </span>
          {/* Toggle buttons, not role="radio": radio semantics promise
              arrow-key selection this picker does not implement. */}
          <div role="group" aria-label={group.pickerLabel} className="mt-1.5 flex flex-wrap gap-1.5">
            {group.options.map((o) => {
              const available = services.has(o.slug);
              const active = o.slug === selectedSlug;
              return (
                <button
                  key={o.slug}
                  type="button"
                  aria-pressed={active}
                  disabled={!available}
                  onClick={() => setSelectedSlug(o.slug)}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-40 ${
                    active
                      ? "border-accent bg-accent text-accent-foreground"
                      : "border-[var(--border-strong)] text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
          {group.note && <p className="mt-1.5 text-[11px] text-muted-foreground">{group.note}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
            <span>Details:</span>
            {group.options.map((option) =>
              services.has(option.slug) ? (
                <Link
                  key={option.slug}
                  href={localizedPath(locale, `/store/${option.slug}`)}
                  className="underline decoration-border underline-offset-2 transition-colors hover:text-foreground"
                >
                  {option.label}
                </Link>
              ) : null,
            )}
          </div>
        </div>

        <div className="mt-2 flex min-h-[1.1em] items-center gap-1.5 text-[11px] text-muted-foreground">
          {deliveryText && (
            <>
              <Clock className="h-3 w-3 shrink-0" />
              {deliveryText}
            </>
          )}
        </div>

        {guaranteeText && (
          <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">
            {guaranteeText}
          </p>
        )}

        <div className="mt-auto pt-3.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-display text-xl font-bold tabular-nums text-foreground">
              {selected ? formatMinorUnits(displayMinor, ccy) : "-"}
            </span>
            {selected && rate > 0 && (
              <span className="text-xs tabular-nums text-muted-foreground line-through">
                {formatMinorUnits(fullMinor, ccy)}
              </span>
            )}
            {/* One-time clarity qualifier (every variant SKU is a single
                fixed charge) — matches ServiceCard + the package cards. */}
            {selected && meta?.priceMode === "fixed" && (
              <span className="text-xs font-medium text-muted-foreground">one-time</span>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-1.5">
            <button
              type="button"
              disabled={!selected}
              onClick={() => selected && onAddToBasket(selected)}
              className="inline-flex items-center justify-center gap-1.5 rounded-[var(--r-ctl)] bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
            >
              {inCart ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
              {inCart ? "In basket" : group.ctaLabel}
            </button>
            {pdpHref && (
              <Link
                href={pdpHref}
                className="inline-flex items-center justify-center gap-1 rounded-[var(--r-ctl)] border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                View service
                <CtaIndicator />
              </Link>
            )}
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

export default VariantServiceCard;

