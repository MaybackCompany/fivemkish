import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isToolAudience, isToolKind, type PublicTool } from "@/lib/tools-config";

// GET /api/tools — published tools for the public Tools hub + Library.
// Optional ?audience=server_owner|tebex|developer|ai filters to one tab.
export async function GET(req: NextRequest) {
  const audienceParam = req.nextUrl.searchParams.get("audience");
  const audience = isToolAudience(audienceParam) ? audienceParam : null;

  // The migration adding the Tool.kind/downloadUrl columns may be UNAPPLIED on
  // the live DB, in which case this select 500s. Mirror the dashboard page's
  // degrade-to-empty pattern: log server-side and return an empty array (200)
  // so the Tools hub / Library render their empty state instead of an error.
  let tools: {
    id: string;
    name: string;
    description: string;
    url: string;
    kind: string;
    downloadUrl: string | null;
    audience: string;
    category: string;
    iconKey: string | null;
    featured: boolean;
    position: number;
  }[];
  try {
    tools = await db.tool.findMany({
      where: { published: true, ...(audience ? { audience } : {}) },
      orderBy: [{ audience: "asc" }, { position: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        description: true,
        url: true,
        kind: true,
        downloadUrl: true,
        audience: true,
        category: true,
        iconKey: true,
        featured: true,
        position: true,
      },
    });
  } catch (error) {
    console.error("[api/tools] tool query failed; returning empty list", error);
    return NextResponse.json([] satisfies PublicTool[]);
  }

  // The DB columns are free strings/enums; coerce to the audience + kind unions
  // for the public payload, defaulting unknown values to server_owner / TOOL.
  const payload: PublicTool[] = tools.map((t) => ({
    ...t,
    kind: isToolKind(t.kind) ? t.kind : "TOOL",
    audience: isToolAudience(t.audience) ? t.audience : "server_owner",
  }));

  return NextResponse.json(payload);
}

