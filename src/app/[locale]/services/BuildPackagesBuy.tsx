"use client";

// Featured Done-for-you package row (2026-07-13 catalog merge). The 3 outcome
// packages sit at the TOP of the unified /services catalog as the premium
// ANCHOR products (Good-Better-Best; Custom €2990 is the price anchor). The old
// 4th "Build your own" tile was removed — the à-la-carte product grid now sits
// directly below on the same page, so a self-select entry point is redundant.
// Each card is a uniform qualification card with an expand-in-place "What's
// included" accordion. Payment remains available only after qualification.

import { useEffect, useState } from "react";
import { Check, ChevronDown, Plus } from "@/components/icons";
import { useCurrency } from "@/providers/CurrencyProvider";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import type { ServiceOperator } from "@/lib/service-operators";
import { SpotlightCard } from "@/components/vendor/react-bits/SpotlightCard";
import { GLASS_CARD, GLASS_CARD_FEATURED } from "./glass";
import { ServiceTeamHeader } from "./ServiceCard";

type PkgCurrency = "EUR" | "USD" | "GBP" | "AED";
const SUPPORTED: readonly PkgCurrency[] = ["EUR", "USD", "GBP", "AED"];

export interface BuildPackageView {
  slug: string;
  hours: number;
  name: string;
  /** Eyebrow label, e.g. "Get live" (HourPackage.outcome). */
  outcomeLabel: string;
  /** Short "best for" one-liner (compact card). */
  bestFor: string;
  /** One-sentence result (compact card, under the best-for line). */
  result: string;
  /** Short delivery estimate, e.g. "Live in 10-14 days". */
  delivery: string;
  /** Copy-deck CTA label, e.g. "Build my server". */
  ctaLabel: string;
  /** 4-6 concrete inclusions, revealed in the expand-in-place accordion. */
  whatsIncluded: string[];
  minors: Record<PkgCurrency, number>;
  /** Honest EUR value anchor (stackTotalEur — same numbers as /pricing), only
   * set when it exceeds the package price. DECISIONS 2026-07-20 Q5. */
  anchorEur?: number;
  operators: ServiceOperator[];
  featured?: boolean;
}

export function BuildPackagesBuy({
  packages,
  selectedSlugs,
  onToggle,
}: {
  packages: BuildPackageView[];
  selectedSlugs: ReadonlySet<string>;
  onToggle: (slug: string) => void;
}) {
  const { currency } = useCurrency();
  // EUR is the SSR baseline (matches the EUR Product JSON-LD); re-price to the
  // viewer's currency only AFTER mount to avoid a hydration mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const ccy: PkgCurrency =
    mounted && SUPPORTED.includes(currency as PkgCurrency) ? (currency as PkgCurrency) : "EUR";

  const [openSlug, setOpenSlug] = useState<string | null>(null);

  return (
    // items-start: each card sizes to its OWN content, so expanding one card's
    // accordion grows only that card — the two collapsed siblings keep their
    // baseline height instead of stretching into empty panels (the reported bug).
    <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {packages.map((p) => {
        const minor = p.minors[ccy] ?? p.minors.EUR;
        const serviceSlug = `server-build-${p.slug}`;
        const isSelected = selectedSlugs.has(serviceSlug);
        const isOpen = openSlug === p.slug;
        const panelId = `pkg-${p.slug}-panel`;

        return (
          <SpotlightCard key={p.slug} spotlightColor="transparent" className={p.featured ? GLASS_CARD_FEATURED : GLASS_CARD}>
          <ServiceTeamHeader operators={p.operators} note={p.delivery} className="min-h-[132px]" />
          <article className="flex flex-col p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="co-eyebrow">{p.outcomeLabel}</span>
              {p.featured && (
                <span className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                  Most popular
                </span>
              )}
            </div>
            <h3 className="mt-2 font-display text-xl font-bold text-foreground">{p.name}</h3>
            {/* Fixed 2-line clamp keeps the pre-CTA content the same height across
                all three cards, so the CTAs + accordion triggers stay aligned. */}
            <p className="mt-1.5 line-clamp-2 min-h-[2.6em] text-[13px] font-medium leading-relaxed text-foreground/90">{p.bestFor}</p>

            <div className="mt-4 flex items-baseline gap-1.5">
              <span className="font-display text-3xl font-bold tabular-nums text-foreground">
                {formatMinorUnits(minor, ccy)}
              </span>
              <span className="text-xs font-medium text-muted-foreground">one-time</span>
            </div>
            {/* Value anchor on its own line (2026-07-10 Enterprise-card lock
                phrasing; EUR always — it mirrors /pricing's EUR stack math). */}
            {p.anchorEur !== undefined && (
              <p className="mt-1 text-[12.5px] font-medium text-foreground/80">
                Includes {formatMinorUnits(Math.round(p.anchorEur * 100), "EUR")} of services if bought separately
              </p>
            )}
            <p className="mt-1 text-[13px] text-muted-foreground">{p.delivery}</p>
            <p className="mt-2 line-clamp-2 min-h-[2.6em] text-[13px] leading-relaxed text-foreground/85">{p.result}</p>

            <button
              type="button"
              onClick={() => onToggle(serviceSlug)}
              aria-pressed={isSelected}
              className={`mt-5 inline-flex h-11 items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                isSelected
                  ? "border-accent bg-[var(--accent-ghost)] text-accent"
                  : "border-[var(--border-strong)] bg-[var(--card)] text-foreground hover:border-accent"
              }`}
            >
              {isSelected ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
              {isSelected ? "Added to project" : "Add to project"}
            </button>

            {/* mt-auto pins the expand control to the card bottom so equal-height
                cards in a row keep their accordions aligned. */}
            <button
              type="button"
              onClick={() => setOpenSlug(isOpen ? null : p.slug)}
              aria-expanded={isOpen}
              aria-controls={panelId}
              className="mt-4 flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] px-3.5 py-2.5 text-left text-[13px] font-semibold text-foreground transition-colors hover:border-[var(--border-strong)]"
            >
              What&apos;s included
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>

            <div
              id={panelId}
              role="region"
              className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                isOpen ? "mt-3 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden">
                <ul className="space-y-2 pb-1">
                  {p.whatsIncluded.map((line) => (
                    <li key={line} className="flex items-start gap-2 text-[13px] leading-relaxed text-muted-foreground">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 border-t border-[var(--border)] pt-3 text-[12px]">
                  <button
                    type="button"
                    onClick={() => onToggle(serviceSlug)}
                    className="min-h-11 font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring underline-offset-4"
                  >
                    {isSelected ? "Remove from project" : `Add ${p.name}`}
                  </button>
                </div>
              </div>
            </div>
          </article>
          </SpotlightCard>
        );
      })}
    </div>
  );
}

export default BuildPackagesBuy;
