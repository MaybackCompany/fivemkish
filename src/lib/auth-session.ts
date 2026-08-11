import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { createRawToken } from "@/lib/auth-crypto";
import { recordAuthEvent } from "@/lib/auth-events";

const SESSION_MAX_AGE_SECONDS = 90 * 24 * 60 * 60;
const AUTH_MARKER_COOKIE = "qu_auth";

const SECURE_COOKIE_NAME = "__Secure-authjs.session-token";
const PLAIN_COOKIE_NAME = "authjs.session-token";

/**
 * All session-token cookie names the read path must consider. Auth.js may set
 * either the secure-prefixed or plain name depending on how the origin sees the
 * request scheme. Under the cloudflared tunnel the origin frequently sees plain
 * HTTP even though the browser is on HTTPS, so the read path checks every
 * candidate rather than trusting a single computed name. `__Host-` is included
 * for completeness in case a future config opts into it.
 */
export const AUTH_SESSION_COOKIE_NAMES = [
  SECURE_COOKIE_NAME,
  PLAIN_COOKIE_NAME,
  "__Host-authjs.session-token",
] as const;

/**
 * Decide whether the cookie should carry the `__Secure-` prefix. This is derived
 * ONLY from server-side config (AUTH_URL / NEXTAUTH_URL / NODE_ENV) — never from
 * a client-supplied header. The browser reaches fivemcoach.com over HTTPS via the
 * cloudflared tunnel, and AUTH_URL is pinned to the https origin, so server config
 * is the authoritative source of truth.
 *
 * SECURITY: this must NOT read `x-forwarded-proto`. An attacker hitting the origin
 * directly could spoof that header to `http` and force a plaintext (non-secure)
 * session cookie, enabling session fixation. The scheme is a property of the
 * deployment, not of any individual request.
 */
export function isSecureRequestScheme(): boolean {
  const authUrl = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL ?? "";
  return authUrl.startsWith("https://") || process.env.NODE_ENV === "production";
}

/**
 * Resolve the single session-token cookie NAME to write. Derived from server
 * config only (via `isSecureRequestScheme`), so the write name is stable and
 * matches a name the read path checks.
 */
export function resolveAuthSessionCookieName(): string {
  return isSecureRequestScheme() ? SECURE_COOKIE_NAME : PLAIN_COOKIE_NAME;
}

/**
 * Alias for `resolveAuthSessionCookieName`. Kept for call sites that read the
 * write name without request context.
 */
export function getAuthSessionCookieName(): string {
  return resolveAuthSessionCookieName();
}

export async function createDatabaseSession(
  userId: string,
  request: Request,
): Promise<void> {
  const sessionToken = createRawToken();
  const expires = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);

  await db.session.create({
    data: {
      userId,
      sessionToken,
      expires,
      ipAddress:
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        request.headers.get("x-real-ip") ??
        null,
      userAgent: request.headers.get("user-agent"),
    },
  });

  // Pin the cookie name + secure flag from server config ONLY (AUTH_URL /
  // NEXTAUTH_URL / NODE_ENV). Never derive these from a client-supplied header:
  // an attacker hitting the origin directly could spoof x-forwarded-proto to
  // force a plaintext, non-secure cookie (session fixation). The read path in
  // permissions.ts checks every candidate name, so this stable write name is
  // always resolvable there.
  const cookieName = resolveAuthSessionCookieName();
  const isSecure = cookieName.startsWith("__Secure-");

  const jar = await cookies();
  jar.set(cookieName, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
    path: "/",
    expires,
  });
  jar.set(AUTH_MARKER_COOKIE, "1", {
    httpOnly: false,
    sameSite: "lax",
    secure: isSecure,
    path: "/",
    expires,
  });

  await recordAuthEvent({ type: "signin.password", userId, request });
}

export async function clearDatabaseSession(): Promise<void> {
  const jar = await cookies();

  for (const name of AUTH_SESSION_COOKIE_NAMES) {
    const token = jar.get(name)?.value;
    if (token) {
      await db.session
        .delete({ where: { sessionToken: token } })
        .catch(() => null);
    }
    jar.delete(name);
  }
  jar.delete(AUTH_MARKER_COOKIE);
}

