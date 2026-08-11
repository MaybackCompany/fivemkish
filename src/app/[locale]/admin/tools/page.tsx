export const dynamic = "force-dynamic";

import { db } from "@/lib/db";
import ToolsAdminClient, { type ToolRow } from "./ToolsAdminClient";

export default async function AdminToolsPage() {
  const tools = await db.tool.findMany({
    orderBy: [{ audience: "asc" }, { position: "asc" }, { createdAt: "desc" }],
  });

  // Serialize Date fields for the client component.
  const rows = JSON.parse(JSON.stringify(tools)) as ToolRow[];
  return <ToolsAdminClient initialTools={rows} />;
}

