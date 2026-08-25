import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { CRAWLER_UA } from "@/lib/crawler-ua";
import {
  decodeFirstTouch,
  goDestination,
  isGoTarget,
  FIRST_TOUCH_COOKIE,
} from "@/lib/attribution";
import { SITE_URL } from "@/lib/seo-meta";
import { ANALYTICS_CONSENT_COOKIE } from "@/lib/consent";

// GET /go/<target> — tagged outbound links to the configured external channels.
//
// T1.11. These channels were linked with bare hrefs, so we could not tell how many
// people we sent to each, and the return trip carried no tag to match against.
// Channel performance was arguable, never measurable — and H1 of the 60-90 day
// test is stated per channel.
//
// Why a server route rather than an onClick handler: a click handler misses
// middle-click, "copy link address", and every share of the link afterwards,
// and it dies with JS disabled or blocked. The redirect counts all of them.
//
// Bot hits are redirected but never counted. An unfiltered click count is worse
// than none: it reads as authoritative while crawlers silently inflate whichever
// channel is linked from the most pages.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ target: string }>;
}

export async function GET(request: Request, context: RouteContext): Promise<NextResponse> {
  const { target } = await context.params;

  // Unknown target: send them somewhere real rather than erroring at someone who
  // clicked a link we published. SITE_URL, never request.url — behind the
  // cloudflared tunnel the request host is localhost:3001, which is how vanity
  // referral links once redirected people to https://localhost:3001 (see
  // src/app/r/[code]/route.ts).
  if (!isGoTarget(target)) {
    return NextResponse.redirect(new URL("/", SITE_URL), 302);
  }

  const ua = request.headers.get("user-agent") ?? "";
  const isBot = CRAWLER_UA.test(ua);
  const cookieHeader = request.headers.get("cookie");
  const analyticsConsent =
    readCookie(cookieHeader, ANALYTICS_CONSENT_COOKIE) === "accepted";

  if (!isBot && analyticsConsent) {
    try {
      const referer = request.headers.get("referer");
      const firstTouch = decodeFirstTouch(
        // Route handlers get cookies as a raw header here; parsing just the one
        // we need avoids pulling next/headers into this hot path.
        readCookie(cookieHeader, FIRST_TOUCH_COOKIE),
      );

      await db.outboundClick.create({
        data: {
          target,
          firstTouchSource: firstTouch?.source ?? null,
          referer: referer?.slice(0, 400) ?? null,
          country: request.headers.get("cf-ipcountry")?.slice(0, 8) ?? null,
        },
      });
    } catch (err) {
      // A measurement failure must never cost the click. The visitor gets to
      // Discord either way; we lose one row and log it.
      console.error("[go] click log failed:", err);
    }
  }

  return NextResponse.redirect(goDestination(target), 302);
}

/** Minimal cookie reader: exact-name match on a raw Cookie header. */
function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}
