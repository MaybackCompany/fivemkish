import { NextResponse } from "next/server";
import { SITE_URL } from "@/lib/seo-meta";

// Vanity referral links: /r/<code> 302s to /?ref=<code>. The follow-up
// request runs through src/proxy.ts, which validates the code again and
// writes the qu_ref attribution cookie (same pattern as direct ?ref= links).
// Mirrors the proxy's code pattern — keep the two in sync.
//
// The redirect MUST target the canonical public origin, never request.url:
// behind the cloudflared tunnel the origin request host is localhost:3001,
// so `new URL("/", request.url)` sent every affiliate's shared vanity link
// to https://localhost:3001/?ref=... (live bug, affiliate report 2026-07-17).
const REFERRAL_CODE_PATTERN = /^[A-Za-z0-9_-]{4,64}$/;

interface RouteContext {
  params: Promise<{ code: string }>;
}

export async function GET(
  _request: Request,
  context: RouteContext,
): Promise<NextResponse> {
  const { code } = await context.params;
  const target = new URL("/", SITE_URL);
  if (REFERRAL_CODE_PATTERN.test(code)) {
    target.searchParams.set("ref", code);
  }
  return NextResponse.redirect(target, 302);
}

