import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { isToolAudience, type ToolAudience } from "@/lib/tools-config";

const TOOL_KINDS = ["TOOL", "DOWNLOAD", "LINK"] as const;
type ToolKind = (typeof TOOL_KINDS)[number];
function isToolKind(value: unknown): value is ToolKind {
  return typeof value === "string" && (TOOL_KINDS as readonly string[]).includes(value);
}

// GET /api/admin/tools — list every tool (published or not), admin only.
export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const tools = await db.tool.findMany({
    orderBy: [{ audience: "asc" }, { position: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json(tools);
}

// POST /api/admin/tools — create a tool (admin only).
export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const url = String(body.url ?? "").trim();
  const kind: ToolKind = isToolKind(body.kind) ? body.kind : "TOOL";
  const downloadUrl = body.downloadUrl ? String(body.downloadUrl).trim() : null;
  const audience: ToolAudience = isToolAudience(body.audience)
    ? body.audience
    : "server_owner";

  if (!name) return NextResponse.json({ error: "Name is required" }, { status: 400 });
  if (!url) return NextResponse.json({ error: "A URL is required" }, { status: 400 });

  // New tools go to the end of their audience group.
  const last = await db.tool.findFirst({
    where: { audience },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  const tool = await db.tool.create({
    data: {
      name,
      description: body.description ? String(body.description) : "",
      url,
      kind,
      downloadUrl,
      audience,
      category: body.category ? String(body.category).trim() : "",
      iconKey: body.iconKey ? String(body.iconKey).trim() : null,
      featured: Boolean(body.featured),
      published: body.published === undefined ? true : Boolean(body.published),
      position: (last?.position ?? -1) + 1,
    },
  });

  return NextResponse.json(tool, { status: 201 });
}

