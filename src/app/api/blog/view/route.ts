import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

// POST /api/blog/view { slug } — real per-article view counter for the admin
// blog dashboard. Deliberately coarse: one count per request, rate-limited
// per IP+slug so refresh-spam and casual bots can't inflate numbers. No fake
// analytics, no third-party trackers.

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export async function POST(req: NextRequest) {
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

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  // 2 counts per IP+slug per 10 minutes: a reread counts, a refresh loop doesn't.
  const limited = checkRateLimit(`blogview:${ip}:${slug}`, 2, 10 * 60_000);
  if (!limited.allowed) {
    return NextResponse.json({ ok: true, counted: false });
  }

  // Only published articles accumulate views; silently ignore unknown slugs
  // so the endpoint leaks nothing about drafts.
  await db.blogArticle
    .updateMany({
      where: { slug, status: "published" },
      data: { viewCount: { increment: 1 } },
    })
    .catch(() => {});

  return NextResponse.json({ ok: true, counted: true });
}

