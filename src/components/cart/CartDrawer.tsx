"use client";

// Reusable basket drawer for /store and /services (one shared basket, see
// docs/DECISIONS.md "Marketplace (2026-07-10 evening grill)"). Styled with
// GLOBAL tokens (bg-card / border-border / text-foreground), like
// ProofStatsBand, so it renders correctly inside both the store's DC skin and
// the services checkout-brand skin — never the lv2/dc-scoped classes.

import { useEffect, useRef, type ReactNode } from "react";
import { ShoppingCart, X, Plus, Minus, Gift, Lock, ArrowRight } from "lucide-react";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import type { CartDiscountMethod, SubtotalTier, NextTierProgress } from "@/lib/cart-pricing";
import type { MembershipBilling } from "@/lib/cart-store";
import { trackEvent } from "@/lib/analytics";

export interface CartDrawerLine {
  productId: string;
  slug: string;
  title: string;
  /** Small caption under the title, e.g. "$49.99 · one-time". */
  meta: string;
  /** Localized per-unit price, minor units (already currency-adjusted). */
  priceMinor: number;
  qty: number;
  maxQty: number;
  icon?: ReactNode;
}

/**
 * A raw cart entry whose id no longer resolves against the loaded catalog
 * (deactivated product, or a member-only service after membership lapses so
 * /api/services stops returning it). Rendered as a distinct "no longer
 * available" row with a working Remove control so it doesn't ride ?cart= to
 * checkout invisibly and 400 the whole basket (id itself is not shown — the
 * catalog is what's missing, so there's nothing useful to label it with).
 */
export interface CartDrawerUnavailableLine {
  productId: string;
  qty: number;
}

export interface CartDrawerOrderBump {
  productId: string;
  slug: string;
  title: string;
  subtitle: string;
  priceLabel: string;
}

/**
 * The ONE membership line a basket can hold, priced for display (see
 * src/lib/cart-store.ts MembershipLine + docs/DECISIONS.md "Marketplace"
 * basket-scope lock). Rendered in its OWN section, never folded into the
 * one-time subtotal/discount math — memberships are not discount-eligible
 * and are charged as a separate checkout leg.
 */
export interface CartDrawerMembershipLine {
  planName: string;
  /** "Lifetime · one-time payment" / "per month" / "per year". */
  billingLabel: string;
  priceMinor: number;
  /** Raw billing cadence — drives the "recurring" vs "one-time" eyebrow copy below. */
  billing: MembershipBilling;
}

export interface CartDrawerProps {
  ccy: string;
  source: "store" | "services" | "addons";
  lines: CartDrawerLine[];
  /** Raw cart entries that no longer resolve against the loaded catalog — see CartDrawerUnavailableLine. */
  unavailableLines?: CartDrawerUnavailableLine[];
  membership?: CartDrawerMembershipLine | null;
  onRemoveMembership?: () => void;
  /**
   * Known buyer email (session, or a previously captured guest email) —
   * enables the abandoned-basket ping (POST /api/abandoned-cart, kind:"store")
   * fired once per session when the drawer opens with 2+ items. Omit to skip
   * — the API requires an email, and this drawer has no email-capture UI of
   * its own.
   */
  userEmail?: string | null;
  subtotalMinor: number;
  discountMinor: number;
  discountPct: number;
  totalMinor: number;
  method: CartDiscountMethod;
  tiers: SubtotalTier[];
  progress: NextTierProgress | null;
  orderBump?: CartDrawerOrderBump | null;
  checkoutHref: string;
  emptyCta: { label: string; href?: string };
  onClose: () => void;
  onSetQty: (productId: string, qty: number) => void;
  onAddOrderBump?: (productId: string) => void;
}

const METHOD_LABEL: Record<CartDiscountMethod, string> = {
  volume: "Volume discount",
  member: "Member discount",
  promo: "Promo discount",
  none: "Discount",
};

export function CartDrawer(props: CartDrawerProps) {
  const {
    ccy, source, lines, unavailableLines = [], membership, onRemoveMembership, userEmail, subtotalMinor, discountMinor, discountPct, totalMinor, method,
    tiers, progress: tierProgress, orderBump, checkoutHref, emptyCta, onClose, onSetQty, onAddOrderBump,
  } = props;
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const hasAnything = count > 0 || Boolean(membership) || unavailableLines.length > 0;

  // a11y: modal dialog semantics + Escape-to-close + move focus into the
  // drawer on open. The close button is the first focusable, so focusing it
  // both anchors the screen reader and gives a clear keyboard exit.
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    trackEvent("view_cart", { surface: source, item_count: count, currency: ccy });
    // Fire once per drawer open, not on every line-item re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Abandoned-basket capture (Phase 7): a real cart worth recovering, and we
  // already know how to reach the buyer. Once per session (sessionStorage
  // flag) — the recovery cron drips off the resulting AbandonedCart row.
  useEffect(() => {
    if (!userEmail || count < 2) return;
    const flagKey = "fmc_abandoned_cart_ping";
    try {
      if (sessionStorage.getItem(flagKey)) return;
      sessionStorage.setItem(flagKey, "1");
    } catch {
      // Private mode / storage disabled — skip rather than re-ping every open.
      return;
    }
    fetch("/api/abandoned-cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: userEmail,
        kind: "store",
        cart: lines.map((l) => ({ productId: l.productId, qty: l.qty })),
      }),
    }).catch(() => {
      // Non-blocking — recovery is a bonus, never a UX gate.
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const topTierMin = tiers[tiers.length - 1]?.minMinor ?? 1;
  const progressPct = Math.min(100, Math.round((subtotalMinor / topTierMin) * 100));
  // `progress` is null either because the top volume tier is already reached,
  // OR because the buyer's applied rate (member/promo) already beats every
  // remaining volume tier — those read very differently, so don't caption
  // both as "Top tier unlocked" (see cart-pricing.nextTierProgress).
  const atTopVolumeTier = subtotalMinor >= topTierMin;
  const goalText = tierProgress
    ? `Add ${formatMinorUnits(tierProgress.missingMinor, ccy)} more to unlock ${Math.round(tierProgress.nextRate * 100)}% off`
    : atTopVolumeTier
      ? "Top tier unlocked, max savings!"
      : "Your discount already beats every spend tier.";
  const goalSave = tierProgress ? Math.round(subtotalMinor * (tierProgress.nextRate - discountPct / 100)) : 0;

  function handleSetQty(productId: string, qty: number, current: number) {
    if (qty <= 0) trackEvent("remove_from_cart", { surface: source, product_id: productId, currency: ccy });
    onSetQty(productId, qty);
    void current;
  }

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[3px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your cart"
        className="fixed bottom-0 right-0 top-0 z-[51] flex w-[430px] max-w-[94vw] flex-col border-l border-border bg-background shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border p-5">
          <div className="flex items-center gap-2.5">
            <ShoppingCart className="h-[19px] w-[19px] text-foreground" />
            <span className="text-[16px] font-bold text-foreground">Your cart</span>
            <span className="text-[12px] text-muted-foreground">
              {count} item{count === 1 ? "" : "s"}
              {membership ? " + membership" : ""}
            </span>
          </div>
          <button
            ref={closeRef}
            aria-label="Close cart"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-card text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!hasAnything ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3.5 p-10 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-2xl border border-border bg-card text-muted-foreground">
              <ShoppingCart className="h-7 w-7" />
            </span>
            <div className="text-[15px] font-semibold text-foreground">Your cart is empty</div>
            <div className="max-w-[240px] text-[13px] leading-snug text-muted-foreground">
              Add something and it&apos;ll show up here.
            </div>
            {emptyCta.href ? (
              <a
                href={emptyCta.href}
                className="mt-1 inline-flex h-10 items-center rounded-lg bg-primary px-[18px] text-[13px] font-semibold text-primary-foreground"
              >
                {emptyCta.label}
              </a>
            ) : (
              <button
                onClick={onClose}
                className="mt-1 h-10 rounded-lg bg-primary px-[18px] text-[13px] font-semibold text-primary-foreground"
              >
                {emptyCta.label}
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {membership && (
                <div className="mb-4 rounded-xl border border-accent/30 bg-accent/5 p-3.5">
                  <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-accent">
                    {membership.billing === "lifetime" ? "Membership · one-time" : "Membership · recurring"}
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-foreground">{membership.planName}</div>
                      <div className="mt-0.5 text-[11.5px] text-muted-foreground">{membership.billingLabel}</div>
                      {onRemoveMembership && (
                        <button
                          onClick={onRemoveMembership}
                          className="mt-2 bg-transparent text-[12px] text-muted-foreground hover:text-foreground"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="whitespace-nowrap text-[14px] font-bold text-foreground">
                      {formatMinorUnits(membership.priceMinor, ccy)}
                    </div>
                  </div>
                  <div className="mt-2.5 text-[11px] text-muted-foreground">
                    {count > 0
                      ? "Billed separately as step 2, one charge for the one-time items above, then the membership."
                      : "Checkout is a single step for this membership."}
                  </div>
                </div>
              )}
              {count > 0 && (
                <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  One-time items
                </div>
              )}
              {lines.map((line) => (
                <div key={line.productId} className="flex gap-3 border-b border-border py-3.5">
                  {line.icon && <span className="shrink-0">{line.icon}</span>}
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] font-semibold text-foreground">{line.title}</div>
                    <div className="mt-0.5 text-[11.5px] text-muted-foreground">{line.meta}</div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-1">
                        <button
                          aria-label="Decrease"
                          onClick={() => handleSetQty(line.productId, line.qty - 1, line.qty)}
                          className="grid h-7 w-7 place-items-center rounded-md bg-secondary text-foreground"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[18px] text-center text-[13px] font-bold text-foreground">{line.qty}</span>
                        <button
                          aria-label="Increase"
                          onClick={() => handleSetQty(line.productId, Math.min(line.qty + 1, line.maxQty), line.qty)}
                          className="grid h-7 w-7 place-items-center rounded-md bg-secondary text-foreground"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        onClick={() => handleSetQty(line.productId, 0, line.qty)}
                        className="bg-transparent text-[12px] text-muted-foreground hover:text-foreground"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="whitespace-nowrap text-[14px] font-bold text-foreground">
                    {formatMinorUnits(line.priceMinor * line.qty, ccy)}
                  </div>
                </div>
              ))}

              {unavailableLines.length > 0 && (
                <>
                  <div className="mb-2 mt-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    No longer available
                  </div>
                  {unavailableLines.map((line) => (
                    <div key={line.productId} className="flex items-center justify-between gap-3 border-b border-border py-3.5">
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-semibold text-foreground">Item no longer available</div>
                        <div className="mt-0.5 text-[11.5px] text-muted-foreground">Qty {line.qty} &middot; removed from checkout</div>
                      </div>
                      <button
                        onClick={() => onSetQty(line.productId, 0)}
                        className="shrink-0 bg-transparent text-[12px] text-muted-foreground hover:text-foreground"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </>
              )}

              {orderBump && onAddOrderBump && (
                <div className="mt-4 rounded-xl border border-dashed border-accent/40 bg-accent/5 p-3.5">
                  <div className="text-[10px] uppercase tracking-[0.1em] text-accent">Popular add-on</div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex-1">
                      <div className="text-[13.5px] font-semibold text-foreground">{orderBump.title}</div>
                      <div className="mt-0.5 text-[11.5px] text-muted-foreground">{orderBump.subtitle}</div>
                    </div>
                    <button
                      onClick={() => onAddOrderBump(orderBump.productId)}
                      className="inline-flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3.5 text-[12.5px] font-semibold text-primary-foreground"
                    >
                      + {orderBump.priceLabel}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="border-t border-border bg-card p-5">
              {count > 0 && (
                <>
                  {/* Gamified volume goal — scoped to one-time items, memberships are not discount-eligible */}
                  <div className="mb-3.5 rounded-xl border border-accent/30 bg-accent/5 p-3.5">
                    <div className="mb-3 flex items-center gap-3">
                      <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                        <Gift className="h-[21px] w-[21px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-bold leading-tight text-foreground">{goalText}</div>
                        <div className="mt-0.5 flex items-center gap-2">
                          {tierProgress && goalSave > 0 && (
                            <span className="text-[11.5px] font-bold text-accent">Save {formatMinorUnits(goalSave, ccy)} more</span>
                          )}
                          <span className="text-[11px] text-muted-foreground">
                            {discountPct > 0 ? `${discountPct}% applied` : "No discount yet"}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="mb-2.5 flex gap-1.5">
                      {tiers.map((t) => (
                        <span
                          key={t.minMinor}
                          className={`flex-1 rounded-lg border py-[7px] text-center text-[12px] font-bold ${
                            subtotalMinor >= t.minMinor
                              ? "border-transparent bg-primary text-primary-foreground"
                              : "border-border bg-secondary text-muted-foreground"
                          }`}
                        >
                          {Math.round(t.rate * 100)}%
                        </span>
                      ))}
                    </div>
                    <div className="h-[7px] overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${progressPct}%` }} />
                    </div>
                  </div>

                  <Row label="One-time subtotal" value={formatMinorUnits(subtotalMinor, ccy)} />
                  {discountPct > 0 && (
                    <Row label={`${METHOD_LABEL[method]} · ${discountPct}% off`} value={`-${formatMinorUnits(discountMinor, ccy)}`} accent />
                  )}
                  <div className="my-2.5 flex items-center justify-between text-[16px] font-bold text-foreground">
                    <span>{membership ? "One-time total" : "Total"}</span>
                    <span>{formatMinorUnits(totalMinor, ccy)}</span>
                  </div>
                  <div className="mb-2.5 text-[11px] text-muted-foreground">
                    Shown in {ccy}. Returning customers are charged in their saved payment currency, confirmed at checkout.
                  </div>
                </>
              )}
              {membership && (
                <Row label={`Membership (billed separately) · ${membership.billingLabel}`} value={formatMinorUnits(membership.priceMinor, ccy)} />
              )}
              <a
                href={checkoutHref}
                className="flex h-[50px] w-full items-center justify-center gap-2.5 rounded-xl bg-primary text-[14.5px] font-bold text-primary-foreground"
              >
                {membership && count > 0
                  ? "Continue · 2 steps"
                  : membership
                    ? `Continue · ${formatMinorUnits(membership.priceMinor, ccy)}`
                    : `Checkout · ${formatMinorUnits(totalMinor, ccy)}`}
                <ArrowRight className="h-[17px] w-[17px]" strokeWidth={2.2} />
              </a>
              <div className="mt-3 flex items-center justify-center gap-1.5 text-[11.5px] text-muted-foreground">
                <Lock className="h-[13px] w-[13px]" /> Secure checkout · backed by the Ship It Guarantee
              </div>
            </div>
          </>
        )}
      </aside>
    </>
  );
}

function Row({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`mb-1.5 flex items-center justify-between text-[13px] ${accent ? "text-accent" : "text-muted-foreground"}`}>
      <span>{label}</span>
      <span className={accent ? "text-accent" : "text-foreground"}>{value}</span>
    </div>
  );
}

export default CartDrawer;

