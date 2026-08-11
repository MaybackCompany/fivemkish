import type { Session } from "next-auth";
import {
  ACCESS_LEVEL,
  AUTHENTICATED_FLOOR,
  MEMBERSHIP_MIN_LEVEL,
  effectiveLevel as accessControlEffectiveLevel,
  entitlementsFor as accessControlEntitlementsFor,
  isAdminSession,
  canAccessCourseSync,
  type ViewerEntitlements,
  type CourseGateFields,
} from "./access-control";
import {
  canAccessResourceSync,
  type ResourceGateFields,
} from "./resource-access";

/**
 * EntitlementResolver — the single seam for access decisions (ADR 0002, 04b).
 *
 * This module is a DEEP module: one narrow interface over the entitlement /
 * auth decision logic that today lives duplicated and scattered across
 * access-control.ts, permissions.ts, auth.ts and resource-access.ts. It
 * COMPOSES the existing (already-tested) primitives — it reimplements NO
 * ladder, NO fold, NO admin fast-path. The golden characterization fixture
 * (entitlements-golden.json) is the proof this seam is byte-identical to the
 * shipped behavior; entitlement-resolver.test.ts drives all golden rows
 * through here.
 *
 * 04c migrates the call sites onto this module and deletes the duplicates;
 * 04b (this task) only ADDS the seam and proves parity — the old auth files
 * stay unchanged.
 *
 * Dependency note: this module pulls in only pure decision code plus the two
 * live admin inputs (break-glass email + live Director check). It does NOT
 * import next-auth or Stripe, so pure decision paths stay light. `isAdmin`
 * with `allowDbFallback` reads the same `ADMIN_DB_ROLE_FALLBACK` env flag the
 * shipped variants read — no new trust surface is introduced.
 */

// Re-export the load-bearing constants so callers have ONE import surface for
// the access ladder (the values themselves still live in access-control).
export {
  ACCESS_LEVEL,
  AUTHENTICATED_FLOOR,
  MEMBERSHIP_MIN_LEVEL,
} from "./access-control";
export type { ViewerEntitlements, CourseGateFields } from "./access-control";
export type { ResourceGateFields } from "./resource-access";

// ───────────────────────────────────────────────────────────────────────────
// LEVEL — the MAX(paymentFloor, discordRoleLevel) session-hydration fold.
//
// Both session sources apply the SAME fold to compute session.permissionLevel:
//   - permissions.hydrateSessionFromToken (DB-cookie path)
//   - auth.ts session() callback (OAuth path)
// Extracted here ONCE so 04c collapses both duplicates onto this definition.
// ───────────────────────────────────────────────────────────────────────────

// The single fold `session.permissionLevel = MAX(paymentFloor, discordRoleLevel)`
// now lives in the cycle-free leaf discord-roles.ts (next to discordRoleLevel),
// so BOTH session sources (auth.ts, permissions.hydrateSessionFromToken) and this
// seam import ONE definition without a resolver → access-control → permissions
// cycle. Re-exported here so this remains the seam's one import surface.
export { foldSessionLevel } from "./discord-roles";

/**
 * Effective access level for a session given its resolved admin verdict:
 * admin → enterprise, else max(post-fold session level, authenticated floor),
 * anon → none. Delegates to the shipped access-control implementation so the
 * ladder stays defined in one place.
 */
export function effectiveLevel(session: Session | null, admin: boolean): number {
  return accessControlEffectiveLevel(session, admin);
}

// ───────────────────────────────────────────────────────────────────────────
// ENTITLEMENTS — the membership/level/flags snapshot for a session.
// ───────────────────────────────────────────────────────────────────────────

/**
 * Resolve the full entitlement snapshot (isMember / effectiveLevel / isAdmin /
 * flags) for a session. Composes the shipped access-control resolver; the
 * admin term inside is the live Director / break-glass check (one Discord
 * round-trip at most, only when role === "admin").
 */
export function entitlementsFor(
  session: Session | null,
): Promise<ViewerEntitlements> {
  return accessControlEntitlementsFor(session);
}

// ───────────────────────────────────────────────────────────────────────────
// ADMIN — the UNIFIED admin check. The 3 shipped variants become ONE function
// with an `allowDbFallback` argument, NOT 3 names:
//
//   isAdminSession(session)         == isAdmin(session, { allowDbFallback: true  })
//   requireAdmin()'s decision       == isAdmin(session, { allowDbFallback: true  })
//   requireDirectorAdmin()'s dec.   == isAdmin(session, { allowDbFallback: false })
//
// (isAdminSession only consults ADMIN_DB_ROLE_FALLBACK when allowDbFallback is
// true, exactly like the shipped code — so the env flag is respected only for
// the fallback-enabled variants.)
//
// Preserved EXACTLY:
//   - break-glass owner email → admin, checked BEFORE the role gate (owner is
//     admin even as a plain "member").
//   - role !== "admin" fast-path → false with NO Discord round-trip (a member
//     is never admin even when Director is live).
//   - live Director check → admin.
//   - else: allowDbFallback && ADMIN_DB_ROLE_FALLBACK === "true".
//
// The divergence row the golden pins: role="admin", Director DOWN, no
// break-glass, ADMIN_DB_ROLE_FALLBACK=true →
//   isAdmin(session, { allowDbFallback: true  }) === true   (isAdminSession / requireAdmin)
//   isAdmin(session, { allowDbFallback: false }) === false  (requireDirectorAdmin)
//
// The require* wrappers keep their throw/redirect/session-return semantics in
// 04c; this seam returns ONLY the boolean decision.
// ───────────────────────────────────────────────────────────────────────────

// The single admin decision now lives in the cycle-free leaf admin-decision.ts
// (it needs only ./discord's break-glass + live-Director inputs), so both
// access-control.isAdminSession and permissions.requireAdmin /
// requireDirectorAdmin can delegate to it WITHOUT importing this seam (which
// composes access-control → permissions, i.e. would form a cycle). Re-exported
// here so `isAdmin` on the seam is that exact one implementation.
export { isAdmin, type IsAdminOptions } from "./admin-decision";

// ───────────────────────────────────────────────────────────────────────────
// ACCESS — unified course + resource gate. Both gates share the SAME decision
// shape; they differ only in the grant column (courseId vs productId) and the
// resource-only isLifetime shortcut. This seam expresses BOTH call shapes over
// a single target descriptor, delegating to the shipped Sync gates so no
// decision is reimplemented.
// ───────────────────────────────────────────────────────────────────────────

/**
 * A gate target. `kind` selects which shipped gate runs:
 *   - "course":   canAccessCourseSync   (grant keyed by course id `grantId`)
 *   - "resource": canAccessResourceSync (grant keyed by productId `grantId`;
 *                 adds the isLifetime shortcut + the public level<=0 short-circuit)
 *
 * `grantId` is the id looked up in `grantedIds` (course id for courses, product
 * id for resources; may be null for a resource with no product, i.e. public).
 */
export interface AccessTarget {
  kind: "course" | "resource";
  published: boolean;
  permissionLevel: number;
  /** course id (courses) or productId (resources); null for a public resource. */
  grantId: string | null;
}

/**
 * Unified access decision. Given a session, a target descriptor, the resolved
 * admin verdict, and the pre-fetched granted-id set for that target kind,
 * returns the SAME boolean the shipped canAccessCourseSync /
 * canAccessResourceSync return. Keeps both call shapes expressible without
 * re-deriving either gate's ordering.
 */
export function canAccess(
  session: Session | null,
  target: AccessTarget,
  admin: boolean,
  grantedIds: ReadonlySet<string>,
): boolean {
  if (target.kind === "course") {
    const course: CourseGateFields = {
      // Sync gate reads course.id for the grant lookup; a null grantId can never
      // match a granted id, so map it to a sentinel that is never in the set.
      id: target.grantId ?? "",
      permissionLevel: target.permissionLevel,
      published: target.published,
    };
    return canAccessCourseSync(session, course, admin, grantedIds);
  }
  const resource: ResourceGateFields = {
    permissionLevel: target.permissionLevel,
    productId: target.grantId,
    published: target.published,
  };
  return canAccessResourceSync(session, resource, admin, grantedIds);
}

// Re-export the live admin primitive so 04c call sites that still want the
// session-object form (not the unified isAdmin) have one import surface.
export { isAdminSession };

