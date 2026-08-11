import "server-only";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions";
import { resolveEntitlementForSession } from "@/lib/access-control";
import { resolveBillingTier } from "@/lib/billing-tier";
import type {
  ModuleKey,
  ModuleState,
  ResolvedEntitlement,
} from "@/lib/access-control";
import { localePathPrefix } from "@/i18n/config";

/**
 * Per-route gating helper (Phase-2 access UI). Resolves the viewer's live
 * entitlement once, with an accurate billing cadence, and answers per-module:
 * is this module locked, and which upsell should the lock overlay carry.
 *
 * access = MAX(Discord-role-derived, payment-derived) is implemented in the
 * resolver — this helper only consumes the resolved `modules` record and picks
 * the right upsell offer per decision 4:
 *   - none / 1:1-only  → "discount" (15% off Starterkit/memberships)
 *   - existing member  → "upgrade"  (pay only the difference to the next tier)
 */

/** The cheapest tier that flips each gated module to "unlocked", per the matrix. */
const MODULE_UNLOCK_TIER: Partial<Record<ModuleKey, string>> = {
  library: "Builder",
  tools: "Builder",
  videos: "Builder",
  events: "Builder",
  // Included 1:1 calls ship with Enterprise (and lifetime Elite). Non-lifetime
  // Elite / Builder buy a single session in the store rather than upgrading.
  booking: "Enterprise",
};

export interface ViewerGate {
  /** Logged-in viewer flag (logged-out callers usually redirect before this). */
  authenticated: boolean;
  /** The full resolved entitlement contract (tier, planLabel, modules, …). */
  entitlement: ResolvedEntitlement;
  /** Raw state for a module: "unlocked" | "locked" | "hidden". */
  stateOf: (module: ModuleKey) => ModuleState;
  /** True when the module should render behind the locked overlay. */
  isLocked: (module: ModuleKey) => boolean;
  /** Upsell variant + next tier for a locked module's overlay. */
  upsellFor: (module: ModuleKey) => {
    variant: "discount" | "upgrade";
    tierLabel?: string;
  };
}

/**
 * Resolve the gate for the current request. Reads the live Discord role ids off
 * the persisted user (via the resolver) and the real billing cadence so the
 * plan label and module access are accurate even before Discord cadence roles
 * land for a fresh buyer.
 */
export async function viewerGate(): Promise<ViewerGate> {
  const session = await getSession();
  const cadence = session?.user?.id
    ? (await resolveBillingTier(session.user.id))?.cadence ?? null
    : null;
  const entitlement = await resolveEntitlementForSession(session, cadence);

  const stateOf = (module: ModuleKey): ModuleState => entitlement.modules[module];
  const isLocked = (module: ModuleKey): boolean => stateOf(module) === "locked";

  const upsellFor = (
    module: ModuleKey,
  ): { variant: "discount" | "upgrade"; tierLabel?: string } => {
    // Existing paying members get the "pay the difference" upgrade; everyone
    // else (none / 1:1-only) gets the 15% discount.
    if (entitlement.isMember) {
      return { variant: "upgrade", tierLabel: MODULE_UNLOCK_TIER[module] };
    }
    return { variant: "discount" };
  };

  return {
    authenticated: Boolean(session?.user?.id),
    entitlement,
    stateOf,
    isLocked,
    upsellFor,
  };
}

/**
 * Convenience for pages whose middleware already blocks logged-out users but
 * which want a belt-and-braces redirect to sign-in (e.g. the calendar, which is
 * a PUBLIC page in the proxy but whose events are member-gated).
 */
export async function viewerGateOrSignIn(
  locale: string,
  callbackPath: string,
): Promise<ViewerGate> {
  const gate = await viewerGate();
  if (!gate.authenticated) {
    redirect(
      `${localePathPrefix(locale)}/sign-in?callbackUrl=${encodeURIComponent(callbackPath)}`,
    );
  }
  return gate;
}

