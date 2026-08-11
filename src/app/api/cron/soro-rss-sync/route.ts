import { NextResponse } from "next/server";
import { importSoroDrafts } from "@/lib/soro-import";

// Pulls the Soro RSS feed and creates any new articles as Blog OS DRAFTS.
// Scheduled by scripts/cron-runner.mjs (pm2 "fmc-cron") with the CRON_SECRET
// bearer. Idempotent: existing slugs are skipped, so re-running is safe.

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    // Fail closed: no secret configured means the endpoint must not run.
    return NextResponse.json({ ok: false, error: "CRON_SECRET not set" }, { status: 503 });
  }
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const summary = await importSoroDrafts();
  return NextResponse.json(summary, { status: summary.ok ? 200 : 502 });
}

