"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock, ArrowRight, X, Loader2 } from "lucide-react";
import { getUpsellCopy, getUpsellMapEntry } from "@/lib/lead-upsell";
import { formatMinorUnits } from "@/lib/pricing-matrix";

interface LeadUpsellOfferProps {
  sourceProductId: string;
  pathTag: string | null;
  purchaseCreatedAt: string; // ISO timestamp
  outcomePromise: string;
  ticketInstructions: string;
}

const WINDOW_MS = 24 * 60 * 60 * 1000;

function formatDuration(ms: number): string {
  if (ms <= 0) return "00:00:00";
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function parseSla(ticketInstructions: string): string | null {
  if (!ticketInstructions) return null;
  const match = ticketInstructions.match(
    /\b(?:under|within|in)\s+\d+\s*(?:hours?|hrs?|days?|business days?)\b/i,
  );
  return match ? match[0] : null;
}

export default function LeadUpsellOffer({
  sourceProductId,
  pathTag,
  purchaseCreatedAt,
  outcomePromise,
  ticketInstructions,
}: LeadUpsellOfferProps) {
  const mapping = getUpsellMapEntry(pathTag);
  const copy = getUpsellCopy(pathTag);

  const expiresAt = useMemo(() => {
    const started = new Date(purchaseCreatedAt).getTime();
    return Number.isFinite(started) ? started + WINDOW_MS : Date.now() + WINDOW_MS;
  }, [purchaseCreatedAt]);

  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, expiresAt - Date.now()),
  );
  const [collapsed, setCollapsed] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRemainingMs(Math.max(0, expiresAt - Date.now()));
    const interval = setInterval(() => {
      setRemainingMs(Math.max(0, expiresAt - Date.now()));
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  if (!mapping || !copy) return null;

  const expired = remainingMs <= 0;

  if (expired) {
    return (
      <div className="mt-6 rounded-xl border border-border bg-card p-5 text-left">
        <div className="flex items-center gap-2 mb-1">
          <Clock
            className="h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Offer window closed
          </span>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Your 24-hour discount expired. The service is still available at full
          price from the catalog.
        </p>
      </div>
    );
  }

  const handleClaim = async () => {
    if (claiming) return;
    setClaiming(true);
    setError(null);

    try {
      const res = await fetch("/api/billing/lead-upsell/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceProductId,
          targetSlug: mapping.targetSlug,
        }),
      });

      if (!res.ok) {
        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(payload.error ?? "Unable to prepare your offer");
      }

      const data = (await res.json()) as {
        token: string;
        targetProductId: string;
      };

      const url = `/checkout?productId=${encodeURIComponent(
        data.targetProductId,
      )}&leadUpsellToken=${encodeURIComponent(data.token)}`;
      window.location.href = url;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to prepare your offer",
      );
      setClaiming(false);
    }
  };

  const sla = parseSla(ticketInstructions);
  // Catalog prices are USD-denominated; format through the shared helper so
  // no raw "$" string is built by hand.
  const originalLabel = formatMinorUnits(mapping.originalCents, "USD");
  const upsellLabel = formatMinorUnits(mapping.upsellCents, "USD");
  const savedLabel = formatMinorUnits(
    mapping.originalCents - mapping.upsellCents,
    "USD",
  );

  if (collapsed) {
    return (
      <div className="mt-6 rounded-xl border border-border bg-card p-4 text-left">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Your 20% discount is still on the table.
          </p>
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="text-xs font-medium text-accent hover:text-accent-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Re-open offer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-xl border border-border bg-card p-5 text-left sm:p-6">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-accent/15 px-3 py-1">
          <Clock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span
            className="text-[11px] font-semibold text-accent tabular-nums"
            aria-live="polite"
          >
            {formatDuration(remainingMs)} left
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Dismiss offer"
          className="text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring rounded"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <h2 className="text-xl font-semibold font-display text-foreground leading-tight mb-2">
        {copy.headline}
      </h2>
      <p className="text-sm text-muted-foreground leading-relaxed mb-4">
        {copy.subhead}
      </p>

      {outcomePromise && (
        <p className="text-sm font-medium text-foreground mb-4">
          {outcomePromise}
        </p>
      )}

      <div className="flex items-baseline gap-3 mb-4">
        <span className="text-2xl font-semibold font-display text-foreground tabular-nums">
          {upsellLabel}
        </span>
        <span className="text-sm text-muted-foreground line-through tabular-nums">
          {originalLabel}
        </span>
        <span className="rounded-md bg-success/15 px-2 py-0.5 text-[11px] font-semibold text-success">
          Save {savedLabel}
        </span>
      </div>

      {sla && (
        <p className="text-xs text-muted-foreground mb-4">
          Turnaround: <span className="text-foreground font-medium">{sla}</span>
        </p>
      )}

      {error && (
        <p className="text-xs text-destructive mb-3" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={handleClaim}
          disabled={claiming}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground hover:bg-accent-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {claiming ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Preparing checkout
            </>
          ) : (
            <>
              Claim your 20% discount
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Not right now
        </button>
      </div>
    </div>
  );
}

