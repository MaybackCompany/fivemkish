"use client";

import { useState } from "react";
import { ArrowRight, Check, TrendingUp } from "@/components/icons";
import { type MemberUpgradeOffer } from "@/lib/store-bundles";
import { publicOfferLabelForLegacyPlanLabel } from "@/lib/offer-pages";

interface StoreMemberUpgradeProps {
  offer: MemberUpgradeOffer;
  /** Stored or public display name of the tier being offered. */
  nextTierName: string;
  /** Stored or public display name of the member's current tier. */
  currentTierName: string;
  /** Active billing interval, used for copy. */
  interval: "monthly" | "quarterly" | "yearly";
  /** Top 3 perks of the next tier, for the value list. */
  nextFeatures: string[];
  /** Lifetime members cannot prorate; they use the credited upgrade instead. */
  isLifetime: boolean;
  /** Kept for prop compatibility with the store (not needed for the upgrade). */
  locale: string;
  userPath?: string | null;
  /** Localized (geo-currency) amount the member pays now. */
  payLabel: string;
  /** Localized full sticker price of the next tier (for the strike-through). */
  fullLabel: string;
  /** Localized amount saved vs paying full next-tier price. */
  saveLabel: string;
  /** Whether there is a non-zero saving (drives strike-through + Save badge). */
  showSave: boolean;
}

const SUFFIX: Record<StoreMemberUpgradeProps["interval"], string> = {
  monthly: "/mo",
  quarterly: "/qtr",
  yearly: "/yr",
};

/**
 * Upgrade offer shown to an EXISTING member in place of the public tier grid.
 * They always pay only the price difference to the next tier: subscription
 * members via in-place Stripe proration (/api/billing/tier-upgrade); lifetime
 * members via a server-credited checkout (/api/billing/lifetime-upgrade). Neither
 * is ever charged full price. One offer, one CTA — the densest, highest-intent
 * surface for a member who already owns the system.
 *
 * (Replaced the old "pay the difference within 14 days, else 20% off via
 * checkout" design: the late-discount deep-link `offer=member20` was never read
 * by checkout and no such coupon existed, so it showed a discount the member was
 * never actually charged — a shown-not-charged bug — and it perversely rewarded
 * waiting. Proration/credit already gives them what they paid, at any time.)
 */
export function StoreMemberUpgrade({
  offer,
  nextTierName,
  currentTierName,
  interval,
  nextFeatures,
  isLifetime,
  payLabel,
  fullLabel,
  saveLabel,
  showSave,
}: StoreMemberUpgradeProps) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const suffix = SUFFIX[interval] ?? "";
  const nextTierLabel = publicOfferLabelForLegacyPlanLabel(nextTierName);
  const currentTierLabel = publicOfferLabelForLegacyPlanLabel(currentTierName);

  // Subscription members upgrade in place with prorated difference. Lifetime
  // members have no sub to prorate, so they take the server-credited checkout.
  const canProrate = !isLifetime;

  const prorationUpgrade = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/billing/tier-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetTierSlug: offer.nextSlug }),
      });
      const data = (await res.json().catch(() => ({}))) as { success?: boolean };
      if (res.ok && data.success) setDone(true);
    } finally {
      setBusy(false);
    }
  };

  const lifetimeUpgrade = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/billing/lifetime-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: offer.nextSlug }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        granted?: boolean;
      };
      if (res.ok && data.url) window.location.href = data.url;
      else if (res.ok && data.granted) setDone(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="member-upgrade">
      <div className="overflow-hidden rounded-[var(--r-card)] border border-accent/30 bg-[var(--accent-tint)] p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-accent" aria-hidden="true" />
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
            Member upgrade
          </span>
        </div>

        <div className="mt-3 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h2
              id="member-upgrade"
              className="font-display text-xl font-semibold leading-tight text-foreground sm:text-[22px]"
            >
              Move up to {nextTierLabel} for just the difference
            </h2>
            <p className="mt-1.5 max-w-[56ch] text-sm leading-relaxed text-muted-foreground">
              You are on {currentTierLabel}. Upgrade to {nextTierLabel} and pay only
              the gap. Your current plan credits toward it, nothing wasted.
            </p>

            {nextFeatures.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
                {nextFeatures.slice(0, 3).map((f) => (
                  <li
                    key={f}
                    className="flex items-start gap-1.5 text-[13px] text-foreground"
                  >
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Price + CTA block */}
          <div className="shrink-0 rounded-[var(--r-card)] border border-[var(--border-strong)] bg-card p-4 sm:min-w-[230px]">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-[30px] font-bold tabular-nums text-foreground">
                {payLabel}
              </span>
              {showSave && (
                <span className="text-sm tabular-nums text-muted-foreground line-through">
                  {fullLabel}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              You pay only the difference to {nextTierLabel}
              {suffix ? ` ${suffix}` : ""}.
            </p>
            {showSave && (
              <span className="mt-2 inline-flex items-center rounded-full bg-[var(--success-tint)] px-2.5 py-0.5 text-[11px] font-semibold text-success">
                Save {saveLabel}
              </span>
            )}

            {done ? (
              <span className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-[var(--r-ctl)] bg-success/10 px-4 py-2.5 text-sm font-semibold text-success">
                <Check className="h-4 w-4" aria-hidden="true" /> Upgraded
              </span>
            ) : (
              <button
                type="button"
                onClick={canProrate ? prorationUpgrade : lifetimeUpgrade}
                disabled={busy}
                title={
                  canProrate
                    ? "Charged as the prorated difference on your subscription"
                    : "Your lifetime plan credits toward the upgrade"
                }
                className="mt-3 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-[var(--r-ctl)] bg-accent px-5 text-sm font-semibold text-accent-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-accent-hover motion-safe:hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60"
              >
                {busy ? "Upgrading..." : `Upgrade to ${nextTierLabel}`}
                {!busy && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
