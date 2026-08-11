// Single read helper for the unified Tool model. The toolkit page, the
// dashboard tool strip, and the member search index all read through here so
// the select shape + audience/kind coercion live in exactly one place.
//
// Server-only: imports the Prisma client. Do not import from a client component.

import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { isAdminSession } from "@/lib/access-control";
import {
  isToolAudience,
  isToolKind,
  type PublicTool,
  type ToolAudience,
} from "@/lib/tools-config";

// The columns every tool surface needs. Kept in one place so the public
// payload shape (PublicTool) and the DB select never drift apart.
const PUBLIC_TOOL_SELECT = {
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
} as const;

// Raw row -> serializable PublicTool. The DB columns are free strings/enums;
// coerce to the public unions, defaulting unknown audiences to server_owner
// and unknown kinds to TOOL so a bad row never crashes a card render.
function toPublicTool(row: {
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
}): PublicTool {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    url: row.url,
    kind: isToolKind(row.kind) ? row.kind : "TOOL",
    downloadUrl: row.downloadUrl,
    audience: isToolAudience(row.audience) ? row.audience : "server_owner",
    category: row.category,
    iconKey: row.iconKey,
    featured: row.featured,
    position: row.position,
  };
}

// Shared ordering: audience tab, then curated position, then name as a stable
// tiebreaker. Matches the existing /api/tools + /toolkit ordering.
const TOOL_ORDER_BY = [
  { audience: "asc" },
  { position: "asc" },
  { name: "asc" },
] as const;

// A member tool may point at an admin-only surface (e.g. the in-house "Hermes
// AI" blog agent stores url "/admin/blog"). Admins reach it directly; a normal
// member who clicked it just got bounced to the homepage by requireAdmin. Never
// hand a non-admin an admin link: send them to the public equivalent, or drop
// the tool if it has none. This is the single access chokepoint for every tool
// surface (toolkit, dashboard strip, search index).
// Canonical copy for the in-house AI agent: describe what Hermes IS, not the
// admin surface it runs from, and don't claim it authors the public blog (we
// don't advertise that guides are AI-drafted). Kept in code because the tool is
// a fixed-purpose constant, so the fix is live without a DB re-seed.
const HERMES_DESCRIPTION =
  "Our in-house AI writing assistant, tuned for FiveM server, store, and monetization topics.";

function resolveToolForViewer(tool: PublicTool, isAdmin: boolean): PublicTool | null {
  // The Blog OS / Hermes agent: normalize its member-facing copy, and point a
  // non-admin at the public blog it publishes to (an admin keeps the deep link).
  if (tool.url.startsWith("/admin/blog")) {
    return {
      ...tool,
      url: isAdmin ? tool.url : "/blog",
      description: HERMES_DESCRIPTION,
    };
  }
  if (isAdmin || !tool.url.startsWith("/admin")) return tool;
  // Any other admin-only tool has no public equivalent — hide it from members.
  return null;
}

/**
 * All published tools for one audience tab, in display order.
 * Pass `null`/omit to get every published tool across all audiences (used by
 * the toolkit hub and the unified search index).
 */
export async function getToolsForAudience(
  audience?: ToolAudience | null,
): Promise<PublicTool[]> {
  const rows = await db.tool.findMany({
    where: {
      published: true,
      ...(audience ? { audience } : {}),
    },
    orderBy: [...TOOL_ORDER_BY],
    select: PUBLIC_TOOL_SELECT,
  });

  const session = await getSession();
  const isAdmin = session ? await isAdminSession(session) : false;

  return rows
    .map(toPublicTool)
    .map((tool) => resolveToolForViewer(tool, isAdmin))
    .filter((tool): tool is PublicTool => tool !== null);
}

