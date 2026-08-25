"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check } from "@/components/icons";
import { formatMinorUnits, PRICING, type TierPricing } from "@/lib/pricing-matrix";
import { localePathPrefix, isTier1Currency, isZeroDecimal, type Tier1Currency } from "@/i18n/config";
import { useCurrency } from "@/providers/CurrencyProvider";
import { computeMemberUpgradeOffer, MEMBER_UPGRADE_LATE_DISCOUNT } from "@/lib/store-bundles";
import type { MembershipTierSlug, MembershipBilling } from "@/lib/cart-store";
import { StoreMemberUpgrade } from "./_components/StoreMemberUpgrade";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";

// Memberships inside the store (commerce Phase 2). The surface forks on whether
// the viewer is already a paying member:
//   • free / Starterkit  → the public 3-tier grid (join the system).
//   • existing member     → a single TIME-GATED upgrade offer to the next tier:
//       within 14 days of membership start, pay only the price difference
//       (Stripe proration via /api/billing/tier-upgrade); after 14 days, the
//       next tier at 20% off. The 14-day math lives in store-bundles.ts.
// Enterprise is excluded from the ladder (it sells dev hours, not a tier).
// Server stays the source of money math.

interface Me {
  permissionLevel: number;
  isLifetime: boolean;
}

interface Tier {
  slug: string;
  name: string;
  description: string;
  price: number;
  yearlyPrice: number | null;
  permissionLevel: number;
  features: string[];
}

interface Preview {
  eligible: boolean;
  fromTierName?: string;
  fromTierSlug?: string;
  reason?: string;
  creditMinor?: number;
  payMinor?: number;
  currency?: string;
}

const ORDER = ["pro", "elite", "enterprise"] as const;
type Interval = "monthly" | "quarterly" | "yearly";

interface StoreMembershipsProps {
  locale: string;
  /** Normalized path from /api/me ("server_owner" | "developer"); null when unknown. */
  userPath?: string | null;
  /**
   * Adds a membership line to the shared basket instead of going straight to
   * checkout (docs/DECISIONS.md "Marketplace" basket-scope lock). Optional —
   * only wired for the plain "join a new tier" case; the proration/lifetime-
   * upgrade offers above stay direct-checkout only (they're not a basket-safe
   * "buy a fresh membership" purchase).
   */
  onAddToBasket?: (tierSlug: MembershipTierSlug, billing: MembershipBilling) => void;
}

export function StoreMemberships({ locale, userPath, onAddToBasket }: StoreMembershipsProps) {
  const [me, setMe] = useState<Me | null>(null);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [currentSlug, setCurrentSlug] = useState<string | null>(null);
  const [interval, setInterval] = useState<Interval>("yearly");
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // ISO membership-start timestamp driving the 14-day upgrade window. For a
  // subscription this is the current period start (equals the join date on the
  // first period, where the window matters); for lifetime it is the purchase
  // date. Null until resolved — the offer simply waits.
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const { currency } = useCurrency();

  useEffect(() => {
    let alive = true;
    fetch("/api/billing/tiers?all=true")
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: Tier[]) => {
        if (alive && Array.isArray(rows)) {
          setTiers(
            rows.map((tier) => ({
              ...tier,
              name:
                publicOfferNameForLegacyTier(tier.slug) ??
                publicOfferLabelForLegacyPlanLabel(tier.name),
            })),
          );
        }
      })
      .catch(() => {});

    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then(async (d) => {
        if (!alive || !d) return;
        setMe({ permissionLevel: d.permissionLevel ?? 0, isLifetime: Boolean(d.isLifetime) });
        if (d.isLifetime) {
          const [pv, sub] = await Promise.all([
            fetch("/api/billing/lifetime-upgrade?to=elite")
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null) as Promise<Preview | null>,
            fetch("/api/billing/subscription")
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null),
          ]);
          if (!alive) return;
          setPreview(pv);
          if (pv?.eligible && pv.fromTierSlug) setCurrentSlug(pv.fromTierSlug);
          else if (pv?.reason?.startsWith("Already on")) setCurrentSlug("elite");
          // Lifetime purchase date anchors the 14-day window.
          const purchasedAt = sub?.lifetime?.purchasedAt as string | undefined;
          if (purchasedAt) setStartedAt(purchasedAt);
        } else if ((d.permissionLevel ?? 0) > 0) {
          const sub = await fetch("/api/billing/subscription")
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null);
          if (!alive) return;
          const slug = sub?.subscription?.tier?.slug;
          const iv = sub?.subscription?.interval as Interval | undefined;
          if (slug) setCurrentSlug(slug);
          if (iv) setInterval(iv);
          // Current period start is the join date on the first period, which is
          // the only period where the 14-day window is open.
          const periodStart = sub?.subscription?.currentPeriodStart as string | undefined;
          if (periodStart) setStartedAt(periodStart);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const creditUpgrade = async () => {
    setBusy("elite");
    try {
      const res = await fetch("/api/billing/lifetime-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: "elite" }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) window.location.href = data.url;
      else if (res.ok && data.granted) window.location.reload();
    } finally {
      setBusy(null);
    }
  };

  // Proration upgrade: charge only the difference, applied to the live sub.
  const prorationUpgrade = async (slug: string) => {
    setBusy(slug);
    try {
      const res = await fetch("/api/billing/tier-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetTierSlug: slug }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setDone(slug);
        setCurrentSlug(slug);
      }
    } finally {
      setBusy(null);
    }
  };

  const level = me?.permissionLevel ?? 0;
  const checkoutPath = userPath === "developer" ? "developer" : "server_owner";
  const cards = ORDER.map((s) => tiers.find((t) => t.slug === s)).filter(Boolean) as Tier[];
  const intervalPrice = (t: Tier) =>
    interval === "yearly" ? (t.yearlyPrice ?? t.price * 12) : t.price;
  const intervalSuffix = interval === "yearly" ? "/yr" : "/mo";
  // Localized, Stripe-accurate tier prices from the single-source PRICING matrix
  // (the exact amounts the landing shows and Stripe charges). Display follows the
  // viewer's geo currency; non-tier-1 currencies fall back to USD. The upgrade
  // KIND (difference vs discount) still comes from the USD-based time-window
  // offer above — only the displayed amounts are localized.
  const ccy: Tier1Currency = isTier1Currency(currency) ? currency : "USD";
  const tierMinor = (slug: string, iv: Interval): number => {
    // Cast off the `as const` literal type so the optional quarterly/lifetime
    // rows (absent on some tiers, e.g. archive) are accessible without a union
    // error. Unknown slug or missing row -> 0.
    const row = PRICING[slug as keyof typeof PRICING] as TierPricing | undefined;
    if (!row) return 0;
    const table =
      iv === "yearly" ? row.yearly : iv === "quarterly" ? (row.quarterly ?? row.monthly) : row.monthly;
    return table[ccy];
  };
  const currentTier = cards.find((t) => t.slug === currentSlug) ?? null;

  // Existing member → resolve the next ladder tier and the time-gated offer.
  // Enterprise is never a target (it sells dev hours). The offer is null when
  // already at the top (elite) or the next price has not loaded yet.
  const nextSlug = currentSlug === "pro" ? "elite" : null;
  const nextTier = nextSlug ? cards.find((t) => t.slug === nextSlug) ?? null : null;
  const memberOffer = useMemo(() => {
    if (!currentTier || !nextTier) return null;
    return computeMemberUpgradeOffer({
      currentSlug,
      currentPriceCents: intervalPrice(currentTier),
      nextPriceCents: intervalPrice(nextTier),
      startedAtIso: startedAt,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTier, nextTier, currentSlug, startedAt, interval]);

  if (cards.length === 0) return null;

  // Member fork: replace the public grid with the single upgrade offer when the
  // viewer already pays for a membership and a higher tier exists.
  if (level > 0 && currentTier && nextTier && memberOffer) {
    // Localize the displayed offer amounts from the matrix (the kind/window was
    // already resolved in USD above; only the numbers shown are localized).
    const fullMinor = tierMinor(nextTier.slug, interval);
    // Discount ending: whole units for zero-decimal currencies (HUF), .99 for
    // the rest — matching how the PRICING matrix itself rounds (pppPrice).
    const discountedMinor = fullMinor * (1 - MEMBER_UPGRADE_LATE_DISCOUNT);
    const payMinor =
      memberOffer.kind === "difference"
        ? Math.max(0, fullMinor - tierMinor(currentTier.slug, interval))
        : isZeroDecimal(ccy)
          ? Math.max(0, Math.round(discountedMinor / 100) * 100)
          : Math.max(0, Math.round(discountedMinor / 100) * 100 - 1);
    const saveMinor = Math.max(0, fullMinor - payMinor);
    return (
      <StoreMemberUpgrade
        offer={memberOffer}
        nextTierName={nextTier.name}
        currentTierName={currentTier.name}
        interval={interval}
        nextFeatures={nextTier.features}
        isLifetime={Boolean(me?.isLifetime)}
        locale={locale}
        userPath={userPath}
        payLabel={formatMinorUnits(payMinor, ccy)}
        fullLabel={formatMinorUnits(fullMinor, ccy)}
        saveLabel={formatMinorUnits(saveMinor, ccy)}
        showSave={saveMinor > 0}
      />
    );
  }

  return (
    <section aria-labelledby="store-memberships">
      <div className="mb-4 text-center">
        <h2 id="store-memberships" className="font-display text-xl font-semibold text-foreground">
          Memberships
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {level > 0
            ? "Your plan and the next step up. Upgrade any time for the difference."
            : "Start with the ongoing system, then stack powerups below."}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((tier) => {
          const isEnterprise = tier.slug === "enterprise";
          const isCurrent = !isEnterprise && tier.slug === currentSlug;
          const isBelowCurrent =
            !isEnterprise && currentTier != null && tier.permissionLevel < currentTier.permissionLevel;
          const canProrate =
            !isEnterprise &&
            level > 0 &&
            !me?.isLifetime &&
            currentTier != null &&
            tier.permissionLevel > currentTier.permissionLevel;
          const delta = canProrate
            ? Math.max(0, tierMinor(tier.slug, interval) - tierMinor(currentTier!.slug, interval))
            : 0;
          const showCredit =
            tier.slug === "elite" && preview?.eligible && preview.payMinor != null && preview.currency;

          return (
            <div
              key={tier.slug}
              className={
                "flex flex-col rounded-2xl border p-5 " +
                (isCurrent ? "border-accent/50 bg-accent/5" : "border-border bg-card")
              }
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-foreground">{tier.name}</h3>
                {isCurrent && (
                  <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-bold text-[var(--orange-text)]">
                    Your plan{me?.isLifetime ? " · lifetime" : ""}
                  </span>
                )}
              </div>

              {/* Price line */}
              <div className="mt-1.5">
                {isEnterprise ? (
                  <span className="text-sm font-medium text-foreground">One-time dev hours</span>
                ) : (
                  <span className="font-display text-2xl font-bold text-foreground">
                    {formatMinorUnits(tierMinor(tier.slug, interval), ccy)}
                    <span className="ms-1 text-xs font-medium text-muted-foreground">
                      {intervalSuffix}
                    </span>
                  </span>
                )}
              </div>

              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{tier.description}</p>

              {tier.features.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {tier.features.slice(0, 3).map((f, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-[12px] text-muted-foreground">
                      <Check className="mt-0.5 h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-auto pt-4">
                {done === tier.slug ? (
                  <span className="flex w-full items-center justify-center gap-1.5 rounded-full bg-success/10 px-4 py-2 text-sm font-semibold text-success">
                    <Check className="h-4 w-4" /> Upgraded
                  </span>
                ) : isEnterprise ? (
                  <Link
                    href={`${localePathPrefix(locale)}/checkout?tier=enterprise&hours=24&source=store`}
                    className="block w-full rounded-full bg-accent px-4 py-2 text-center text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90"
                  >
                    Buy dev hours
                  </Link>
                ) : isCurrent ? (
                  <Link
                    href={`${localePathPrefix(locale)}/account#membership`}
                    className="block w-full rounded-full border border-border px-4 py-2 text-center text-sm font-semibold text-foreground transition-colors hover:bg-secondary/40"
                  >
                    Manage plan
                  </Link>
                ) : isBelowCurrent ? (
                  <span className="flex w-full items-center justify-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm font-medium text-muted-foreground">
                    <Check className="h-3.5 w-3.5" /> Included
                  </span>
                ) : showCredit ? (
                  <>
                    <p className="mb-2 text-xs text-muted-foreground">
                      Your {preview?.fromTierName ? publicOfferLabelForLegacyPlanLabel(preview.fromTierName) : "current plan"} payment (
                      {formatMinorUnits(preview?.creditMinor ?? 0, preview?.currency as string)}) is
                      credited.
                    </p>
                    <button
                      type="button"
                      onClick={creditUpgrade}
                      disabled={busy != null}
                      className="w-full rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90 disabled:opacity-60"
                    >
                      {busy === "elite"
                        ? "Opening checkout..."
                        : `Upgrade for ${formatMinorUnits(preview?.payMinor ?? 0, preview?.currency as string)}`}
                    </button>
                  </>
                ) : canProrate ? (
                  <button
                    type="button"
                    onClick={() => prorationUpgrade(tier.slug)}
                    disabled={busy != null}
                    className="w-full rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90 disabled:opacity-60"
                    title="Charged as the prorated difference on your subscription"
                  >
                    {busy === tier.slug
                      ? "Upgrading..."
                      : delta > 0
                        ? `Upgrade for +${formatMinorUnits(delta, ccy)}${intervalSuffix}`
                        : `Upgrade to ${tier.name}`}
                  </button>
                ) : (
                  <>
                    <Link
                      href={`${localePathPrefix(locale)}/checkout?tier=${tier.slug}&billing=yearly&path=${checkoutPath}&step=1&source=store`}
                      className="block w-full rounded-full bg-accent px-4 py-2 text-center text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90"
                    >
                      Join {tier.name}
                    </Link>
                    {onAddToBasket && (
                      <button
                        type="button"
                        onClick={() =>
                          onAddToBasket(
                            tier.slug as MembershipTierSlug,
                            interval === "quarterly" ? "monthly" : interval,
                          )
                        }
                        className="mt-1.5 block w-full text-center text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        Add to basket instead
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {level > 0 && !me?.isLifetime && (
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          Upgrades are charged as the prorated difference and applied to your current plan
          immediately. Enterprise is dev hours, not an upgrade.
        </p>
      )}
    </section>
  );
}
