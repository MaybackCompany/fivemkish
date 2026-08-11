import type { Session } from "next-auth";
import { getSession } from "@/lib/permissions";

/**
 * Classroom Forge admin gate (Phase 5) — Kishi-ONLY.
 *
 * Classroom content mutations are TIGHTER than the site's Director-role admin:
 * only a Discord user id in the `CLASSROOM_ADMIN_DISCORD_IDS` allowlist may
 * write. This is NOT the Director role and NOT a username. The id value is
 * env-only and is never hardcoded in source.
 *
 * Fail closed: an empty/unset allowlist, a session with no linked Discord id,
 * or no session at all all DENY.
 */

/**
 * Parse the allowlist from `CLASSROOM_ADMIN_DISCORD_IDS`: split on commas,
 * trim, drop empties. Unset/empty env → [] → deny all.
 */
export function parseClassroomAdminIds(): string[] {
  const raw = process.env.CLASSROOM_ADMIN_DISCORD_IDS ?? "";
  return raw
    .split(",")
    .map((id) => id.trim())
    .filter((id) => id.length > 0);
}

/**
 * True ONLY when the session's live Discord id is in the parsed allowlist.
 *
 * The Discord id is read from `session.discordId` — the canonical session field
 * (typed in src/types/next-auth.d.ts) that BOTH session-hydration paths populate
 * from `User.discordId`: the OAuth callback (src/lib/auth.ts) and the DB-cookie
 * path (src/lib/permissions.ts hydrateSessionFromToken). It is server-resolved
 * from the session-token row, so it cannot be spoofed by the client.
 *
 * Fail closed: no session, no linked Discord id, or an empty allowlist → false.
 */
export async function isClassroomAdmin(session: Session | null): Promise<boolean> {
  const discordId = session?.discordId;
  if (!discordId) return false;
  const allow = parseClassroomAdminIds();
  if (allow.length === 0) return false; // DENY ALL when unconfigured
  return allow.includes(discordId);
}

/**
 * Route gate: resolve the current session and return it ONLY when the viewer is
 * a classroom admin, else null. Every classroom admin mutation calls this first.
 */
export async function requireClassroomAdmin(): Promise<Session | null> {
  const session = await getSession();
  return (await isClassroomAdmin(session)) ? session : null;
}

