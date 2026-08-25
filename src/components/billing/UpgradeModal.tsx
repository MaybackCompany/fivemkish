"use client";

import { useCallback, useRef, useState } from "react";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import type { TierData } from "./PlanCard";
import {
  publicOfferLabelForLegacyPlanLabel,
  publicOfferNameForLegacyTier,
} from "@/lib/offer-pages";

interface UpgradeModalProps {
  tiers: TierData[];
  currentTierId: string;
  currentInterval: "monthly" | "yearly";
  /** ISO 4217 code the tier amounts are denominated in. DB tier prices are USD. */
  currency?: string;
  onClose: () => void;
  onChanged: () => void;
}

export function UpgradeModal({
  tiers,
  currentTierId,
  currentInterval,
  currency = "USD",
  onClose,
  onChanged,
}: UpgradeModalProps) {
  const formatPrice = useCallback(
    (amountMinor: number) => formatMinorUnits(amountMinor, currency),
    [currency],
  );
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [selectedTierId, setSelectedTierId] = useState<string | null>(null);
  const [selectedInterval, setSelectedInterval] = useState(currentInterval);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Open on mount
  useState(() => {
    queueMicrotask(() => dialogRef.current?.showModal());
  });

  const handleClose = useCallback(() => {
    dialogRef.current?.close();
    onClose();
  }, [onClose]);

  const availableTiers = tiers.filter((t) => t.id !== currentTierId && t.price > 0);
  const currentTier = tiers.find((t) => t.id === currentTierId);
  const selectedTier = availableTiers.find((t) => t.id === selectedTierId);

  const isUpgrade = selectedTier && currentTier ? selectedTier.price > currentTier.price : true;

  const handleSubmit = useCallback(async () => {
    if (!selectedTierId) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/subscription", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newTierId: selectedTierId,
          newInterval: selectedInterval,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to change plan");
      }
      onChanged();
      handleClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedTierId, selectedInterval, onChanged, handleClose]);

  return (
    <dialog
      ref={dialogRef}
      className="w-full max-w-lg rounded-xl border border-border bg-card p-0 shadow-lg backdrop:bg-overlay"
      aria-labelledby="upgrade-dialog-title"
      onClose={handleClose}
    >
      <div className="p-6">
        <h2
          id="upgrade-dialog-title"
          className="text-xl font-bold font-display text-foreground mb-1"
        >
          Change your plan
        </h2>
        <p className="text-sm text-muted-foreground mb-6">
          {currentTier
            ? `You're currently on the ${currentTier.name} plan.`
            : "Select a new plan below."}
        </p>

        {/* Interval selector */}
        <div className="mb-4 flex gap-2">
          {(["monthly", "yearly"] as const).map((iv) => (
            <button
              key={iv}
              onClick={() => setSelectedInterval(iv)}
              className={`
                rounded-lg border px-4 py-2 text-sm font-medium capitalize transition-colors cursor-pointer
                focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
                ${selectedInterval === iv
                  ? "border-accent bg-accent/10 text-foreground"
                  : "border-border text-muted-foreground hover:border-muted-foreground/30"
                }
              `}
            >
              {iv}
            </button>
          ))}
        </div>

        {/* Tier options */}
        <div className="space-y-2">
          {availableTiers.map((tier) => {
            const tierName =
              publicOfferNameForLegacyTier(tier.slug) ??
              publicOfferLabelForLegacyPlanLabel(tier.name);
            const price =
              selectedInterval === "yearly" && tier.yearlyPrice != null
                ? tier.yearlyPrice
                : tier.price;
            const perMonth =
              selectedInterval === "yearly" && tier.yearlyPrice != null
                ? tier.yearlyPrice / 12
                : tier.price;
            const isSelected = selectedTierId === tier.id;

            return (
              <label
                key={tier.id}
                className={`
                  flex cursor-pointer items-center justify-between rounded-lg border p-4 transition-colors
                  ${isSelected
                    ? "border-accent bg-accent/5"
                    : "border-border hover:border-muted-foreground/30"
                  }
                `}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="upgrade-tier"
                    value={tier.id}
                    checked={isSelected}
                    onChange={() => setSelectedTierId(tier.id)}
                    className="h-4 w-4 accent-accent"
                  />
                  <div>
                    <p className="text-sm font-semibold text-foreground">{tierName}</p>
                    {tier.description && (
                      <p className="text-xs text-muted-foreground">{tier.description}</p>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-foreground">
                    {formatPrice(Math.round(perMonth))}/mo
                  </p>
                  {selectedInterval === "yearly" && (
                    <p className="text-xs text-muted-foreground">
                      {formatPrice(price)}/yr
                    </p>
                  )}
                </div>
              </label>
            );
          })}
        </div>

        {availableTiers.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No other plans available.
          </p>
        )}

        {error && (
          <p className="mt-4 text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <div className="mt-6 flex gap-3">
          <button
            onClick={handleClose}
            className="flex-1 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!selectedTierId || isSubmitting}
            className={`
              flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer
              disabled:opacity-50 disabled:cursor-not-allowed
              focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
              ${isUpgrade
                ? "bg-accent text-accent-foreground hover:bg-accent-hover"
                : "bg-primary text-primary-foreground hover:bg-primary/90"
              }
            `}
          >
            {isSubmitting
              ? "Processing..."
              : isUpgrade
                ? "Upgrade"
                : "Downgrade"
            }
          </button>
        </div>
      </div>
    </dialog>
  );
}
