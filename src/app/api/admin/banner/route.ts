import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// Single-row site banner config. The marketing layout renders it only while
// enabled and unexpired, so visitor-facing deadlines are always real.

interface BannerBody {
  enabled?: boolean;
  message?: string;
  code?: string;
  href?: string;
  expiresAt?: string | null;
}

export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const banner = await db.siteBanner.findFirst();
  return NextResponse.json({ banner });
}

export async function PUT(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as BannerBody;
  const message = (body.message ?? "").trim().slice(0, 160);
  const code = (body.code ?? "").trim().toUpperCase().slice(0, 30);
  const href = (body.href ?? "").trim().slice(0, 200);
  const enabled = Boolean(body.enabled);

  if (enabled && !message) {
    return NextResponse.json({ error: "An enabled banner needs a message." }, { status: 400 });
  }
  if (href && !href.startsWith("/")) {
    return NextResponse.json({ error: "href must be a relative path" }, { status: 400 });
  }
  let expiresAt: Date | null = null;
  if (body.expiresAt) {
    expiresAt = new Date(body.expiresAt);
    if (Number.isNaN(expiresAt.getTime())) {
      return NextResponse.json({ error: "Invalid expiry date" }, { status: 400 });
    }
    if (enabled && expiresAt <= new Date()) {
      return NextResponse.json(
        { error: "Deadline is in the past. Real deadlines only." },
        { status: 400 },
      );
    }
  }

  const existing = await db.siteBanner.findFirst({ select: { id: true } });
  const data = { enabled, message, code, href: href || "/checkout?tier=elite&billing=yearly", expiresAt };
  const banner = existing
    ? await db.siteBanner.update({ where: { id: existing.id }, data })
    : await db.siteBanner.create({ data });

  return NextResponse.json({ ok: true, banner });
}

