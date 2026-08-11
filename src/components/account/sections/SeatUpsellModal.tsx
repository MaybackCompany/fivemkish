"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { ArrowUpRight, Minus, Plus, Sparkles, UserPlus, X } from "lucide-react";

// Seat upsell: shown when an invite hits 403 insufficient_seats, or when the
// owner clicks "Add seats". Purchases extra seats onto the active subscription
// via /api/team/seats; falls back to checkout when no purchasable sub exists.

export interface SeatUpsellInfo {
  seatsPurchased: number;
  seatsUsed: number;
  seatPriceMinor: number | null;
  currency: string;
  interval: string | null;
  /** The viewer's active plan name, when they have one (drives the non-purchasable copy). */
  tierName: string | null;
  purchasable: boolean;
}

interface UseSeatUpsell {
  upsell: SeatUpsellInfo | null;
  openUpsell: (info: SeatUpsellInfo) => void;
  closeUpsell: () => void;
  /** Returns true (and opens the modal) when the response is a seat-upsell 403. */
  interceptResponse: (status: number, body: Record<string, unknown>) => boolean;
}

export function useSeatUpsell(): UseSeatUpsell {
  const [upsell, setUpsell] = useState<SeatUpsellInfo | null>(null);

  const interceptResponse = useCallback((status: number, body: Record<string, unknown>): boolean => {
    if (status !== 403 || body?.code !== "insufficient_seats") return false;
    const u = body.upsell as SeatUpsellInfo | undefined;
    setUpsell(
      u ?? {
        seatsPurchased: 1,
        seatsUsed: 0,
        seatPriceMinor: null,
        currency: "USD",
        interval: null,
        tierName: null,
        purchasable: false,
      },
    );
    return true;
  }, []);

  return {
    upsell,
    openUpsell: setUpsell,
    closeUpsell: useCallback(() => setUpsell(null), []),
    interceptResponse,
  };
}

const INTERVAL_LABEL: Record<string, string> = {
  monthly: "/month",
  quarterly: "/quarter",
  yearly: "/year",
};

type TierKey = "pro" | "elite" | "enterprise";

/** Resolve the member's tier from its display name ("Builder"/"Pro"/etc). */
function normalizeTier(name: string | null): TierKey | null {
  const n = (name ?? "").toLowerCase();
  if (n.includes("enterprise")) return "enterprise";
  if (n.includes("elite")) return "elite";
  if (n.includes("builder") || n.includes("pro")) return "pro";
  return null;
}

/** The plan one step up the ladder (null for the top tier). */
const NEXT_TIER: Partial<Record<TierKey, { slug: string; name: string }>> = {
  pro: { slug: "elite", name: "Elite" },
  elite: { slug: "enterprise", name: "Enterprise" },
};

const VALID_BILLING = new Set(["monthly", "quarterly", "yearly"]);

function formatSeatPrice(minor: number | null, currency: string): string | null {
  if (minor == null) return null;
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: currency.toUpperCase() }).format(minor / 100);
  } catch {
    return `$${(minor / 100).toFixed(2)}`;
  }
}

interface SeatUpsellModalProps {
  info: SeatUpsellInfo;
  onClose: () => void;
  onPurchased: () => void | Promise<void>;
}

export function SeatUpsellModal({ info, onClose, onPurchased }: SeatUpsellModalProps) {
  const [add, setAdd] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    dialogRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const price = formatSeatPrice(info.seatPriceMinor, info.currency);
  const per = info.interval ? (INTERVAL_LABEL[info.interval] ?? "") : "";
  const total =
    info.seatPriceMinor != null ? formatSeatPrice(info.seatPriceMinor * add, info.currency) : null;

  // Per-seat billing on a higher tier adds up fast, so Elite members are offered
  // the next plan up as a better-value alternative to buying seats à la carte.
  const currentTier = normalizeTier(info.tierName);
  const next = currentTier ? NEXT_TIER[currentTier] : undefined;
  const upgradeBilling = info.interval && VALID_BILLING.has(info.interval) ? info.interval : "yearly";
  const showUpgrade = currentTier === "elite" && Boolean(next);

  async function purchase() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/team/seats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ add }),
      });
      const j = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        setError(typeof j.error === "string" ? j.error : "Could not add seats.");
        return;
      }
      await onPurchased();
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="seat-upsell-title"
        tabIndex={-1}
        className="w-full max-w-sm rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5 shadow-lg outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="seat-upsell-title" className="font-display text-lg font-semibold text-foreground">
              Add team seats
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {info.seatsUsed} of {Math.max(0, info.seatsPurchased - 1)} invite seats used on your plan.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-[var(--r-ctl)] border border-border p-1.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {info.purchasable && price ? (
          <>
            <div className="mt-4 flex items-center justify-between rounded-[var(--r-ctl)] border border-border bg-background/60 p-3">
              <span className="text-sm text-muted-foreground">Per seat</span>
              <span className="text-sm font-semibold tabular-nums text-foreground">
                {price}
                <span className="font-normal text-muted-foreground">{per}</span>
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-[var(--r-ctl)] border border-border bg-background/60 p-3">
              <span className="text-sm text-muted-foreground">Seats to add</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Remove one seat"
                  disabled={add <= 1}
                  onClick={() => setAdd((n) => Math.max(1, n - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-[var(--r-ctl)] border border-border text-foreground transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="w-6 text-center text-sm font-semibold tabular-nums text-foreground">{add}</span>
                <button
                  type="button"
                  aria-label="Add one seat"
                  disabled={add >= 9}
                  onClick={() => setAdd((n) => Math.min(9, n + 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-[var(--r-ctl)] border border-border text-foreground transition-colors hover:border-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {error && (
              <p className="mt-3 text-xs text-destructive" role="alert">
                {error}
              </p>
            )}

            <button
              type="button"
              onClick={purchase}
              disabled={busy}
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--r-ctl)] bg-accent text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              {busy ? "Adding..." : `Add ${add} seat${add === 1 ? "" : "s"}${total ? ` · ${total}${per}` : ""}`}
            </button>
            <p className="mt-2 text-center text-[11px] text-muted-foreground">
              Billed to your existing subscription with an immediate prorated charge.
            </p>
          </>
        ) : info.tierName ? (
          // Active plan with no self-serve seat pricing (e.g. Enterprise):
          // route to contact-sales instead of a broken, price-less purchase.
          <>
            <p className="mt-4 text-sm text-muted-foreground">
              You&apos;re on {info.tierName}, our top plan. Add seats individually or scale
              your team - tell us your size and we&apos;ll set up volume seat pricing with you.
            </p>
            {error && (
              <p className="mt-3 text-xs text-destructive" role="alert">
                {error}
              </p>
            )}
            <Link
              href="/contact?topic=team-seats"
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--r-ctl)] bg-accent text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Talk to us about team seats
            </Link>
          </>
        ) : (
          <>
            <p className="mt-4 text-sm text-muted-foreground">
              Seats are added through a plan with team billing. Pick a plan to bring your team in.
            </p>
            {error && (
              <p className="mt-3 text-xs text-destructive" role="alert">
                {error}
              </p>
            )}
            <Link
              href="/checkout?tier=elite&billing=yearly"
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-[var(--r-ctl)] bg-accent text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              View plans with seats
            </Link>
          </>
        )}

        {showUpgrade && next && (
          <div className="mt-4 rounded-[var(--r-card)] border border-accent/30 bg-accent/5 p-3">
            <div className="flex items-start gap-2">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground">
                  Growing the team? Upgrade instead.
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Per-seat billing on {info.tierName ?? "your plan"} adds up. Moving to {next.name}
                  {" "}can be better value than buying seats one by one.
                </p>
                <Link
                  href={`/checkout?tier=${next.slug}&billing=${upgradeBilling}`}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent transition-colors hover:text-accent-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Upgrade to {next.name}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

