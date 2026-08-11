import { NextRequest, NextResponse } from "next/server";
import { clearDatabaseSession } from "@/lib/auth-session";
import { recordAuthEvent } from "@/lib/auth-events";
import { SITE_URL } from "@/lib/seo-meta";

export async function POST(request: NextRequest) {
  await recordAuthEvent({ type: "signout.requested", request });
  await clearDatabaseSession();
  return NextResponse.json({ ok: true });
}

export async function GET(request: NextRequest) {
  await recordAuthEvent({ type: "signout.requested", request });
  await clearDatabaseSession();
  // Canonical origin, never request.url: behind the cloudflared tunnel the
  // origin host is localhost:3001, which leaked into user-facing redirects
  // (same bug as /r/[code], fixed 2026-07-17).
  return NextResponse.redirect(new URL("/", SITE_URL));
}

