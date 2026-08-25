"use client";

import { useCallback, useEffect, useState } from "react";
import { formatMinorUnits } from "@/lib/pricing-matrix";
import { publicOfferLabelForLegacyPlanLabel } from "@/lib/offer-pages";

// Lifetime -> lifetime upgrade with credit (commerce Phase 1). Renders nothing
// unless the server says the member is eligible (e.g. Builder lifetime owner).
// All amounts come from the server preview; the client never computes money.

interface Preview {
  eligible: boolean;
  reason?: string;
  fromTierName?: string;
  toTierSlug?: string;
  creditMinor?: number;
  listMinor?: number;
  payMinor?: number;
  currency?: string;
}

export function LifetimeUpgradeCard() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/billing/lifetime-upgrade?to=elite")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive) setPreview(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const upgrade = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/billing/lifetime-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: "elite" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Upgrade unavailable right now");
        return;
      }
      if (data.url) {
        window.location.href = data.url;
      } else if (data.granted) {
        window.location.reload();
      }
    } finally {
      setBusy(false);
    }
  }, []);

  if (!preview?.eligible || preview.payMinor == null || !preview.currency) return null;

  const credit = formatMinorUnits(preview.creditMinor ?? 0, preview.currency);
  const list = formatMinorUnits(preview.listMinor ?? 0, preview.currency);
  const pay = formatMinorUnits(preview.payMinor, preview.currency);

  return (
    <div className="mt-4 rounded-xl border border-accent/30 bg-accent/5 p-5">
      <h3 className="text-sm font-bold text-foreground">Upgrade to VIP Lifetime</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        You paid <span className="font-semibold text-foreground">{credit}</span> for{" "}
        {publicOfferLabelForLegacyPlanLabel(preview.fromTierName ?? "Membership")} lifetime. That full amount is credited: VIP lifetime is {list},
        so you pay <span className="font-semibold text-foreground">{pay}</span>.
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Upgrading finalizes your original purchase. Refunding either payment removes the upgraded
        access.
      </p>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={upgrade}
          disabled={busy}
          className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent/90 disabled:opacity-60"
        >
          {busy ? "Opening checkout..." : `Upgrade for ${pay}`}
        </button>
        {error && <span className="text-sm text-destructive">{error}</span>}
      </div>
    </div>
  );
}
