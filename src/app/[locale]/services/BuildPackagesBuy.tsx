"use client";

import { DISCORD_INVITE_URL } from "@/lib/brand";

// Featured Done-for-you package row (2026-07-13 catalog merge). The 3 outcome
// packages sit at the TOP of the unified /services catalog as the premium
// ANCHOR products (Good-Better-Best; Custom €2990 is the price anchor). The old
// 4th "Build your own" tile was removed — the à-la-carte product grid now sits
// directly below on the same page, so a self-select entry point is redundant.
// Each card is a uniform product card with an expand-in-place "What's included"
// accordion. The Buy CTA links to the EXISTING enterprise checkout
// (/checkout?tier=enterprise&hours=N) — same live Stripe Price IDs.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { Check, ChevronDown } from "lucide-react";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { useCurrency } from "@/providers/CurrencyProvider";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import { localizedPath } from "@/lib/member-navigation";
import { OperatorAvatars } from "@/components/OperatorAvatars";
import { CalBookButton } from "@/components/CalEmbed";
import type { ServiceOperator } from "@/lib/service-operators";
import { SpotlightCard } from "@/components/vendor/react-bits/SpotlightCard";
import { GLASS_CARD, GLASS_CARD_FEATURED } from "./glass";

const DISCORD_SERVICES_INVITE = DISCORD_INVITE_URL;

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

export function BuildPackagesBuy({ packages }: { packages: BuildPackageView[] }) {
  const locale = useLocale();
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
        const href = localizedPath(locale, `/checkout?tier=enterprise&hours=${p.hours}&source=services_catalog`);
        const isOpen = openSlug === p.slug;
        const panelId = `pkg-${p.slug}-panel`;

        return (
          <SpotlightCard key={p.slug} spotlightColor="transparent" className={p.featured ? GLASS_CARD_FEATURED : GLASS_CARD}>
          {/* No header graphic on packages (owner 2026-07-22): the anchor cards
              stay text-only — operator avatars + value anchor + delivery window.
              Blueprint scenes live on the individual service cards only. */}
          <article className="flex flex-col p-6">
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

            <div className="mt-3">
              <OperatorAvatars operators={p.operators} ringClass="ring-[var(--surface)]" />
            </div>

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

            <Link href={href} className="co-cta mt-5 inline-flex h-11 items-center justify-center gap-1.5 px-5 text-sm">
              {p.ctaLabel}
              <CtaIndicator />
            </Link>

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
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--border)] pt-3 text-[12px]">
                  <CalBookButton
                    className="font-semibold text-accent hover:underline underline-offset-4"
                    config={{ notes: `Questions about ${p.name}` }}
                  >
                    Questions? Book a call
                  </CalBookButton>
                  <a
                    href={DISCORD_SERVICES_INVITE}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-muted-foreground hover:text-foreground"
                  >
                    Join our Discord
                  </a>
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

