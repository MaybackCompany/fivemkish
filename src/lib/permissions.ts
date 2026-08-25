import { cache } from "react";
import type { Session } from "next-auth";
import { cookies } from "next/headers";
import { db } from "./db";
import { AUTH_SESSION_COOKIE_NAMES } from "./auth-session";
import { foldSessionLevel } from "./discord-roles";
import { isAdmin } from "./admin-decision";
import { backgroundRefreshDiscordRoles } from "./discord";

// Require both NODE_ENV=development AND explicit opt-in to prevent accidental bypass in production
const isDev =
  process.env.NODE_ENV === "development" &&
  process.env.ENABLE_DEV_AUTH_BYPASS === "true";

// Fake dev session so admin works without Discord OAuth locally
const DEV_SESSION: Session = {
  user: {
    id: "dev-admin",
    name: "Dev Admin",
    username: "dev_admin",
    email: "dev@localhost",
    image: null,
    avatarUrl: null,
    role: "admin",
  },
  discordId: "000000000000000000",
  role: "admin",
  permissionLevel: 5,
  isLifetime: true,
  expires: "2099-01-01T00:00:00.000Z",
};

/**
 * Read the raw session-token cookie value, trying every candidate name. The
 * tunnel can cause Auth.js to set either the `__Secure-` or plain name, so we
 * must not assume a single one — we return the first present value.
 */
async function getSessionTokenFromCookie(): Promise<string | null> {
  const jar = await cookies();
  for (const name of AUTH_SESSION_COOKIE_NAMES) {
    const value = jar.get(name)?.value;
    if (value) return value;
  }
  return null;
}

type SessionUserRow = {
  id: string;
  email: string | null;
  username: string | null;
  displayName: string | null;
  name: string | null;
  avatar: string | null;
  image: string | null;
  role: string;
  permissionLevel: number;
  discordId: string | null;
  discordRolesJson: string | null;
  selectedPath: string | null;
  isLifetime: boolean;
  disabledAt: Date | null;
};

/**
 * Look up the live DB Session row for a raw session-token cookie and project it
 * into a fully-hydrated `Session`. Returns null if the row is missing, revoked,
 * expired, or the user is disabled. This is the SINGLE source of session truth
 * for BOTH OAuth (Auth.js-created rows) AND email/password (manually-created
 * rows in password-login) — neither path is privileged here.
 */
async function hydrateSessionFromToken(token: string): Promise<Session | null> {
  const row = await db.session.findUnique({
    where: { sessionToken: token },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          username: true,
          displayName: true,
          name: true,
          avatar: true,
          image: true,
          role: true,
          permissionLevel: true,
          discordId: true,
          discordRolesJson: true,
          selectedPath: true,
          isLifetime: true,
          disabledAt: true,
        },
      },
    },
  });

  if (!row || row.revokedAt || row.expires.getTime() <= Date.now()) return null;
  const user = row.user as SessionUserRow;
  if (user.disabledAt) return null;

  let serverDiscordRoleIds: string[] = [];
  try {
    const parsed: unknown = JSON.parse(user.discordRolesJson ?? "[]");
    if (Array.isArray(parsed)) {
      serverDiscordRoleIds = parsed.filter(
        (role): role is string => typeof role === "string",
      );
    }
  } catch {
    serverDiscordRoleIds = [];
  }

  if (user.discordId && process.env.NODE_ENV !== "test") {
    backgroundRefreshDiscordRoles(user.id, user.discordId);
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      username: user.username,
      name: user.displayName ?? user.name ?? user.username,
      image: user.avatar ?? user.image,
      avatarUrl: user.avatar ?? user.image,
      role: user.role,
    },
    discordId: user.discordId ?? undefined,
    role: user.role,
    // Fold the Discord-role-derived level in, mirroring the Auth.js session()
    // callback. Without this, the DB-cookie path (every server getSession) saw
    // only the PAYMENT floor — so a member whose tier comes from a Discord role
    // (no paid sub) resolved as non-member server-side and got bounced from
    // paid surfaces, even while the client nav (which folds it) showed ELITE.
    // ONE definition of this fold now lives in discord-roles.foldSessionLevel,
    // shared with the OAuth session() callback and the EntitlementResolver seam.
    permissionLevel: foldSessionLevel(user.permissionLevel, user.discordRolesJson),
    isLifetime: user.isLifetime,
    serverDiscordRoleIds,
    selectedPath: user.selectedPath,
    expires: row.expires.toISOString(),
  };
}

/**
 * Get the current session. Both OAuth and email/password use the database
 * session strategy, so the signed cookie + live Session row are the canonical
 * source for both login methods. Reading Auth.js first only repeated the same
 * database work and ran its session callbacks before this required validation.
 *
 * Security is unchanged: every path validates the Session row exists, is not
 * revoked, is not expired, and the user is not disabled.
 */
// Request-cached: the dashboard hydrates the session many times per paint;
// React cache() dedupes getSession to a single DB/auth round-trip per RSC pass.
export const getSession = cache(async () => {
  const token = await getSessionTokenFromCookie();

  if (token) {
    const hydrated = await hydrateSessionFromToken(token);
    if (hydrated) return hydrated;
  }

  if (isDev) return DEV_SESSION;
  return null;
});

/**
 * Require admin. The Discord Director role is the SOLE source of truth:
 * a request is admin iff the signed-in user currently holds the Director
 * role in the guild (verified live, server-side, against Discord). The DB
 * `User.role` column is NOT trusted on its own — it can drift or be set by
 * other paths, so it can never by itself grant admin.
 *
 * Fail-closed: any Discord API failure yields non-admin (isDirectorAdmin
 * returns false), so an outage denies rather than grants.
 *
 * Emergency fallback (OFF by default): set ADMIN_DB_ROLE_FALLBACK=true to let
 * a user whose DB role is already "admin" through when the live Director check
 * comes back negative. Intended only to recover admin access during a Discord
 * outage; leave unset in normal production so Director is the only path.
 */
export async function requireAdmin() {
  if (isDev) return DEV_SESSION;
  const session = await getSession();
  // Thin wrapper over the ONE admin decision: same break-glass → role fast-path
  // → live Director → ADMIN_DB_ROLE_FALLBACK order as before, now via the shared
  // seam. `allowDbFallback: true` keeps the emergency escape hatch. Returns the
  // session when admin, else null — unchanged throw/return semantics.
  return (await isAdmin(session, { allowDbFallback: true })) ? session : null;
}

/**
 * Explicit Director-only gate (no DB-role fallback). Use for the most
 * sensitive admin actions where even the emergency fallback is undesirable.
 */
export async function requireDirectorAdmin() {
  if (isDev) return DEV_SESSION;
  const session = await getSession();
  // Same wrapper, `allowDbFallback: false` — break-glass + live Director ONLY,
  // NO ADMIN_DB_ROLE_FALLBACK. This is the divergence that must survive: where
  // requireAdmin grants under the DB-fallback edge, this still denies.
  return (await isAdmin(session, { allowDbFallback: false })) ? session : null;
}

/**
 * Check if user has at least the given permission level. In dev mode always passes.
 */
export async function requirePermission(level: number) {
  if (isDev) return DEV_SESSION;
  const session = await getSession();
  if (!session) return null;
  if (session.permissionLevel < level) return null;
  return session;
}
