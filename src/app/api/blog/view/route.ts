import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { promoteDueScheduledArticles } from "@/lib/blog-public";
import { authRateLimitKey, checkAuthRateLimit } from "@/lib/auth-rate-limit";
import { ANALYTICS_CONSENT_COOKIE } from "@/lib/consent";

// POST /api/blog/view { slug } — real per-article view counter for the admin
// blog dashboard. Deliberately coarse: one count per request, rate-limited
// per IP+slug so refresh-spam and casual bots can't inflate numbers. No fake
// analytics, no third-party trackers.

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export async function POST(req: NextRequest) {
  if (req.cookies.get(ANALYTICS_CONSENT_COOKIE)?.value !== "accepted") {
    return NextResponse.json({ ok: true, counted: false });
  }

  let slug = "";
  try {
    const body = (await req.json()) as { slug?: unknown };
    slug = typeof body.slug === "string" ? body.slug : "";
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!SLUG_RE.test(slug) || slug.length > 120) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  let sharedRate: Awaited<ReturnType<typeof checkAuthRateLimit>>;
  try {
    sharedRate = await checkAuthRateLimit(
      "public_view",
      authRateLimitKey(req, `blog:${slug}`),
    );
  } catch {
    sharedRate = { allowed: false, unavailable: true, retryAfter: 60 };
  }
  if (!sharedRate.allowed) {
    return NextResponse.json(
      { ok: false, counted: false },
      {
        status: sharedRate.unavailable ? 503 : 429,
        headers: { "Retry-After": String(sharedRate.retryAfter ?? 60) },
      },
    );
  }

  const ip = authRateLimitKey(req);
  // 2 counts per IP+slug per 10 minutes: a reread counts, a refresh loop doesn't.
  const limited = checkRateLimit(`blogview:${ip}:${slug}`, 2, 10 * 60_000);
  if (!limited.allowed) {
    return NextResponse.json({ ok: true, counted: false });
  }

  // If this is a due scheduled article and the cron has not run yet, perform
  // the same conditional transition before counting. Unknown slugs and drafts
  // remain untouched.
  const counted = await promoteDueScheduledArticles(new Date(), slug)
    .then(() =>
      db.blogArticle.updateMany({
        where: { slug, status: "published" },
        data: { viewCount: { increment: 1 } },
      }),
    )
    .then((result) => result.count > 0)
    .catch(() => false);

  return NextResponse.json({ ok: true, counted });
}
