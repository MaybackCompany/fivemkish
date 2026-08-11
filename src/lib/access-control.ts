import type { Session } from "next-auth";
import { db } from "./db";
import { getSession } from "./permissions";
import {
  pullDiscordRoles,
  isPullOnCooldown,
} from "./discord";
import {
  deriveEntitlementFromRoles,
  type EntitlementTier,
  type Cadence,
} from "./discord-roles";
import { isAdmin } from "./admin-decision";
import { getGrantedProductIds } from "./resource-access";

/**
 * Central entitlement source of truth.
 *
 * Every server-side "can this viewer do/see X" decision should route through a
 * helper here so the rules live in ONE place. Frontend checks are convenience
 * only — they are never the gate.
 *
 * Access model (the REAL one in this codebase — there is no separate
 * starterkit/coaching tier; those are marketing names):
 *   permissionLevel  0 = archive / none   (User default)
 *                    1 = free              (logged-in floor; "free" content)
 *                    2 = pro  ("Builder")
 *                    3 = elite
 *                    5 = enterprise
 *   isLifetime       lifetime access — grantLifetimeAccess already raises
 *                    permissionLevel to the purchased tier's level.
 *   Director (Discord role) → admin, the only admin source of truth.
 *
 * A logged-in user always has at least level 1 (so genuinely free, level<=1
 * content is reachable once authenticated). Paid content is level >= 2.
 */

export const ACCESS_LEVEL = {
  NONE: 0,
  FREE: 1,
  BUILDER: 2, // SubscriptionTier slug "pro"
  ELITE: 3,
  ENTERPRISE: 5,
} as const;

/** Effective level a logged-in user has even with no purchase (free content). */
export const AUTHENTICATED_FLOOR = ACCESS_LEVEL.FREE;

/** Minimum effective level that counts as a paying member. */
export const MEMBERSHIP_MIN_LEVEL = ACCESS_LEVEL.BUILDER;

/** Minimal course fields needed to gate. */
export interface CourseGateFields {
  id: string;
  permissionLevel: number;
  published: boolean;
}

export interface ViewerEntitlements {
  authenticated: boolean;
  userId: string | null;
  isAdmin: boolean;
  /** raw User.permissionLevel from the session (0-5). */
  permissionLevel: number;
  isLifetime: boolean;
  /** Effective access level after admin + authenticated floor are applied. */
  effectiveLevel: number;
  /** Paying member (Builder+, lifetime, or admin). */
  isMember: boolean;
  emailVerified: boolean;
}

/**
 * Is this session an admin? Admin is gated by the live Discord Director role —
 * the DB `role` column alone is never trusted. The cheap `role === "admin"`
 * pre-filter means regular members (the vast majority) never trigger a Discord
 * round-trip; only sessions already claiming admin pay the verification cost.
 *
 * Fail-closed: a Discord outage denies admin unless ADMIN_DB_ROLE_FALLBACK is
 * explicitly enabled (mirrors permissions.requireAdmin).
 */
export async function isAdminSession(session: Session | null): Promise<boolean> {
  // Thin wrapper over the ONE admin decision (admin-decision.isAdmin) with the
  // DB-fallback escape hatch enabled — byte-identical to the previous inline
  // break-glass → role fast-path → live Director → ADMIN_DB_ROLE_FALLBACK logic.
  return isAdmin(session, { allowDbFallback: true });
}

/** Effective access level for a session (admin → enterprise, authed floor → free). */
export function effectiveLevel(session: Session | null, admin: boolean): number {
  if (admin) return ACCESS_LEVEL.ENTERPRISE;
  if (!session?.user?.id) return ACCESS_LEVEL.NONE;
  return Math.max(session.permissionLevel ?? 0, AUTHENTICATED_FLOOR);
}

/**
 * Resolve the full entitlement snapshot for the current request's session.
 * One Discord check at most (only if role === "admin"). Use for pages that
 * branch free-vs-paid (dashboard, claim-access).
 */
export async function getViewerEntitlements(): Promise<ViewerEntitlements> {
  const session = await getSession();
  return entitlementsFor(session);
}

export async function entitlementsFor(
  session: Session | null,
): Promise<ViewerEntitlements> {
  const admin = await isAdminSession(session);
  const level = effectiveLevel(session, admin);
  const isLifetime = Boolean(session?.isLifetime);
  return {
    authenticated: Boolean(session?.user?.id),
    userId: session?.user?.id ?? null,
    isAdmin: admin,
    permissionLevel: session?.permissionLevel ?? 0,
    isLifetime,
    effectiveLevel: level,
    isMember: admin || isLifetime || level >= MEMBERSHIP_MIN_LEVEL,
    // OAuth users are pre-verified and credential users only get a session
    // after verifying, so a live session implies a verified email. Exposed for
    // the claim-access flow; not used as a hard gate to avoid lockouts.
    emailVerified: true,
  };
}

/** Result of the self-healing membership gate. */
export interface MemberGateResult {
  isMember: boolean;
  effectiveLevel: number;
  /** True when a live Discord pull ran on this request (sync-lag self-heal). */
  synced: boolean;
}

/**
 * Membership gate for paid-only surfaces (dashboard, onboarding) that SELF-HEALS
 * the "existing Discord member, empty role cache" lockout.
 *
 * If the session already resolves to a member, returns immediately. Otherwise,
 * when the user has a linked Discord and is not on cooldown, it pulls live
 * Discord roles and re-decides from MAX(payment floor, live role level) — so a
 * member who logged in by email, or whose role landed after their last login, is
 * admitted WITHOUT a re-login (the prior behavior bounced them to /store).
 *
 * Security/fallbacks:
 *  - Revocation-safe: a Discord fetch error leaves the cache untouched and falls
 *    back to the existing (payment-floor) verdict — never a NEW lockout.
 *  - The payment floor is never lowered; only the live Discord term can raise.
 *  - A per-user cooldown caps how often a non-member triggers a Discord fetch.
 *  - Admin is unchanged (still live Director / break-glass, resolved upstream).
 */
export async function memberGateWithSync(
  session: Session | null,
): Promise<MemberGateResult> {
  const ent = await entitlementsFor(session);
  if (ent.isMember) {
    // Already a member. The session callback keeps the Discord cache fresh in
    // the background (TTL), so upgrades/revocations reflect without a re-login.
    return { isMember: true, effectiveLevel: ent.effectiveLevel, synced: false };
  }
  const userId = session?.user?.id;
  const discordId = session?.discordId;
  // No Discord to pull from → nothing to self-heal; keep the existing verdict.
  if (!userId || !discordId) {
    return { isMember: false, effectiveLevel: ent.effectiveLevel, synced: false };
  }
  const now = Date.now();
  if (isPullOnCooldown(userId, now)) {
    return { isMember: false, effectiveLevel: ent.effectiveLevel, synced: false };
  }
  const pulled = await pullDiscordRoles(userId, discordId, now);
  if (!pulled.synced) {
    // Discord unreachable — keep the payment-floor verdict, never lock out anew.
    return { isMember: false, effectiveLevel: ent.effectiveLevel, synced: false };
  }
  // Recompute from fresh roles. We reach here only when the session was NOT a
  // member, so session.permissionLevel reflects the payment floor (an already-
  // member-level role would have returned early above). Take the MAX of that
  // floor and the freshly pulled Discord level.
  const freshLevel = Math.max(
    session?.permissionLevel ?? 0,
    pulled.level,
    AUTHENTICATED_FLOOR,
  );
  const isMember =
    ent.isAdmin || ent.isLifetime || freshLevel >= MEMBERSHIP_MIN_LEVEL;
  return { isMember, effectiveLevel: freshLevel, synced: true };
}

/** Course IDs the user currently holds an active (non-revoked, unexpired) grant for. */
export async function getGrantedCourseIds(
  userId: string | undefined,
): Promise<Set<string>> {
  if (!userId) return new Set();
  const now = new Date();
  const grants = await db.accessGrant.findMany({
    where: {
      userId,
      courseId: { not: null },
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { courseId: true },
  });
  return new Set(
    grants.map((g) => g.courseId).filter((c): c is string => Boolean(c)),
  );
}

/**
 * Synchronous course gate when admin status and granted course IDs are already
 * resolved (avoids N+1 when gating a list).
 *
 * Order: unpublished → admin only · admin → all · tier level · per-course grant.
 */
export function canAccessCourseSync(
  session: Session | null,
  course: CourseGateFields,
  admin: boolean,
  grantedCourseIds: ReadonlySet<string>,
): boolean {
  if (!course.published) return admin;
  if (admin) return true;
  if (!session?.user?.id) return false;
  if (effectiveLevel(session, false) >= course.permissionLevel) return true;
  if (grantedCourseIds.has(course.id)) return true;
  return false;
}

/** Async single-course gate. The canonical course/lesson access check. */
export async function canAccessCourse(
  session: Session | null,
  course: CourseGateFields,
): Promise<boolean> {
  const admin = await isAdminSession(session);
  if (!course.published) return admin;
  if (admin) return true;
  if (!session?.user?.id) return false;
  if (effectiveLevel(session, false) >= course.permissionLevel) return true;
  const granted = await getGrantedCourseIds(session.user.id);
  return granted.has(course.id);
}

/** A lesson is reachable iff its parent course is. */
export async function canAccessLesson(
  session: Session | null,
  lesson: { module: { course: CourseGateFields } },
): Promise<boolean> {
  return canAccessCourse(session, lesson.module.course);
}

/**
 * Gate for paid-member-only actions (community posting/commenting, downloads,
 * member dashboard features). Returns the session when the viewer is a paying
 * member (Builder+, lifetime, or admin), else null.
 */
export async function requireMembership(): Promise<Session | null> {
  const session = await getSession();
  if (!session) return null;
  const ent = await entitlementsFor(session);
  return ent.isMember ? session : null;
}

/** Gate requiring at least a specific access level (e.g. ACCESS_LEVEL.ELITE). */
export async function requireTier(minLevel: number): Promise<Session | null> {
  const session = await getSession();
  if (!session) return null;
  const admin = await isAdminSession(session);
  return effectiveLevel(session, admin) >= minLevel ? session : null;
}

/** Member-only write capability (community posts). */
export async function canPost(): Promise<boolean> {
  return (await requireMembership()) !== null;
}

/** Member-only write capability (community comments). */
export async function canComment(): Promise<boolean> {
  return (await requireMembership()) !== null;
}

/** Member-only capability (downloading gated resource/lesson attachments). */
export async function canDownload(): Promise<boolean> {
  return (await requireMembership()) !== null;
}

// ───────────────────────────────────────────────────────────────────────────
// CANONICAL ENTITLEMENT RESOLVER (Discord-role RBAC + membership)
//
// This is the single place that answers "what tier is this viewer, what is
// their live plan label, and which of the 9 modules are unlocked/locked/hidden".
// Access = MAX(Discord-role-derived, payment-derived). Both grant, neither
// strips. Payment is a FLOOR (a fresh buyer is never locked out while Discord
// syncs). The Discord "Membership expired" marker (or a refund that drops the
// payment floor) revokes. Admin = live Director role OR break-glass owner email
// — unchanged from the helpers above.
// ───────────────────────────────────────────────────────────────────────────

/** The 8 product modules gated by the access matrix. */
export type ModuleKey =
  | "library"
  | "tools"
  | "videos"
  | "events"
  | "booking"
  | "community"
  | "store"
  | "admin";

/** Per-cell state: visible+open · visible+locked(upsell) · never-shown(admin). */
export type ModuleState = "unlocked" | "locked" | "hidden";

/** Typed access record across all 8 modules. */
export type ModuleAccess = Record<ModuleKey, ModuleState>;

export const MODULE_KEYS: readonly ModuleKey[] = [
  "library",
  "tools",
  "videos",
  "events",
  "booking",
  "community",
  "store",
  "admin",
] as const;

/**
 * THE ACCESS MATRIX — encoded exactly per the locked product decisions.
 * Rows are the resolved entitlement tier; admin is layered separately (admin
 * flips `admin` to "unlocked" and unlocks everything). For every NON-admin row
 * the `admin` module is "hidden" (never teased). `community` and `store` are
 * always at least unlocked for any logged-in viewer.
 */
const ACCESS_MATRIX: Record<EntitlementTier, ModuleAccess> = {
  // No membership (any logged-in non-member).
  none: {
    library: "locked",
    tools: "locked",
    videos: "locked",
    events: "locked",
    booking: "locked",
    // R15: matches the matrix contract above — community + store are always at
    // least unlocked for any logged-in viewer. Was "locked", contradicting it.
    community: "unlocked",
    store: "unlocked",
    admin: "hidden",
  },
  // 1:1 Coaching only — events + booking open.
  oneToOne: {
    library: "locked",
    tools: "locked",
    videos: "locked",
    events: "unlocked",
    booking: "unlocked",
    community: "unlocked",
    store: "unlocked",
    admin: "hidden",
  },
  // Basic / Starterkit — library + tools open.
  basic: {
    library: "unlocked",
    tools: "unlocked",
    videos: "locked",
    events: "unlocked",
    booking: "locked",
    community: "unlocked",
    store: "unlocked",
    admin: "hidden",
  },
  // Builder — + videos.
  builder: {
    library: "unlocked",
    tools: "unlocked",
    videos: "unlocked",
    events: "unlocked",
    booking: "locked",
    community: "unlocked",
    store: "unlocked",
    admin: "hidden",
  },
  // Elite. Included 1:1 calls (booking) are NOT part of Elite by
  // default: only LIFETIME Elite gets them (applied as an override in
  // resolveEntitlement). Monthly/yearly Elite buys a session via the store.
  elite: {
    library: "unlocked",
    tools: "unlocked",
    videos: "unlocked",
    events: "unlocked",
    booking: "locked",
    community: "unlocked",
    store: "unlocked",
    admin: "hidden",
  },
  // Enterprise — Elite modules + included 1:1 calls ("we execute for them");
  // extra team seats handled elsewhere. Admin still hidden.
  enterprise: {
    library: "unlocked",
    tools: "unlocked",
    videos: "unlocked",
    events: "unlocked",
    booking: "unlocked",
    community: "unlocked",
    store: "unlocked",
    admin: "hidden",
  },
};

/** Human tier names for the `Tier · Cadence` plan label. */
const TIER_DISPLAY: Record<EntitlementTier, string> = {
  none: "Free",
  oneToOne: "1:1 Coaching",
  basic: "Basic",
  builder: "Builder",
  elite: "Elite",
  enterprise: "Enterprise",
};

const CADENCE_DISPLAY: Record<Cadence, string> = {
  monthly: "Monthly",
  yearly: "Yearly",
  lifetime: "Lifetime",
};

const TIER_RANK: Record<EntitlementTier, number> = {
  none: 0,
  oneToOne: 1,
  basic: 2,
  builder: 3,
  elite: 4,
  enterprise: 5,
};

/** Map the numeric payment permissionLevel (+lifetime flag) to a ladder tier. */
function tierFromPaymentLevel(level: number, isLifetime: boolean): EntitlementTier {
  // Lifetime buyers always sit at least at Builder (decision: payment floor).
  const effective = isLifetime ? Math.max(level, ACCESS_LEVEL.BUILDER) : level;
  if (effective >= ACCESS_LEVEL.ENTERPRISE) return "enterprise";
  if (effective >= ACCESS_LEVEL.ELITE) return "elite";
  if (effective >= ACCESS_LEVEL.BUILDER) return "builder";
  // Level 1 (FREE floor) is NOT a paying tier → "none". A payment-derived
  // "basic" only ever comes from a Discord Starterkit/Basic role.
  return "none";
}

/**
 * Build the live `Tier · Cadence` plan label per decision 3:
 *  - Admin is shown as a SEPARATE pill, never the tier → label still reflects
 *    the underlying membership (callers render the Admin pill alongside).
 *  - 1:1-only → "1:1 Coaching" (no cadence).
 *  - No membership → "Free · locked".
 *  - Otherwise "Tier · Cadence" e.g. "Enterprise · Lifetime".
 */
export function buildPlanLabel(tier: EntitlementTier, cadence: Cadence | null): string {
  if (tier === "none") return "Free · locked";
  if (tier === "oneToOne") return "1:1 Coaching";
  const name = TIER_DISPLAY[tier];
  return cadence ? `${name} · ${CADENCE_DISPLAY[cadence]}` : name;
}

/** Input to the canonical resolver. All fields optional → safe partial calls. */
export interface ResolveEntitlementInput {
  /** raw User.permissionLevel (payment floor, 0-5). */
  permissionLevel: number;
  /** lifetime payment flag (raises the floor to Builder). */
  isLifetime: boolean;
  /** Live Discord role ids the viewer currently holds. */
  discordRoleIds: readonly string[];
  /** Live admin verdict (Director role OR break-glass email). */
  isAdmin: boolean;
  /**
   * Optional cadence override from the billing source of truth (Subscription
   * interval or lifetime Purchase). Used when Discord cadence roles are absent
   * so the label stays accurate (e.g. a fresh buyer before Discord syncs).
   */
  cadenceOverride?: Cadence | null;
}

/** The resolved entitlement contract every UI surface consumes. */
export interface ResolvedEntitlement {
  /** Resolved membership tier = MAX(discord, payment). */
  tier: EntitlementTier;
  /** Resolved billing cadence, or null (1:1 / none / unknown). */
  cadence: Cadence | null;
  /** Live admin (Director role or break-glass email). */
  isAdmin: boolean;
  /** Paying member (tier above "none"/"oneToOne") OR admin. */
  isMember: boolean;
  /** True when the viewer holds the 1:1 coaching tier (with or without higher). */
  is1to1: boolean;
  /** Live `Tier · Cadence` label (never a stored string). */
  planLabel: string;
  /** The 9-module access record (admin layered on top). */
  modules: ModuleAccess;
}

/**
 * The canonical resolver. Pure given its inputs — no DB/network — so it can run
 * on the server (route handlers) or be unit-tested. Implements
 * access = MAX(Discord-derived, payment-derived) with the payment floor and the
 * Discord expiry/refund revoke, then projects the matrix + admin overlay.
 */
export function resolveEntitlement(input: ResolveEntitlementInput): ResolvedEntitlement {
  const discord = deriveEntitlementFromRoles(input.discordRoleIds);

  // Expiry marker zeroes the Discord-derived tier; the payment floor still
  // applies (so a refunded+expired user lands on "none", a still-paid one keeps
  // their paid tier from the floor).
  const discordTier: EntitlementTier = discord.isExpired ? "none" : discord.tier;
  const paymentTier = tierFromPaymentLevel(input.permissionLevel, input.isLifetime);

  // access = MAX(discord, payment).
  const tier: EntitlementTier =
    TIER_RANK[discordTier] >= TIER_RANK[paymentTier] ? discordTier : paymentTier;

  // Cadence: prefer a live Discord cadence role for the resolved tier, else the
  // billing override, else lifetime if the payment floor is lifetime.
  let cadence: Cadence | null = null;
  if (!discord.isExpired && discord.cadence) cadence = discord.cadence;
  if (!cadence && input.cadenceOverride) cadence = input.cadenceOverride;
  if (!cadence && input.isLifetime && tier !== "none" && tier !== "oneToOne") {
    cadence = "lifetime";
  }

  // 1:1 flag survives even when a higher tier wins the ladder.
  const is1to1 = discord.is1to1 && !discord.isExpired;

  // Project the matrix, then overlay admin (everything unlocked + admin shown).
  const base = ACCESS_MATRIX[tier];
  const modules: ModuleAccess = input.isAdmin
    ? {
        library: "unlocked",
        tools: "unlocked",
        videos: "unlocked",
        events: "unlocked",
        booking: "unlocked",
        community: "unlocked",
        store: "unlocked",
        admin: "unlocked",
      }
    : { ...base };

  // Included 1:1 calls (booking): Enterprise has them via the matrix; LIFETIME
  // Elite earns them here ("we execute for them"). Non-lifetime Elite, Builder
  // and Basic do NOT get included calls — they buy a single session in the
  // store. oneToOne buyers keep booking from the matrix (they purchased calls).
  if (
    !input.isAdmin &&
    tier === "elite" &&
    (cadence === "lifetime" || input.isLifetime)
  ) {
    modules.booking = "unlocked";
  }

  const planLabel = buildPlanLabel(tier, cadence);
  const isMember = input.isAdmin || TIER_RANK[tier] >= TIER_RANK.basic;

  return { tier, cadence, isAdmin: input.isAdmin, isMember, is1to1, planLabel, modules };
}

/**
 * Server convenience: resolve the full entitlement contract for a session,
 * reading the live Discord role ids off the persisted User.discordRolesJson
 * (kept fresh by pullDiscordRoles) so no extra Discord round-trip is needed beyond
 * the one admin check. Pass `cadenceOverride` from the billing source of truth
 * when an accurate cadence is required.
 */
export async function resolveEntitlementForSession(
  session: Session | null,
  cadenceOverride?: Cadence | null,
): Promise<ResolvedEntitlement> {
  const isAdmin = await isAdminSession(session);
  if (!session?.user?.id) {
    return resolveEntitlement({
      permissionLevel: 0,
      isLifetime: false,
      discordRoleIds: [],
      isAdmin: false,
      cadenceOverride: cadenceOverride ?? null,
    });
  }

  let discordRoleIds: string[] = [];
  try {
    const user = await db.user.findUnique({
      where: { id: session.user.id },
      select: { discordRolesJson: true },
    });
    const parsed: unknown = JSON.parse(user?.discordRolesJson ?? "[]");
    if (Array.isArray(parsed)) {
      discordRoleIds = parsed.filter((r): r is string => typeof r === "string");
    }
  } catch {
    discordRoleIds = [];
  }

  return resolveEntitlement({
    permissionLevel: session.permissionLevel ?? 0,
    isLifetime: Boolean(session.isLifetime),
    discordRoleIds,
    isAdmin,
    cadenceOverride: cadenceOverride ?? null,
  });
}

/** Director-only admin check, re-exported for call sites that want the source. */
export { isDirectorAdmin } from "./discord";
export { getGrantedProductIds };
export type { EntitlementTier, Cadence } from "./discord-roles";

