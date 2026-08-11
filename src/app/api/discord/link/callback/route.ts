// Discord OAuth callback for the session-bound link flow. Verifies the signed
// state, re-asserts that the live session is STILL the user who started the
// flow, exchanges the code for the Discord user id, and writes it to THAT user
// — never to whoever an email match would have resolved. Then imports/pushes
// roles so access reflects immediately.
export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { verifyLinkState, discordOAuth } from "@/lib/discord-link";
import { pullDiscordRoles } from "@/lib/discord";
import { syncUserRoles } from "@/lib/discord-roles";

type LinkStatus =
  | "linked"
  | "already_linked"
  | "cancelled"
  | "config_error"
  | "link_failed";

function back(origin: string, nextPath: string, status: LinkStatus): NextResponse {
  const url = new URL(nextPath.startsWith("/") ? nextPath : "/account", origin);
  url.searchParams.set("discord", status);
  return NextResponse.redirect(url);
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const origin = req.nextUrl.origin;
  const sp = req.nextUrl.searchParams;

  const state = verifyLinkState(sp.get("state"));
  if (!state) return back(origin, "/account", "link_failed");

  // The link must attach to the user who STARTED the flow. Re-read the live
  // session and require it to match the state's user id — a mismatch (logged
  // out, or switched accounts mid-flow) aborts rather than linking the wrong one.
  const session = await getSession();
  if (!session?.user?.id || session.user.id !== state.u) {
    return back(origin, state.n, "link_failed");
  }

  if (sp.get("error")) return back(origin, state.n, "cancelled");
  const code = sp.get("code");
  if (!code) return back(origin, state.n, "link_failed");

  const cfg = discordOAuth();
  if (!cfg.ok) return back(origin, state.n, "config_error");

  // Exchange the authorization code for an access token.
  const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: cfg.redirectUri,
    }),
  });
  if (!tokenRes.ok) return back(origin, state.n, "link_failed");
  const token = (await tokenRes.json()) as { access_token?: string };
  if (!token.access_token) return back(origin, state.n, "link_failed");

  // Resolve the Discord user id.
  const meRes = await fetch("https://discord.com/api/users/@me", {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  if (!meRes.ok) return back(origin, state.n, "link_failed");
  const me = (await meRes.json()) as { id?: string };
  const discordId = me.id;
  if (!discordId) return back(origin, state.n, "link_failed");

  // Reject linking a Discord account already attached to a DIFFERENT user
  // (discordId is @unique, so the write would throw anyway — fail clean instead).
  const existing = await db.user.findUnique({ where: { discordId }, select: { id: true } });
  if (existing && existing.id !== state.u) {
    return back(origin, state.n, "already_linked");
  }

  await db.user.update({ where: { id: state.u }, data: { discordId } });

  // Push earned roles (site -> Discord) and import live roles (Discord -> site)
  // so the member's access updates without waiting for the next login/cron.
  // Non-fatal: the signIn event + nightly cron re-sync if either call fails.
  try {
    await syncUserRoles(state.u);
  } catch {
    /* re-synced on next login/cron */
  }
  try {
    await pullDiscordRoles(state.u, discordId);
  } catch {
    /* re-synced on next login/cron */
  }

  return back(origin, state.n, "linked");
}

