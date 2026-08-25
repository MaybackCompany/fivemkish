import "server-only";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/permissions";
import { resolveEntitlementForSession } from "@/lib/access-control";
import type {
  ModuleKey,
  ModuleState,
  ResolvedEntitlement,
} from "@/lib/access-control";
import { localePathPrefix } from "@/i18n/config";

/**
 * Per-route gating helper (Phase-2 access UI). Resolves the viewer's live
 * access entitlement once and answers per-module:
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
  library: "Membership",
  tools: "Membership",
  videos: "Membership",
  events: "Membership",
  // VIP includes two recurring calls per month. The booking API enforces quota.
  booking: "VIP",
};

export interface ViewerGate {
  /** Persisted viewer id for direct server loaders. */
  userId: string | null;
  /** Logged-in viewer flag (logged-out callers usually redirect before this). */
  authenticated: boolean;
  /** Onboarding persona already loaded with the request session. */
  selectedPath: string | null;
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
 * Resolve the gate for the current request. Access is derived from the
 * server-hydrated role snapshot; billing presentation remains in `/api/me` and
 * Dashboard where cadence labels are actually rendered.
 */
export async function viewerGate(): Promise<ViewerGate> {
  const session = await getSession();
  const entitlement = await resolveEntitlementForSession(session);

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
    userId: session?.user?.id ?? null,
    authenticated: Boolean(session?.user?.id),
    selectedPath: session?.selectedPath ?? null,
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
