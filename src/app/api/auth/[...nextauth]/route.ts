import { handlers } from "@/lib/auth";
import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = /(?:^|;\s*)(?:__Secure-)?(?:authjs|next-auth)\.session-token(?:\.\d+)?=/;

/**
 * A public page always asks Auth.js for `/api/auth/session`. When no session
 * cookie exists, the truthful answer is already known and does not require a
 * database connection. Keep every other Auth.js GET path, and every request
 * carrying a session cookie, on the canonical handler so real auth failures
 * are never hidden.
 */
export async function GET(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const cookie = request.headers.get("cookie") ?? "";
  if (pathname === "/api/auth/session" && !SESSION_COOKIE.test(cookie)) {
    return NextResponse.json(null, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  }
  return handlers.GET(request);
}

export const POST = handlers.POST;
