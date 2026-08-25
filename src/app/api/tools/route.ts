import { NextRequest, NextResponse } from "next/server";
import { viewerGate } from "@/components/access/gate";
import { isToolAudience } from "@/lib/tools-config";
import { getToolsForAudience } from "@/lib/tools-query";

// GET /api/tools — published tools for the public Tools hub + Library.
// Optional ?audience=server_owner|tebex|developer|ai filters to one tab.
export async function GET(req: NextRequest) {
  const gate = await viewerGate();
  if (!gate.authenticated) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (gate.stateOf("tools") !== "unlocked") {
    return NextResponse.json({ error: "Tools access required" }, { status: 403 });
  }

  const audienceParam = req.nextUrl.searchParams.get("audience");
  const audience = isToolAudience(audienceParam) ? audienceParam : null;

  // The migration adding the Tool.kind/downloadUrl columns may be UNAPPLIED on
  // the live DB, in which case this select 500s. Mirror the dashboard page's
  // degrade-to-empty pattern: log server-side and return an empty array (200)
  // so the Tools hub / Library render their empty state instead of an error.
  try {
    const tools = await getToolsForAudience(audience, gate.entitlement.isAdmin);
    return NextResponse.json(tools);
  } catch (error) {
    console.error("[api/tools] tool query failed; returning empty list", error);
    return NextResponse.json([]);
  }
}
