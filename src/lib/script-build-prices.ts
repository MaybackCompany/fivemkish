// Script Build ladder prices — the ONE definition (DECISIONS 2026-07-23).
// EUR display is LOCKED at 199.99 / 499.99 / 1199.99 (2026-07-12 grill).
//
// `Product.price` is a USD-cents base that gets PPP-localized at display and
// charge time, so the EUR number can never be stored raw: seeding 19999 as the
// USD base displays EUR 185.99 (it did — and the same stale bases sat in the
// /pricing Powerups grid until 2026-07-23, understating all three builds).
// The USD base is inverse-solved so pppPrice(base, "EUR") lands on the EUR
// target exactly. Consumers: scripts/seed-script-builds.ts (DB seed) and the
// /pricing Powerups grid — both MUST call scriptBuildUsdBaseMinor() so the
// marketing surface and the store can never disagree again.

import { pppPrice } from "./pricing-matrix";

export type ScriptBuildSize = "small" | "medium" | "large";

export const SCRIPT_BUILD_EUR_TARGET_MINOR: Record<ScriptBuildSize, number> = {
  small: 19999,
  medium: 49999,
  large: 119999,
};

/**
 * Smallest USD-cents base in [eurTarget, ceil(eurTarget*1.5)] whose
 * pppPrice(usd, "EUR") equals the EUR target exactly; if no exact hit exists,
 * the closest base whose EUR output is >= target (never undercharge).
 */
export function scriptBuildUsdBaseMinor(size: ScriptBuildSize): number {
  const eurTargetMinor = SCRIPT_BUILD_EUR_TARGET_MINOR[size];
  const hi = Math.ceil(eurTargetMinor * 1.5);
  let closestOver: number | null = null;
  for (let usd = eurTargetMinor; usd <= hi; usd++) {
    const eur = pppPrice(usd, "EUR");
    if (eur === eurTargetMinor) return usd;
    if (eur > eurTargetMinor && closestOver === null) closestOver = usd;
  }
  return closestOver ?? eurTargetMinor;
}

