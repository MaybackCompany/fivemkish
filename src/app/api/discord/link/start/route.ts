// Start the session-bound Discord link. Requires an authenticated user; mints a
// signed state token carrying THAT user's id and redirects to Discord OAuth.
// The callback binds Discord to this user regardless of email — see discord-link.ts.
export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { signLinkState, discordOAuth } from "@/lib/discord-link";
import { DEFAULT_LOCALE } from "@/i18n/config";

export async function GET(req: NextRequest): Promise<NextResponse> {
  const origin = req.nextUrl.origin;
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.redirect(
      new URL(`/${DEFAULT_LOCALE}/login?next=/${DEFAULT_LOCALE}/account`, origin),
    );
  }

  const cfg = discordOAuth();
  if (!cfg.ok) {
    return NextResponse.redirect(new URL(`/${DEFAULT_LOCALE}/account?discord=config_error`, origin));
  }

  const nextPath = req.nextUrl.searchParams.get("next") || `/${DEFAULT_LOCALE}/account`;
  const state = signLinkState(session.user.id, nextPath);

  const authorize = new URL("https://discord.com/api/oauth2/authorize");
  authorize.searchParams.set("client_id", cfg.clientId);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", "identify"); // only need the Discord user id
  authorize.searchParams.set("redirect_uri", cfg.redirectUri);
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("prompt", "consent");
  return NextResponse.redirect(authorize.toString());
}

