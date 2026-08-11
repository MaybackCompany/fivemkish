// Discord role assignment for the Skool app.
// Mirrors the main site's helpers (backend/routes/stripe.js) but lives in
// Skool's TypeScript Next.js codebase. The base "Academy Member" role is
// granted to anyone who claims via the app; tier roles are layered on top
// based on the user's active subscription.

const DISCORD_API = "https://discord.com/api/v10";

type Tier =
  | "basic"
  | "starterkit"
  | "pro"
  | "elite"
  | "enterprise"
  | "founding"
  | "lifetime"
  | null;

// ───────────────────────────────────────────────────────────────────────────
// Canonical entitlement vocabulary (shared with access-control.ts).
//
// `EntitlementTier` is the membership LADDER used for access decisions, ordered
// none < oneToOne < basic < builder < elite < enterprise. `Cadence` is the
// billing period a tier was purchased on. These are the strings the live
// `Tier · Cadence` plan label is built from. Keep them string-literal unions
// (not enums) per the repo TS style.
// ───────────────────────────────────────────────────────────────────────────

export type EntitlementTier =
  | "none"
  | "oneToOne"
  | "basic"
  | "builder"
  | "elite"
  | "enterprise";

export type Cadence = "monthly" | "yearly" | "lifetime";

/** A single Discord role's meaning in the entitlement system. */
export interface RoleMeaning {
  /** Membership tier this role contributes (null for pure cadence/marker roles). */
  tier: EntitlementTier | null;
  /** Billing cadence this role encodes (null when the role carries no cadence). */
  cadence: Cadence | null;
  /** True for the 1:1 coaching (book-a-call) ladder roles. */
  is1to1: boolean;
  /** True for the "Membership expired" marker role (revokes Discord-derived access). */
  isExpired: boolean;
}

/**
 * Authoritative Discord role IDs for the fivemcoach guild, as documented
 * product constants. Role IDs are public within the guild (not secrets) so they
 * ship as defaults; every id is still env-overridable so the guild can rotate a
 * role without a redeploy. Tier-cadence roles ("Builder Yearly", "Elite
 * Lifetime", …) layer ON TOP of the main tier role.
 */
export const DISCORD_ROLE_IDS = {
  // Main tier roles (membership ladder).
  enterpriseMember:
    process.env.ROLE_ENTERPRISE ||
    process.env.DISCORD_ENTERPRISE_ROLE_ID ||
    "1473436768559829275",
  eliteMember:
    process.env.ROLE_ELITE ||
    process.env.DISCORD_ELITE_ROLE_ID ||
    "1316410535348273253",
  builderMember:
    process.env.ROLE_PRO || process.env.DISCORD_PRO_ROLE_ID || "1316410536086339686",
  basicMember: process.env.ROLE_BASIC || "1316410537470464092",
  quasarAcademy:
    process.env.ROLE_ACADEMY_MEMBER ||
    process.env.DISCORD_QUASAR_UNIVERSITY_ROLE_ID ||
    "1316410534706548747",

  // Builder cadence roles.
  builderMonthly: process.env.ROLE_BUILDER_1M || "1515562718675861614",
  builderYearly: process.env.ROLE_BUILDER_YEARLY || "1515562720731336725",
  builderLifetime: process.env.ROLE_BUILDER_LIFETIME || "1515562722518106152",

  // Elite cadence roles.
  eliteMonthly: process.env.ROLE_ELITE_1M || "1515562724564930632",
  eliteYearly: process.env.ROLE_ELITE_YEARLY || "1515562726837977168",
  eliteLifetime: process.env.ROLE_ELITE_LIFETIME || "1515562728683733184",

  // Starterkit cadence roles (map to the "basic" ladder tier).
  starterkitMonthly: process.env.ROLE_STARTERKIT_1M || "1515562731141333044",
  starterkitYearly: process.env.ROLE_STARTERKIT_YEARLY || "1515562733121048732",
  starterkitLifetime: process.env.ROLE_STARTERKIT_LIFETIME || "1515562735986016327",

  // 1:1 Coaching (book-a-call) class roles. All map to the "oneToOne" tier.
  oneToOne1Class: process.env.ROLE_1TO1_1 || "1515562737764401334",
  oneToOne2Class: process.env.ROLE_1TO1_2 || "1515562739915821117",
  oneToOne3Class: process.env.ROLE_1TO1_3 || "1515562743170732032",
  oneToOne4Class: process.env.ROLE_1TO1_4 || "1515562745238519949",
  oneToOne5Class: process.env.ROLE_1TO1_5 || "1515562747226488892",

  // Other markers.
  foundingMember: process.env.ROLE_FOUNDING_MEMBER || "1497281804422352988",
  lifetimeMember: process.env.ROLE_LIFETIME || "1497281926866796746",
  membershipExpired: process.env.ROLE_MEMBERSHIP_EXPIRED || "1337912642706210939",
  fivemStarterkitProduct: process.env.ROLE_STARTERKIT || "1515556790119436339",
} as const;

/**
 * Build the live role-id → meaning lookup. Computed from DISCORD_ROLE_IDS so a
 * single env override flows to every consumer. Ordering of the source object
 * does not matter; derivation takes the MAX tier across all held roles.
 */
function roleMeaningMap(): ReadonlyMap<string, RoleMeaning> {
  const R = DISCORD_ROLE_IDS;
  const entries: Array<[string, RoleMeaning]> = [
    // Main tier roles — carry the tier, no specific cadence on their own.
    [R.enterpriseMember, { tier: "enterprise", cadence: null, is1to1: false, isExpired: false }],
    [R.eliteMember, { tier: "elite", cadence: null, is1to1: false, isExpired: false }],
    [R.builderMember, { tier: "builder", cadence: null, is1to1: false, isExpired: false }],
    [R.basicMember, { tier: "basic", cadence: null, is1to1: false, isExpired: false }],
    // Quasar Academy is the base "any member" role — no tier on its own.
    [R.quasarAcademy, { tier: null, cadence: null, is1to1: false, isExpired: false }],

    // Builder cadence roles.
    [R.builderMonthly, { tier: "builder", cadence: "monthly", is1to1: false, isExpired: false }],
    [R.builderYearly, { tier: "builder", cadence: "yearly", is1to1: false, isExpired: false }],
    [R.builderLifetime, { tier: "builder", cadence: "lifetime", is1to1: false, isExpired: false }],

    // Elite cadence roles.
    [R.eliteMonthly, { tier: "elite", cadence: "monthly", is1to1: false, isExpired: false }],
    [R.eliteYearly, { tier: "elite", cadence: "yearly", is1to1: false, isExpired: false }],
    [R.eliteLifetime, { tier: "elite", cadence: "lifetime", is1to1: false, isExpired: false }],

    // Starterkit cadence roles → "basic" ladder tier.
    [R.starterkitMonthly, { tier: "basic", cadence: "monthly", is1to1: false, isExpired: false }],
    [R.starterkitYearly, { tier: "basic", cadence: "yearly", is1to1: false, isExpired: false }],
    [R.starterkitLifetime, { tier: "basic", cadence: "lifetime", is1to1: false, isExpired: false }],
    [R.fivemStarterkitProduct, { tier: "basic", cadence: null, is1to1: false, isExpired: false }],

    // 1:1 Coaching class roles.
    [R.oneToOne1Class, { tier: "oneToOne", cadence: null, is1to1: true, isExpired: false }],
    [R.oneToOne2Class, { tier: "oneToOne", cadence: null, is1to1: true, isExpired: false }],
    [R.oneToOne3Class, { tier: "oneToOne", cadence: null, is1to1: true, isExpired: false }],
    [R.oneToOne4Class, { tier: "oneToOne", cadence: null, is1to1: true, isExpired: false }],
    [R.oneToOne5Class, { tier: "oneToOne", cadence: null, is1to1: true, isExpired: false }],

    // Founding / Lifetime markers — lifetime cadence, no tier ladder of their
    // own (they sit alongside a tier role; the tier role supplies the level).
    [R.foundingMember, { tier: null, cadence: "lifetime", is1to1: false, isExpired: false }],
    [R.lifetimeMember, { tier: null, cadence: "lifetime", is1to1: false, isExpired: false }],

    // Expiry marker — revokes Discord-derived access.
    [R.membershipExpired, { tier: null, cadence: null, is1to1: false, isExpired: true }],
  ];
  return new Map(entries.filter(([id]) => Boolean(id)));
}

const TIER_RANK: Record<EntitlementTier, number> = {
  none: 0,
  oneToOne: 1,
  basic: 2,
  builder: 3,
  elite: 4,
  enterprise: 5,
};

/** Ordered cadence preference when multiple cadence roles are held (best wins). */
const CADENCE_RANK: Record<Cadence, number> = {
  monthly: 1,
  yearly: 2,
  lifetime: 3,
};

/** What a set of live Discord role ids resolves to in entitlement terms. */
export interface DiscordDerivedEntitlement {
  /** Highest membership tier across all held roles ("none" if no tier role). */
  tier: EntitlementTier;
  /** Best cadence carried by the held roles for the resolved tier, else null. */
  cadence: Cadence | null;
  /** True when any held role is a 1:1 coaching class role. */
  is1to1: boolean;
  /** True when the "Membership expired" marker is held (caller revokes access). */
  isExpired: boolean;
}

/**
 * Derive {tier, cadence, is1to1, isExpired} from a set of LIVE Discord role ids.
 *
 * Rules:
 *  - tier = MAX across every held role's tier (none if no tier role present).
 *  - is1to1 = any 1:1 class role held.
 *  - isExpired = the "Membership expired" marker is held. When expired, the
 *    caller treats Discord-derived tier as "none" (payment floor still applies),
 *    matching decision 1 ("'Membership expired' role … revokes").
 *  - cadence = best cadence among roles whose tier equals the resolved tier;
 *    falls back to any lifetime marker (founding/lifetime) when the tier roles
 *    carry no explicit cadence.
 *
 * Pure + synchronous: callers fetch the live role ids (fetchDiscordRoles) and
 * pass them in, so this never touches the network or the DB.
 */
export function deriveEntitlementFromRoles(
  roleIds: readonly string[],
): DiscordDerivedEntitlement {
  const map = roleMeaningMap();
  const meanings = roleIds
    .map((id) => map.get(id))
    .filter((m): m is RoleMeaning => Boolean(m));

  const isExpired = meanings.some((m) => m.isExpired);
  const is1to1 = meanings.some((m) => m.is1to1);

  let tier: EntitlementTier = "none";
  for (const m of meanings) {
    if (m.tier && TIER_RANK[m.tier] > TIER_RANK[tier]) tier = m.tier;
  }
  // 1:1 coaching is its own tier only when no higher membership tier is held.
  if (tier === "none" && is1to1) tier = "oneToOne";

  // Best cadence for the resolved tier; else any lifetime marker.
  let cadence: Cadence | null = null;
  for (const m of meanings) {
    if (!m.cadence) continue;
    const matchesTier = m.tier === tier || m.tier === null;
    if (!matchesTier) continue;
    if (cadence === null || CADENCE_RANK[m.cadence] > CADENCE_RANK[cadence]) {
      cadence = m.cadence;
    }
  }

  return { tier, cadence, is1to1, isExpired };
}

/**
 * Numeric access level a viewer earns purely from their LIVE Discord roles,
 * on the same scale as ACCESS_LEVEL in access-control.ts
 * (none 0 · free 1 · builder/basic 2 · elite 3 · enterprise 5). The "Membership
 * expired" marker revokes role-derived access (returns 0). 1:1-only contributes
 * 0 here — its events/booking access is gated by the module matrix, not by the
 * numeric level. Kept in this (cycle-free) module so auth.ts can fold it into
 * session.permissionLevel without importing access-control.
 */
const TIER_ACCESS_LEVEL: Record<EntitlementTier, number> = {
  none: 0,
  oneToOne: 0,
  basic: 2,
  builder: 2,
  elite: 3,
  enterprise: 5,
};

export function discordRoleLevel(discordRolesJson: string | null | undefined): number {
  let roleIds: string[] = [];
  try {
    const parsed: unknown = JSON.parse(discordRolesJson ?? "[]");
    if (Array.isArray(parsed)) {
      roleIds = parsed.filter((r): r is string => typeof r === "string");
    }
  } catch {
    return 0;
  }
  if (roleIds.length === 0) return 0;
  const derived = deriveEntitlementFromRoles(roleIds);
  return derived.isExpired ? 0 : TIER_ACCESS_LEVEL[derived.tier];
}

/**
 * The ONE session-hydration fold: session.permissionLevel =
 * MAX(payment floor, live Discord-role level). Both session sources compute
 * this identically today — the OAuth session() callback (auth.ts) and the
 * DB-cookie path (permissions.hydrateSessionFromToken). Extracted here, in the
 * cycle-free leaf where discordRoleLevel already lives, so BOTH sources and the
 * EntitlementResolver seam import ONE definition (no access-control/permissions
 * cycle). Behavior is byte-identical to the inline
 * `Math.max(user.permissionLevel ?? 0, discordRoleLevel(rolesJson))` both used.
 */
export function foldSessionLevel(
  paymentLevel: number | null | undefined,
  discordRolesJson: string | null | undefined,
): number {
  return Math.max(paymentLevel ?? 0, discordRoleLevel(discordRolesJson));
}

export type GrantCadence = "monthly" | "yearly" | "lifetime";

// Cadence sub-roles layer ON TOP of the main tier role. Enterprise / founding /
// lifetime / oneToOne have no cadence sub-role (one-time or marker tiers).
function cadenceRoleIdFor(tier: Tier, cadence: GrantCadence | null): string | null {
  if (!cadence) return null;
  const R = DISCORD_ROLE_IDS;
  if (tier === "pro")
    return { monthly: R.builderMonthly, yearly: R.builderYearly, lifetime: R.builderLifetime }[cadence] || null;
  if (tier === "elite")
    return { monthly: R.eliteMonthly, yearly: R.eliteYearly, lifetime: R.eliteLifetime }[cadence] || null;
  if (tier === "basic" || tier === "starterkit")
    return { monthly: R.starterkitMonthly, yearly: R.starterkitYearly, lifetime: R.starterkitLifetime }[cadence] || null;
  return null;
}

// R9: ONE role-id source. The grant path derives every id from DISCORD_ROLE_IDS
// (same table the read/derive path uses), so a rotated env var can never make
// the granted role disagree with the role the resolver maps.
export function tierRoleIdsFor(tier: Tier, cadence: GrantCadence | null = null): string[] {
  const R = DISCORD_ROLE_IDS;
  const out: string[] = [];
  if (R.quasarAcademy) out.push(R.quasarAcademy); // base role for any member
  if (tier === "basic" && R.basicMember) out.push(R.basicMember);
  if (tier === "starterkit" && R.fivemStarterkitProduct) out.push(R.fivemStarterkitProduct);
  if (tier === "pro" && R.builderMember) out.push(R.builderMember);
  if (tier === "elite" && R.eliteMember) out.push(R.eliteMember);
  if (tier === "enterprise") {
    // R12: Enterprise is the top tier — grant BOTH the Enterprise and Elite
    // roles so enterprise buyers reach every Elite channel at the highest
    // access, not just the Enterprise-only set.
    if (R.enterpriseMember) out.push(R.enterpriseMember);
    if (R.eliteMember) out.push(R.eliteMember);
  }
  if (tier === "founding" && R.foundingMember) out.push(R.foundingMember);
  if (tier === "lifetime" && R.lifetimeMember) out.push(R.lifetimeMember);
  const cad = cadenceRoleIdFor(tier, cadence);
  if (cad) out.push(cad); // monthly/yearly/lifetime sub-role for the matched tier
  return out;
}

async function putRole(
  guildId: string,
  userId: string,
  roleId: string,
  retries = 2
): Promise<boolean> {
  const botToken = process.env.DISCORD_API_TOKEN;
  if (!botToken) {
    console.warn("[discord-roles] DISCORD_API_TOKEN missing");
    return false;
  }
  const res = await fetch(
    `${DISCORD_API}/guilds/${guildId}/members/${userId}/roles/${roleId}`,
    {
      method: "PUT",
      headers: { Authorization: `Bot ${botToken}` },
    }
  );
  if (res.status === 429 && retries > 0) {
    const retryAfter = parseFloat(res.headers.get("retry-after") || "1") * 1000;
    await new Promise((r) => setTimeout(r, retryAfter));
    return putRole(guildId, userId, roleId, retries - 1);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(
      `[discord-roles] PUT role failed ${res.status} role=${roleId} user=${userId} body=${body.slice(0, 200)}`
    );
    return false;
  }
  return true;
}

export async function assignTierRoles(
  discordUserId: string,
  tier: Tier,
  cadence: GrantCadence | null = null
): Promise<{ assigned: string[]; failed: string[] }> {
  const guildId = process.env.DISCORD_GUILD_ID;
  if (!guildId) {
    console.warn("[discord-roles] DISCORD_GUILD_ID missing");
    return { assigned: [], failed: [] };
  }
  const roleIds = tierRoleIdsFor(tier, cadence);
  const assigned: string[] = [];
  let failed: string[] = [];
  for (const roleId of roleIds) {
    const ok = await putRole(guildId, discordUserId, roleId);
    if (ok) assigned.push(roleId);
    else failed.push(roleId);
    await new Promise((r) => setTimeout(r, 250));
  }
  // One retry sweep for non-rate-limit failures (transient Discord 5xx,
  // network blips). Rate limits already retry inside putRole.
  if (failed.length > 0) {
    await new Promise((r) => setTimeout(r, 1500));
    const still: string[] = [];
    for (const roleId of failed) {
      const ok = await putRole(guildId, discordUserId, roleId);
      if (ok) assigned.push(roleId);
      else still.push(roleId);
      await new Promise((r) => setTimeout(r, 250));
    }
    failed = still;
  }
  return { assigned, failed };
}

async function deleteRole(
  guildId: string,
  userId: string,
  roleId: string,
  retries = 2,
): Promise<boolean> {
  const botToken = process.env.DISCORD_API_TOKEN;
  if (!botToken) {
    console.warn("[discord-roles] DISCORD_API_TOKEN missing");
    return false;
  }
  const res = await fetch(
    `${DISCORD_API}/guilds/${guildId}/members/${userId}/roles/${roleId}`,
    { method: "DELETE", headers: { Authorization: `Bot ${botToken}` } },
  );
  if (res.status === 429 && retries > 0) {
    const retryAfter = parseFloat(res.headers.get("retry-after") || "1") * 1000;
    await new Promise((r) => setTimeout(r, retryAfter));
    return deleteRole(guildId, userId, roleId, retries - 1);
  }
  // 404 = role/member already gone — the desired end state, treat as success.
  if (res.status === 404) return true;
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(
      `[discord-roles] DELETE role failed ${res.status} role=${roleId} user=${userId} body=${body.slice(0, 200)}`,
    );
    return false;
  }
  return true;
}

/** Live role ids a guild member currently holds; null if not in the guild or
 *  the lookup failed (caller must not strip the cache on a failed read). */
async function fetchMemberRoleIds(
  guildId: string,
  userId: string,
): Promise<string[] | null> {
  const botToken = process.env.DISCORD_API_TOKEN;
  if (!botToken) return null;
  const res = await fetch(`${DISCORD_API}/guilds/${guildId}/members/${userId}`, {
    headers: { Authorization: `Bot ${botToken}` },
  });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as { roles?: unknown } | null;
  if (!data || !Array.isArray(data.roles)) return null;
  return data.roles.filter((r): r is string => typeof r === "string");
}

/** The tier/cadence roles this app OWNS and may strip when no longer earned.
 *  Deliberately excludes: the base Academy role (every member keeps it), 1:1
 *  product class roles (separate lifecycle), founding/lifetime permanent
 *  markers, the expiry marker, and any non-app role (Director/admin, custom
 *  server roles) — reconciliation must never touch roles it doesn't manage. */
function managedTierRoleIds(): Set<string> {
  const R = DISCORD_ROLE_IDS;
  return new Set(
    [
      R.enterpriseMember,
      R.eliteMember,
      R.builderMember,
      R.basicMember,
      R.builderMonthly,
      R.builderYearly,
      R.builderLifetime,
      R.eliteMonthly,
      R.eliteYearly,
      R.eliteLifetime,
      R.starterkitMonthly,
      R.starterkitYearly,
      R.starterkitLifetime,
      R.fivemStarterkitProduct,
    ].filter(Boolean),
  );
}

/**
 * Reconcile a member's Discord roles to EXACTLY their current entitlement.
 * Unlike the add-only {@link assignTierRoles}, this REMOVES managed tier/cadence
 * roles the user no longer earns, so cancel / downgrade / refund / cadence-change
 * actually revoke. It also:
 *  - adds any earned tier/cadence roles that are missing,
 *  - PUTs the "membership expired" marker when fully revoked (DELETEs it when
 *    re-granted),
 *  - rewrites the local `discordRolesJson` cache to the resulting live set, so
 *    the MAX(payment, discord-role) access resolver can't restore stale access
 *    from a cached role that was just removed.
 *
 * Canonical for revocations. Never throws. No-op (ok:false) when the user has no
 * linked Discord or is not in the guild — the payment-floor revoke still applies.
 */
export async function reconcileUserRoles(userId: string): Promise<SyncRolesResult> {
  try {
    const { db } = await import("./db");
    const guildId = process.env.DISCORD_GUILD_ID;
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { discordId: true },
    });
    if (!guildId || !user?.discordId) {
      return { ok: false, roleIds: [], error: "no guild or discordId" };
    }
    const discordId = user.discordId;

    const held = await fetchMemberRoleIds(guildId, discordId);
    if (held === null) {
      return { ok: false, roleIds: [], error: "member not in guild / fetch failed" };
    }
    const heldSet = new Set(held);

    const tier = await activeTierFor(userId);
    const cadence = await activeCadenceFor(userId);
    const earned = new Set(tierRoleIdsFor(tier, cadence).filter(Boolean)); // academy + tier + cadence
    const managed = managedTierRoleIds();
    const earnsTierRole = [...earned].some((id) => managed.has(id));
    const expiredRole = DISCORD_ROLE_IDS.membershipExpired;

    const toAdd = [...earned].filter((id) => !heldSet.has(id));
    const toDelete = [...heldSet].filter((id) => managed.has(id) && !earned.has(id));

    for (const id of toAdd) {
      await putRole(guildId, discordId, id);
      await new Promise((r) => setTimeout(r, 200));
    }
    for (const id of toDelete) {
      await deleteRole(guildId, discordId, id);
      await new Promise((r) => setTimeout(r, 200));
    }
    if (expiredRole) {
      if (!earnsTierRole && !heldSet.has(expiredRole)) {
        await putRole(guildId, discordId, expiredRole); // fully revoked → mark expired
      } else if (earnsTierRole && heldSet.has(expiredRole)) {
        await deleteRole(guildId, discordId, expiredRole); // re-granted → clear marker
      }
    }

    // Rewrite the cache to the post-reconcile live set so gates can't restore
    // stale access from a role we just deleted.
    const next = new Set(held);
    toAdd.forEach((id) => next.add(id));
    toDelete.forEach((id) => next.delete(id));
    if (expiredRole) {
      if (!earnsTierRole) next.add(expiredRole);
      else next.delete(expiredRole);
    }
    await db.user.update({
      where: { id: userId },
      data: { discordRolesJson: JSON.stringify([...next]) },
    });

    console.log(
      `[discord-sync] reconcile user=${userId} tier=${tier} +${toAdd.length} -${toDelete.length}`,
    );
    return { ok: true, roleIds: [...next] };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[discord-sync] reconcileUserRoles failed user=${userId}:`, message);
    return { ok: false, roleIds: [], error: message };
  }
}

/** Map a stored permissionLevel to its tier. Used as a robust fallback when an
 *  active subscription row isn't queryable yet (e.g. a buyer connects Discord on
 *  the success page before the webhook has written the Subscription row) or for
 *  one-time/lifetime grants that set permissionLevel without a sub. */
function tierFromPermissionLevel(level: number): Tier {
  if (level >= 5) return "enterprise";
  if (level >= 3) return "elite";
  if (level >= 2) return "pro";
  if (level >= 1) return "basic";
  return null;
}

// R8: ONE explicit slug→tier resolution (was a fragile chain of `String.includes`
// where a slug like "starter-pro" could match two tiers). Exact match first —
// the real tier slugs are clean single words (pro/elite/enterprise, see
// prisma/seed.ts) — then a PRIORITY-ORDERED contains fallback so any legacy
// suffixed slug still resolves deterministically. Exported so a future on-site
// resolver can share the same mapping instead of re-deriving it.
const SLUG_TO_TIER: Record<string, Exclude<Tier, null>> = {
  pro: "pro",
  builder: "pro",
  elite: "elite",
  enterprise: "enterprise",
  founding: "founding",
  lifetime: "lifetime",
  starterkit: "starterkit",
  starter: "starterkit",
  basic: "basic",
};
const SLUG_CONTAINS_ORDER: ReadonlyArray<readonly [string, Exclude<Tier, null>]> = [
  ["enterprise", "enterprise"],
  ["elite", "elite"],
  ["founding", "founding"],
  ["lifetime", "lifetime"],
  ["starter", "starterkit"],
  ["builder", "pro"],
  ["pro", "pro"],
  ["basic", "basic"],
];
export function tierFromSlug(rawSlug: string | null | undefined): Tier {
  const slug = (rawSlug || "").toLowerCase().trim();
  if (!slug) return null;
  const exact = SLUG_TO_TIER[slug];
  if (exact) return exact;
  for (const [needle, tier] of SLUG_CONTAINS_ORDER) {
    if (slug.includes(needle)) return tier;
  }
  return null;
}

// Resolve the user's tier for role assignment. Prefers the active subscription's
// slug; falls back to permissionLevel so a freshly-paid buyer never gets only the
// base role because their Subscription row hasn't landed yet. Returns null only
// when the user has no entitlement at all (still gets the base Academy role).
export async function activeTierFor(userId: string): Promise<Tier> {
  const { db } = await import("./db");
  const sub = await db.subscription.findFirst({
    where: { userId, status: { in: ["active", "trialing"] } },
    include: { tier: true },
    orderBy: { createdAt: "desc" },
  });

  if (sub) {
    const tier = tierFromSlug(sub.tier?.slug);
    if (tier) return tier;
  }

  // No (matchable) active sub — fall back to the persisted permission level,
  // which the Stripe grant + lifetime purchases set synchronously.
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { isLifetime: true, permissionLevel: true },
  });
  if (!user) return null;
  if (user.isLifetime) {
    return tierFromPermissionLevel(Math.max(user.permissionLevel ?? 0, 2));
  }
  return tierFromPermissionLevel(user.permissionLevel ?? 0);
}

/** Resolve the billing cadence for the cadence sub-role grant. Lifetime wins;
 *  else the active subscription interval (quarterly is treated as monthly — no
 *  quarterly Discord role exists). Returns null when there is no entitlement. */
export async function activeCadenceFor(userId: string): Promise<GrantCadence | null> {
  const { db } = await import("./db");
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { isLifetime: true },
  });
  if (user?.isLifetime) return "lifetime";
  const sub = await db.subscription.findFirst({
    where: { userId, status: { in: ["active", "trialing"] } },
    orderBy: { createdAt: "desc" },
    select: { interval: true },
  });
  if (!sub) return null;
  return sub.interval === "yearly" ? "yearly" : "monthly";
}

// ─── 1:1 Coaching role grant (product-based, not tier-based) ───
const ONE_TO_ONE_ROLE_BY_CLASSES: Record<number, string> = {
  1: DISCORD_ROLE_IDS.oneToOne1Class,
  2: DISCORD_ROLE_IDS.oneToOne2Class,
  3: DISCORD_ROLE_IDS.oneToOne3Class,
  4: DISCORD_ROLE_IDS.oneToOne4Class,
  5: DISCORD_ROLE_IDS.oneToOne5Class,
};

/** Classes a product slug represents, or null if it is not a 1:1 product.
 *  e.g. strategy-session-single -> 1, strategy-sessions-3pack -> 3, bundle -> 3. */
export function oneToOneClassesForSlug(slug: string | null | undefined): number | null {
  if (!slug) return null;
  const s = slug.toLowerCase();
  if (/single/.test(s)) return 1;
  const pack = s.match(/(\d+)\s*pack/);
  if (pack) return Math.min(5, Math.max(1, Number(pack[1])));
  if (/bundle/.test(s)) return 3;
  if (/strategy|coaching|1-?on-?1|1to1|session/.test(s)) return 1;
  return null;
}

/** Grant the matching 1:1 class role (+ Academy base for community presence) on
 *  a 1:1 product purchase. No-op for non-1:1 products or an unlinked Discord. */
export async function grantOneToOneForProduct(
  userId: string,
  productSlug: string | null | undefined,
): Promise<void> {
  const classes = oneToOneClassesForSlug(productSlug);
  if (classes == null) return;
  const guildId = process.env.DISCORD_GUILD_ID;
  if (!guildId) return;
  const { db } = await import("./db");
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { discordId: true },
  });
  if (!user?.discordId) return;
  const roleId = ONE_TO_ONE_ROLE_BY_CLASSES[classes] || DISCORD_ROLE_IDS.oneToOne1Class;
  const academy = DISCORD_ROLE_IDS.quasarAcademy;
  if (academy) await putRole(guildId, user.discordId, academy);
  await putRole(guildId, user.discordId, roleId);
}

export interface SyncRolesResult {
  ok: boolean;
  roleIds: string[];
  error?: string;
}

/**
 * Sync a user's Discord roles to their current access level. Never throws.
 * Marks discordRolesClaimed only when every role PUT succeeded, so partial
 * failures keep the self-serve claim button visible as the retry path.
 */
export async function syncUserRoles(userId: string): Promise<void> {
  await syncUserRolesWithResult(userId);
}

/**
 * Same as syncUserRoles but returns a structured result so callers (e.g.
 * purchase webhooks) can log whether the role sync succeeded and which role
 * ids were involved. Never throws.
 */
export async function syncUserRolesWithResult(userId: string): Promise<SyncRolesResult> {
  try {
    const { db } = await import("./db");
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { discordId: true, discordRolesJson: true },
    });
    if (!user?.discordId) {
      return { ok: false, roleIds: [], error: "no discordId on user" };
    }
    const tier = await activeTierFor(userId);
    const cadence = await activeCadenceFor(userId);
    const result = await assignTierRoles(user.discordId, tier, cadence);
    const allRoleIds = [...result.assigned, ...result.failed];

    // Refresh the LOCAL role cache (discordRolesJson) additively with the roles
    // we just granted, so entitlement gates (which read this cache live via the
    // session) reflect the grant immediately on the next request — no need to
    // wait for the next login's full pull-sync. Additive only: never strips a
    // role (removal/expiry is reconciled by the login pull-sync).
    let mergedRolesJson: string | null = null;
    if (result.assigned.length > 0) {
      let existing: string[] = [];
      try {
        const parsed: unknown = JSON.parse(user.discordRolesJson ?? "[]");
        if (Array.isArray(parsed)) existing = parsed.filter((r): r is string => typeof r === "string");
      } catch {
        existing = [];
      }
      mergedRolesJson = JSON.stringify([...new Set([...existing, ...result.assigned])]);
    }

    if (result.assigned.length > 0 && result.failed.length === 0) {
      await db.user.update({
        where: { id: userId },
        data: {
          discordRolesClaimed: true,
          discordRolesClaimedAt: new Date(),
          ...(mergedRolesJson ? { discordRolesJson: mergedRolesJson } : {}),
        },
      });
      console.log(
        `[discord-sync] user=${userId} tier=${tier} assigned=${result.assigned.length}`,
      );
      return { ok: true, roleIds: result.assigned };
    } else if (result.failed.length > 0) {
      // Persist the cache for whatever DID grant, so partial successes still
      // unlock the corresponding access immediately.
      if (mergedRolesJson) {
        await db.user.update({
          where: { id: userId },
          data: { discordRolesJson: mergedRolesJson },
        });
      }
      console.error(
        `[discord-sync] user=${userId} tier=${tier} partial: assigned=${result.assigned.length} failed=${result.failed.length}`,
      );
      return {
        ok: false,
        roleIds: allRoleIds,
        error: `${result.failed.length} role(s) failed: ${result.failed.join(", ")}`,
      };
    }
    // No roles to assign (e.g. no discordId env vars configured)
    return { ok: true, roleIds: [] };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[discord-sync] failed for user=${userId}:`, message);
    return { ok: false, roleIds: [], error: message };
  }
}

