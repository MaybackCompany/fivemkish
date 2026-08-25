"use client";

// Shelf storefront card (2026-07-20 store+services merge — kokonutui
// carousel-cards adaptation, docs/plans/STORE-SERVICES-MERGE-PLAN.md).
// Fields are exactly the locked 2026-07-12 set: name, one-line outcome,
// price, delivery estimate, "View service", optional category chip + "Most
// popular" label, and ONE CTA (checkout add-to-basket, or book-a-call for
// variable-scope/recurring SKUs). The 2026-07-13 inline "More details"
// accordion was retired with the shelf layout — the full spec lives on the
// canonical /store/[slug] detail page (locked route), one click away.
// Integrity bans (DECISIONS 2026-07-20): no rating slot, no urgency chips.
//
// Money math is UNCHANGED from the audited pre-merge card: EUR is the SSR
// baseline (matches the EUR JSON-LD + crawler-canonical currency), re-priced
// to the viewer's currency only after mount (no hydration mismatch); member
// rate applies to checkout SKUs only (book/monthly route to Cal with no cart,
// so a discounted number would be enforced nowhere).

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ShoppingCart, Clock, CalendarClock } from "@/components/icons";
import { OperatorAvatars } from "@/components/OperatorAvatars";
import type { ServiceOperator } from "@/lib/service-operators";
import { CtaIndicator } from "@/components/landing-v2/icons";
import { CalBookButton } from "@/components/CalEmbed";
import { useTranslations } from "next-intl";
import { getGuarantee, GUARANTEE_PARAMS } from "@/lib/service-guarantees";
import { XRAY_SLUG } from "@/lib/xray-slots";
import { localizedPath } from "@/lib/member-navigation";
import { useCurrency } from "@/providers/CurrencyProvider";
import { isTier1Currency } from "@/i18n/config";
import { formatMinorUnits, localizedAddonMinor } from "@/lib/pricing-matrix";
import { memberRate } from "@/lib/cart-pricing";
import { storefrontMeta, type PriceMode } from "@/lib/service-catalog";
import { sceneFor } from "./service-scenes";
import { SpotlightCard } from "@/components/vendor/react-bits/SpotlightCard";
import { copyOverride } from "./storefront-presentation";
import { GLASS_CARD } from "./glass";

export interface Service {
  id: string;
  slug: string;
  title: string;
  description: string;
  price: number;
  pathTag: string | null;
  outcomePromise: string;
  deliveryChannel: "ticket" | "discord" | "email" | "instant";
  ticketInstructions: string;
  membershipRequired?: boolean;
  purchased: boolean;
}

// Signed-in member tier, threaded from /api/services for card-level member
// pricing. Null for guests and logged-in non-members.
export interface MemberTier {
  slug: string;
  isLifetime: boolean;
}

function formatPrice(mode: PriceMode, amount: string): string {
  if (mode === "from") return `From ${amount}`;
  if (mode === "monthly") return `${amount}/mo`;
  if (mode === "hourly") return `${amount}/hr`;
  return amount;
}

/** Blueprint header (owner-approved 2026-07-22, Codex approach): an authored
 * inline-SVG "service blueprint" scene for `sceneKey` (service slug /
 * variant-group key / package slug), in one shared brand-blue technical
 * language. No photos/screenshots/stock/icons — each scene depicts the
 * service's outcome; the shared frame keeps every card a family. The SVG is
 * decorative, so the wrapper is aria-hidden. */
export function MotifHeader({
  sceneKey,
  heightClass = "h-[132px]",
}: {
  sceneKey: string;
  heightClass?: string;
}) {
  return (
    <div
      aria-hidden
      className={`relative ${heightClass} overflow-hidden rounded-t-2xl border-b border-[var(--border)] bg-[var(--surface-2)] [&_svg]:block [&_svg]:h-full [&_svg]:w-full`}
      dangerouslySetInnerHTML={{ __html: sceneFor(sceneKey) }}
    />
  );
}

/** Human delivery header for the qualification-first catalog. It uses only
 * verified operator identities already assigned to each service. */
export function ServiceTeamHeader({
  operators,
  note = "Scope confirmed before payment",
  className = "min-h-[116px]",
}: {
  operators: ServiceOperator[];
  note?: string;
  className?: string;
}) {
  const names = operators
    .map((operator) => (operator.id === "team" ? "Quasar team" : operator.name))
    .join(" · ");

  return (
    <div
      aria-label="Service delivery team"
      className={`relative flex flex-col justify-between overflow-hidden rounded-t-2xl border-b border-[var(--border)] bg-[color-mix(in_oklab,var(--accent)_7%,var(--card))] p-4 ${className}`}
    >
      <div aria-hidden className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[color-mix(in_oklab,var(--accent)_12%,transparent)] blur-2xl" />
      <div className="relative flex items-center justify-between gap-3">
        <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.12em] text-accent">
          Specialist-led delivery
        </span>
        <span className="text-[9px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">FiveMCoach</span>
      </div>
      <div className="relative mt-4 flex min-w-0 items-center gap-3">
        <OperatorAvatars operators={operators} size={36} ringClass="ring-[var(--card)]" label={false} />
        <div className="min-w-0">
          <p className="truncate text-[12px] font-semibold text-foreground">{names}</p>
          <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-muted-foreground">{note}</p>
        </div>
      </div>
    </div>
  );
}

export function ServiceCard({
  service,
  locale,
  inCart,
  memberTier,
  onAddToBasket,
}: {
  service: Service;
  locale: string;
  inCart: boolean;
  memberTier: MemberTier | null;
  onAddToBasket: () => void;
}) {
  const { currency } = useCurrency();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const ccy = mounted ? (isTier1Currency(currency) ? currency : "AED") : "EUR";
  // Root namespace: guaranteeKey is a full dotted path so the lib owns the
  // location of the string and consumers never hardcode a namespace.
  const tRoot = useTranslations();
  const meta = storefrontMeta(service.slug);
  const guarantee = getGuarantee(service.slug);

  const isCheckout = meta?.cta !== "book";
  const rate = isCheckout && memberTier ? memberRate(memberTier.slug, memberTier.isLifetime) : 0;
  const fullMinor = localizedAddonMinor(service.price, ccy);
  const displayMinor = rate > 0 ? Math.round(fullMinor * (1 - rate)) : fullMinor;
  const priceMode: PriceMode = meta?.priceMode ?? "fixed";
  const priceText = formatPrice(priceMode, formatMinorUnits(displayMinor, ccy));
  // Day-based delivery windows ("3-5 days") read as "Ships in X"; everything
  // else (kickoff SLAs, "Roadmap within 24h") renders verbatim so we never
  // print "Ships in 48 hours to kickoff".
  const sla = guarantee?.sla ?? null;
  const deliveryText = sla ? (/\d/.test(sla) && /day/i.test(sla) ? `Ships in ${sla}` : sla) : null;
  // Only entries carrying a message key render their guarantee. The legacy
  // hardcoded English strings stay invisible on purpose: surfacing all 20 at
  // once would ship untranslated copy to four locales in one commit. Each
  // service appears here the day someone translates it.
  const guaranteeText = guarantee?.guaranteeKey
    ? tRoot(guarantee.guaranteeKey, GUARANTEE_PARAMS)
    : null;

  // The X-Ray's canonical surface is its own page, not the catalogue PDP: the
  // PDP canonicals to /server-xray (cannibalisation fix, 2026-08-09). Linking
  // the card straight there fixes the orphan AND stops routing readers and
  // crawlers through a URL that disclaims itself.
  const pdpHref =
    service.slug === XRAY_SLUG
      ? localizedPath(locale, "/server-xray")
      : localizedPath(locale, `/store/${service.slug}`);
  const override = copyOverride(service.slug);

  return (
    <SpotlightCard spotlightColor="transparent" className={`${GLASS_CARD} h-full`}>
      <Link href={pdpHref} aria-label={`View ${service.title}`} className="rounded-t-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <MotifHeader sceneKey={service.slug} />
      </Link>
      {meta?.featured && (
        <span className="absolute right-3 top-3 z-[2] rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-accent-foreground">
          Most popular
        </span>
      )}

      <div className="flex flex-1 flex-col p-4">
        {/* Reserved line heights keep every card in a row the SAME height
            (aligned price + buttons). Title clamps at 2 lines; the outcome
            one-liner (copy deck override when present) reserves 3. */}
        <h3 className="line-clamp-2 min-h-[2.6em] font-display text-[15px] font-semibold leading-snug text-foreground">
          <Link href={pdpHref} className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            {service.title}
          </Link>
        </h3>

        <p className="mt-1.5 line-clamp-3 min-h-[3.75em] text-[13px] leading-relaxed text-muted-foreground">
          {override.outcome ?? service.outcomePromise}
        </p>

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
            <span className="font-display text-xl font-bold tabular-nums text-foreground">{priceText}</span>
            {rate > 0 && (
              <span className="text-xs tabular-nums text-muted-foreground line-through">
                {formatMinorUnits(fullMinor, ccy)}
              </span>
            )}
            {/* Clarity qualifier: fixed prices are a single one-time charge —
                disambiguates them from the /mo retainers on the same page
                (no number change, mirrors the package cards' "one-time"). */}
            {priceMode === "fixed" && (
              <span className="text-xs font-medium text-muted-foreground">one-time</span>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-1.5">
            {meta?.cta === "book" ? (
              <CalBookButton
                className="inline-flex items-center justify-center gap-1.5 rounded-[var(--r-ctl)] bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                config={{ notes: `Service: ${service.title}` }}
              >
                <CalendarClock className="h-4 w-4" />
                {override.ctaLabel ?? "Book a call"}
              </CalBookButton>
            ) : (
              <button
                type="button"
                onClick={onAddToBasket}
                className="inline-flex items-center justify-center gap-1.5 rounded-[var(--r-ctl)] bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {inCart ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
                {inCart ? "In basket" : service.purchased ? "Buy again" : (override.ctaLabel ?? "Add to basket")}
              </button>
            )}
            <Link
              href={pdpHref}
              className="inline-flex items-center justify-center gap-1 rounded-[var(--r-ctl)] border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              View service
              <CtaIndicator />
            </Link>
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

export default ServiceCard;
