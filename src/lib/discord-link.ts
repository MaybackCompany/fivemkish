// Session-bound Discord linking. NextAuth's signIn("discord") links by EMAIL
// match (allowDangerousEmailAccountLinking), so a member whose Discord email
// differs from their site login can attach Discord to the wrong account. This
// flow instead binds the OAuth result to the user who STARTED it, carried in a
// tamper-proof signed state token (HMAC over AUTH_SECRET), never by email.
import { createHmac, timingSafeEqual } from "crypto";

const SECRET = process.env.AUTH_SECRET ?? "";
const TTL_MS = 10 * 60 * 1000; // a link round-trip is seconds; 10 min is slack.

/**
 * Only keep same-origin relative paths in OAuth state. A value beginning with
 * `//` is protocol-relative and would become an external redirect when passed
 * to `new URL`, while backslashes/control characters are interpreted
 * inconsistently across URL parsers.
 */
export function safeLinkReturnPath(value: unknown): string {
  if (typeof value !== "string") return "/account";
  if (!value.startsWith("/") || value.startsWith("//")) return "/account";
  if (value.includes("\\") || /[\u0000-\u001F\u007F]/u.test(value)) return "/account";
  return value;
}

export interface LinkState {
  /** User id that initiated the link — the ONLY account Discord may attach to. */
  u: string;
  /** Expiry (epoch ms). */
  e: number;
  /** Local return path (must start with "/"). */
  n: string;
}

function hmac(body: string): string {
  return createHmac("sha256", SECRET).update(body).digest("base64url");
}

export function signLinkState(userId: string, nextPath: string): string {
  const n = safeLinkReturnPath(nextPath);
  const body = Buffer.from(JSON.stringify({ u: userId, e: Date.now() + TTL_MS, n })).toString("base64url");
  return `${body}.${hmac(body)}`;
}

export function verifyLinkState(token: string | null | undefined): LinkState | null {
  if (!token || !SECRET) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = hmac(body);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  let parsed: LinkState;
  try {
    parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as LinkState;
  } catch {
    return null;
  }
  if (typeof parsed.u !== "string" || typeof parsed.e !== "number") return null;
  if (parsed.e < Date.now()) return null;
  parsed.n = safeLinkReturnPath(parsed.n);
  return parsed;
}

export interface DiscordOAuthConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  ok: boolean;
}

export function discordOAuth(): DiscordOAuthConfig {
  const clientId = process.env.AUTH_DISCORD_ID ?? process.env.DISCORD_CLIENT_ID ?? "";
  const clientSecret = process.env.AUTH_DISCORD_SECRET ?? process.env.DISCORD_CLIENT_SECRET ?? "";
  // Fixed public base, NOT the request origin: behind the cloudflared tunnel the
  // internal origin is localhost:3001, which would never match the redirect URI
  // registered in the Discord app.
  const base = (process.env.AUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  const redirectUri = `${base}/api/discord/link/callback`;
  return { clientId, clientSecret, redirectUri, ok: Boolean(clientId && clientSecret && base) };
}
