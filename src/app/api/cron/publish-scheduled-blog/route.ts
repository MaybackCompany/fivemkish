import { NextRequest, NextResponse } from "next/server";
import { promoteDueScheduledArticles } from "@/lib/blog-public";

export const dynamic = "force-dynamic";

// GET /api/cron/publish-scheduled-blog — authenticated, idempotent promotion
// of due Blog OS articles. Public queries have a due-time visibility fallback,
// so a delayed cron never makes a scheduled article late.
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json({ ok: false, error: "CRON_SECRET not set" }, { status: 503 });
  }
  if (req.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const promoted = await promoteDueScheduledArticles(new Date());
    return NextResponse.json({ ok: true, promoted });
  } catch (error) {
    console.error("[publish-scheduled-blog] Promotion failed:", error);
    return NextResponse.json({ ok: false, error: "Internal server error" }, { status: 500 });
  }
}
