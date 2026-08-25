import type { Session } from "next-auth";
import { isBreakGlassAdminEmail, isDirectorAdmin } from "./discord";

/**
 * The ONE admin decision (ADR 0002, 04c). The three shipped admin entry points
 * — isAdminSession (access-control), requireAdmin / requireDirectorAdmin
 * (permissions) — all route through THIS function with the `allowDbFallback`
 * argument that preserves their only intended difference:
 *
 *   isAdminSession(session)        == isAdmin(session, { allowDbFallback: true  })
 *   requireAdmin()'s decision      == isAdmin(session, { allowDbFallback: true  })
 *   requireDirectorAdmin()'s dec.  == isAdmin(session, { allowDbFallback: false })
 *
 * Lives in this tiny leaf (imports ONLY the two live admin inputs from
 * ./discord — itself a leaf over db + discord-roles) so access-control AND
 * permissions can delegate to it WITHOUT importing the EntitlementResolver
 * (which composes access-control → permissions, i.e. would form a cycle). The
 * resolver re-exports this exact function, so there is one definition and the
 * seam's `isAdmin` is this identical implementation.
 *
 * The `allowDbFallback` argument is the emergency ADMIN_DB_ROLE_FALLBACK escape
 * hatch, consulted ONLY when true — exactly like the shipped variants.
 */

export interface IsAdminOptions {
  /**
   * When true, a session whose live Director check comes back negative may
   * still be granted admin iff ADMIN_DB_ROLE_FALLBACK === "true" (the emergency
   * Discord-outage escape hatch). When false, ONLY the live Director role or
   * the break-glass owner grants admin (requireDirectorAdmin's stricter path).
   */
  allowDbFallback: boolean;
}

/**
 * The single admin decision. Mirrors the shipped branch order EXACTLY:
 *   1. no session               → false
 *   2. break-glass owner email  → true   (before the role gate)
 *   3. role !== "admin"         → false  (fast path, no Discord call)
 *   4. live Director role       → true
 *   5. allowDbFallback && ADMIN_DB_ROLE_FALLBACK === "true" → true
 *   6. otherwise                → false
 */
export async function isAdmin(
  session: Session | null,
  { allowDbFallback }: IsAdminOptions,
): Promise<boolean> {
  if (!session) return false;
  if (
    process.env.NODE_ENV === "development" &&
    process.env.ENABLE_DEV_AUTH_BYPASS === "true" &&
    session.user?.id === "dev-admin"
  ) {
    return true;
  }
  // Break-glass owner: always admin (Discord-independent recovery), checked
  // before the role gate so it works even as a plain member.
  if (isBreakGlassAdminEmail(session.user?.email)) return true;
  // Fast path: only sessions already claiming admin pay the live Discord check.
  if (session.role !== "admin") return false;
  if (await isDirectorAdmin(session.discordId)) return true;
  // Emergency escape hatch (only for the fallback-enabled variants).
  return allowDbFallback && process.env.ADMIN_DB_ROLE_FALLBACK === "true";
}
