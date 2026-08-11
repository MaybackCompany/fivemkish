"use client";

// Reads the active site-banner promo's percent_off (resolved from Stripe by
// /api/banner) so marketing prices can show the discounted amount. Returns null
// when there's no active percentage promo. The same code is re-applied at
// checkout, so the shown discount matches what the visitor actually pays.

import { useEffect, useState } from "react";

export function useActiveDiscount(): number | null {
  const [percentOff, setPercentOff] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/banner")
      .then((r) => r.json())
      .then((d: { banner?: { percentOff?: number | null } | null }) => {
        const pct = d?.banner?.percentOff;
        if (alive && typeof pct === "number" && pct > 0) setPercentOff(pct);
      })
      .catch(() => {
        // No active discount / offline — prices render at full price.
      });
    return () => {
      alive = false;
    };
  }, []);

  return percentOff;
}

