import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { isToolAudience } from "@/lib/tools-config";

const TOOL_KINDS = ["TOOL", "DOWNLOAD", "LINK"] as const;
function isToolKind(value: unknown): value is (typeof TOOL_KINDS)[number] {
  return typeof value === "string" && (TOOL_KINDS as readonly string[]).includes(value);
}

// PATCH /api/admin/tools/[id] — partial update, incl. reorder via `position`
// and audience move (admin only).
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const existing = await db.tool.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const data: Record<string, unknown> = {};
  if (typeof body.name === "string" && body.name.trim()) data.name = body.name.trim();
  if (typeof body.description === "string") data.description = body.description;
  if (typeof body.url === "string" && body.url.trim()) data.url = body.url.trim();
  if (isToolKind(body.kind)) data.kind = body.kind;
  if (body.downloadUrl !== undefined) {
    data.downloadUrl = body.downloadUrl ? String(body.downloadUrl).trim() : null;
  }
  if (isToolAudience(body.audience)) data.audience = body.audience;
  if (typeof body.category === "string") data.category = body.category.trim();
  if (body.iconKey !== undefined) {
    data.iconKey = body.iconKey ? String(body.iconKey).trim() : null;
  }
  if (body.featured !== undefined) data.featured = Boolean(body.featured);
  if (body.published !== undefined) data.published = Boolean(body.published);
  if (body.position !== undefined) {
    const pos = Number.parseInt(String(body.position), 10);
    if (!Number.isNaN(pos)) data.position = Math.max(0, pos);
  }

  const updated = await db.tool.update({ where: { id }, data });
  return NextResponse.json(updated);
}

// DELETE /api/admin/tools/[id] (admin only).
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const existing = await db.tool.findUnique({ where: { id }, select: { id: true } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.tool.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

