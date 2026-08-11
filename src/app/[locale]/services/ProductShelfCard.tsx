"use client";

// Shelf card for store products (guides, courses, audits, bundles) on the
// merged /services storefront (2026-07-20 merge). Same shell + equal-height
// discipline as ServiceCard; presentation helpers (icon, hue, type label,
// bullets) come from the store's product-presentation module so cards and the
// /store/[slug] detail page can never drift. Guides stack (qty stepper, cap
// 20); everything else caps at 1. Owned digital guides can't be re-bought.
// Integrity bans (DECISIONS 2026-07-20): no rating slot, no urgency chips.

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Minus, Plus } from "lucide-react";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { localizedPath } from "@/lib/member-navigation";
import { useCurrency } from "@/providers/CurrencyProvider";
import { isTier1Currency } from "@/i18n/config";
import { formatMinorUnits, localizedAddonMinor } from "@/lib/pricing-matrix";
import {
  descriptionBullets,
  powerUpVisual,
  productCategory,
  TYPE_LABELS,
} from "@/app/[locale]/(marketing)/store/product-presentation";
import { SpotlightCard } from "@/components/vendor/react-bits/SpotlightCard";
import { GLASS_CARD } from "./glass";

export interface ShelfProduct {
  id: string;
  slug: string;
  title: string;
  description: string;
  price: number;
  type: string;
  powerUpCategory: string | null;
  outcomePromise: string;
  isLeadProduct: boolean;
  purchased: boolean;
}

export function ProductShelfCard({
  product,
  locale,
  qty,
  maxQty,
  onAdd,
  onSetQty,
}: {
  product: ShelfProduct;
  locale: string;
  qty: number;
  maxQty: number;
  onAdd: () => void;
  onSetQty: (q: number) => void;
}) {
  const { currency } = useCurrency();
  // Same hydration-safe pattern as ServiceCard: EUR SSR baseline, viewer
  // currency after mount.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const ccy = mounted ? (isTier1Currency(currency) ? currency : "AED") : "EUR";

  const { Icon, hue } = powerUpVisual(product.powerUpCategory, product.type, product.slug);
  const typeLabel = TYPE_LABELS[product.type] ?? "Guide";
  const outcome = product.outcomePromise || descriptionBullets(product.description)[0] || "";
  const owned = product.purchased && productCategory(product.type) === "guides";
  const priceText = formatMinorUnits(localizedAddonMinor(product.price, ccy), ccy);
  const pdpHref = localizedPath(locale, `/store/${product.slug}`);
  const iconTint = hue ? `oklch(0.72 0.12 ${hue} / 0.16)` : "var(--orange-soft)";

  return (
    <SpotlightCard spotlightColor="transparent" className={`${GLASS_CARD} h-full`}>
      <Link href={pdpHref} aria-label={`View ${product.title}`} className="rounded-t-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <div
          aria-hidden
          className="relative flex h-[104px] items-center justify-center overflow-hidden rounded-t-2xl border-b border-[var(--border)] bg-[var(--surface-2)]"
        >
          <span
            className="pointer-events-none absolute inset-[-40%]"
            style={{ background: `radial-gradient(circle at 50% 60%, ${iconTint}, transparent 62%)` }}
          />
          <span className="relative grid h-12 w-12 place-items-center rounded-xl border border-[var(--border)] bg-[color-mix(in_oklab,var(--surface)_85%,transparent)] text-accent">
            <Icon className="h-6 w-6" />
          </span>
        </div>
      </Link>
      {product.isLeadProduct && (
        <span className="absolute right-3 top-3 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-accent-foreground">
          {product.type === "bundle" ? "Best value" : "Most popular"}
        </span>
      )}

      <div className="flex flex-1 flex-col p-4">
        <span className="mb-2 inline-block w-fit rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
          {typeLabel}
        </span>

        <h3 className="line-clamp-2 min-h-[2.6em] font-display text-[15px] font-semibold leading-snug text-foreground">
          <Link href={pdpHref} className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            {product.title}
          </Link>
        </h3>

        <p className="mt-1.5 line-clamp-2 min-h-[2.5em] text-[13px] leading-relaxed text-muted-foreground">{outcome}</p>

        <div className="mt-auto pt-3.5">
          <span className="font-display text-xl font-bold tabular-nums text-foreground">{priceText}</span>

          <div className="mt-3 flex flex-col gap-1.5">
            {owned ? (
              <span className="inline-flex items-center justify-center gap-1.5 rounded-[var(--r-ctl)] bg-[var(--ok-soft,var(--surface-2))] px-3 py-2 text-sm font-medium text-[var(--ok,var(--foreground))]">
                <Check className="h-4 w-4" /> Owned
              </span>
            ) : qty > 0 && maxQty > 1 ? (
              <div className="flex items-center justify-between rounded-[var(--r-ctl)] border border-[var(--border-strong)] px-1.5 py-1">
                <button
                  type="button"
                  aria-label={`Remove one ${product.title}`}
                  onClick={() => onSetQty(qty - 1)}
                  className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-foreground transition-colors duration-200 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="text-[13px] font-semibold tabular-nums text-foreground">{qty} in basket</span>
                <button
                  type="button"
                  aria-label={`Add one ${product.title}`}
                  onClick={() => onSetQty(qty + 1)}
                  className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-foreground transition-colors duration-200 hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onAdd}
                className="inline-flex items-center justify-center gap-1.5 rounded-[var(--r-ctl)] bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {qty > 0 ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {qty > 0 ? "In basket" : "Add to basket"}
              </button>
            )}
            <Link
              href={pdpHref}
              className="inline-flex items-center justify-center gap-1 rounded-[var(--r-ctl)] border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              View details
              <CtaIndicator />
            </Link>
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

export default ProductShelfCard;

