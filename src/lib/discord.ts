import { db } from "./db";
import { discordRoleLevel } from "./discord-roles";

// The full tier/cadence/1:1/expiry role map + derivation helper live in
// discord-roles.ts (the role-granting module). Re-export them here so the admin
// module remains the single import surface for "what does a Discord role mean".
// Director admin + break-glass email paths below are unchanged.
export {
  DISCORD_ROLE_IDS,
  deriveEntitlementFromRoles,
  type EntitlementTier,
  type Cadence,
  type RoleMeaning,
  type DiscordDerivedEntitlement,
} from "./discord-roles";

/**
 * Director role ID — the SOLE source of truth for app admin. A member is an
 * admin if and only if they currently hold this Discord role in the guild.
 * Community Director / Lead QS Developer do NOT grant admin. The ID is config
 * (not a secret); env overrides the canonical default so the guild can rotate
 * it without a redeploy.
 */
export const DIRECTOR_ROLE_ID =
  process.env.DISCORD_ROLE_DIRECTOR || "1314332600684253266";

/**
 * Break-glass admin email. This account is ALWAYS admin, independent of Discord
 * — the owner's recovery path if Discord/the bot is ever down. Safe because the
 * email is unique and verified (no other account can claim it). It is disabled
 * when ADMIN_BREAK_GLASS_EMAIL is unset.
 */
export const BREAK_GLASS_ADMIN_EMAIL = (
  process.env.ADMIN_BREAK_GLASS_EMAIL ?? ""
)
  .trim()
  .toLowerCase();

/** True when the signed-in email is the always-admin break-glass owner. */
export function isBreakGlassAdminEmail(
  email: string | null | undefined,
): boolean {
  if (!email || !BREAK_GLASS_ADMIN_EMAIL) return false;
  return email.trim().toLowerCase() === BREAK_GLASS_ADMIN_EMAIL;
}

/**
 * Live check: does this Discord user currently hold the Director role?
 * Returns false for a missing/blank id or any Discord API failure (fail-closed
 * — never grant admin on an unverifiable role state).
 */
export async function isDirectorAdmin(
  discordUserId: string | null | undefined,
): Promise<boolean> {
  if (!discordUserId) return false;
  const roles = await fetchDiscordRoles(discordUserId);
  return roles.includes(DIRECTOR_ROLE_ID);
}

/**
 * Fetch a user's roles from the Discord server. Thin wrapper over
 * fetchDiscordRolesResult (below) — returns [] on a missing user or any error.
 * Use fetchDiscordRolesResult directly when you must distinguish an error from a
 * genuine empty (e.g. a revocation-safe cache write).
 */
export async function fetchDiscordRoles(discordUserId: string): Promise<string[]> {
  const result = await fetchDiscordRolesResult(discordUserId);
  return result.kind === "ok" ? result.roles : [];
}

// ───────────────────────────────────────────────────────────────────────────
// REVOCATION-SAFE PULL (Discord → app)
//
// The plain fetchDiscordRoles above returns [] for BOTH "user left the guild"
// (404) and "the bot/API failed" (timeout, 5xx). That ambiguity is dangerous
// for a pull that WRITES the cache: a transient failure would wipe a paying
// member's roles. fetchDiscordRolesResult disambiguates so pullDiscordRoles can
// write ONLY on a confirmed Discord response and SKIP on error.
// ───────────────────────────────────────────────────────────────────────────

export type DiscordRolesFetch =
  | { kind: "ok"; roles: string[] } // 200 live roles, or 404 (left guild) → []
  | { kind: "error" }; // timeout / 5xx / misconfig — DO NOT trust as empty

/** Fetch roles with the outcome typed, so callers can be revocation-safe. */
export async function fetchDiscordRolesResult(
  discordUserId: string,
): Promise<DiscordRolesFetch> {
  const botToken = process.env.DISCORD_API_TOKEN;
  const guildId = process.env.DISCORD_GUILD_ID;
  if (!botToken || !guildId) {
    console.warn("Discord bot token or guild ID not configured");
    return { kind: "error" };
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://discord.com/api/v10/guilds/${guildId}/members/${discordUserId}`,
      {
        headers: { Authorization: `Bot ${botToken}` },
        cache: "no-store",
        signal: controller.signal,
      },
    );
    clearTimeout(timeout);
    if (res.status === 404) return { kind: "ok", roles: [] }; // not in guild → real empty
    if (!res.ok) {
      console.error(`Discord API error: ${res.status} ${res.statusText}`);
      return { kind: "error" };
    }
    const member = await res.json();
    const roles: string[] = Array.isArray(member.roles) ? member.roles : [];
    return { kind: "ok", roles };
  } catch (error) {
    console.error("Failed to fetch Discord roles:", error);
    return { kind: "error" };
  }
}

// Per-user last-pull timestamps. Single pm2 fork instance, so an in-process Map
// is sufficient (and avoids a prod schema migration). Cleared on restart — at
// worst a one-time re-pull per user after a deploy.
//   - PULL_COOLDOWN_MS: hard floor so a non-member spamming page loads can't
//     hammer Discord (the synchronous lockout-heal path).
//   - MEMBER_REFRESH_TTL_MS: how stale a member's cache may get before the gate
//     kicks off a BACKGROUND re-pull (upgrades + revocation reflect without a
//     re-login). Longer than the cooldown so it never fights it.
const PULL_COOLDOWN_MS = 60_000;
const MEMBER_REFRESH_TTL_MS = 10 * 60_000;
const lastPullAt = new Map<string, number>();

/** True when this user pulled within the cooldown window (skip a fresh fetch). */
export function isPullOnCooldown(userId: string, now: number): boolean {
  const last = lastPullAt.get(userId);
  return last !== undefined && now - last < PULL_COOLDOWN_MS;
}

/**
 * Fire-and-forget freshness for an ALREADY-resolved member: if their role cache
 * is older than the TTL, re-pull live Discord roles in the background so a
 * Builder upgraded to Elite (or a removed role) reflects on their NEXT request —
 * no page latency, no re-login. The timestamp is set optimistically up front so
 * concurrent requests for the same user don't each spawn a pull; a failed pull
 * just waits out the TTL (the nightly cron is the backstop). No-op when fresh.
 */
export function backgroundRefreshDiscordRoles(
  userId: string,
  discordUserId: string,
  now: number = Date.now(),
): void {
  const last = lastPullAt.get(userId);
  if (last !== undefined && now - last < MEMBER_REFRESH_TTL_MS) return;
  lastPullAt.set(userId, now); // dedupe concurrent requests before the await
  void pullDiscordRoles(userId, discordUserId, now).catch((error) => {
    console.error("[discord] background role refresh failed:", error);
  });
}

export interface PullResult {
  /** True when discordRolesJson was refreshed from a confirmed Discord response. */
  synced: boolean;
  /** Discord-role-derived access level from the freshly pulled roles (0 if none/error). */
  level: number;
}

/**
 * Pull a user's LIVE Discord roles into discordRolesJson — the import path that
 * lets an existing Discord member claim app access without a purchase.
 *
 * Revocation-safe: writes ONLY on a confirmed Discord response (200 real roles,
 * or 404 → []). On any error it SKIPS the write (never wipes a cached role on a
 * transient failure). Never lowers the payment `permissionLevel` floor — the
 * session callback computes MAX(payment, discordRoleLevel(roles)) live, so the
 * stored floor stays a pure payment signal and role revocation is handled by the
 * live term. `now` is injected so tests/scripts stay deterministic.
 */
export async function pullDiscordRoles(
  userId: string,
  discordUserId: string,
  now: number = Date.now(),
): Promise<PullResult> {
  const fetched = await fetchDiscordRolesResult(discordUserId);
  if (fetched.kind === "error") {
    // Do not write, do not lock out — caller falls back to the payment floor.
    return { synced: false, level: 0 };
  }
  const rolesJson = JSON.stringify(fetched.roles);
  // Promote the Director role to DB admin so the canonical admin gates
  // (isAdminSession / requireAdmin) pass — their fast path requires
  // `User.role === "admin"` before the live isDirectorAdmin() check runs, so a
  // Director who only ever got the role in Discord was never admin. Promote
  // only (never auto-demote here): isDirectorAdmin() still live-checks Discord
  // on every admin call, so losing the role revokes access even if the DB flag
  // lingers.
  const isDirector = fetched.roles.includes(DIRECTOR_ROLE_ID);
  await db.user.update({
    where: { id: userId },
    data: { discordRolesJson: rolesJson, ...(isDirector ? { role: "admin" } : {}) },
  });
  lastPullAt.set(userId, now);
  return { synced: true, level: discordRoleLevel(rolesJson) };
}

