import { NextRequest, NextResponse } from "next/server";
import { renderMarkdown } from "@/lib/markdown";
import { requireAdmin } from "@/lib/permissions";

export const dynamic = "force-dynamic";

// POST /api/admin/blog/preview — render editor markdown through the exact
// pipeline the public article uses (shortcodes + sanitizer), so the editor
// preview can never drift from production output.
export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = (await req.json().catch(() => null)) as { md?: string } | null;
  const md = typeof body?.md === "string" ? body.md.slice(0, 200_000) : "";
  return NextResponse.json({ html: renderMarkdown(md) });
}

