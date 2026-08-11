// Shared config for the curated Tools registry (the Tool model). Single source
// of truth for the audience taxonomy, used by the public API, the /tools hub,
// the Library tools section, the admin CRUD UI, and the seed script.

export const TOOL_AUDIENCES = [
  "server_owner",
  "tebex",
  "developer",
  "ai",
] as const;

export type ToolAudience = (typeof TOOL_AUDIENCES)[number];

export function isToolAudience(value: unknown): value is ToolAudience {
  return (
    typeof value === "string" &&
    (TOOL_AUDIENCES as readonly string[]).includes(value)
  );
}

// ─── Tool kind taxonomy ──────────────────────────────────────
// Mirrors the Prisma `ToolKind` enum. Kept as a plain string union here so
// server + client modules can share it without importing the generated client.
//   TOOL     — external product/utility (click-through to `url`)
//   DOWNLOAD — downloadable starter asset (Lua template); file at `downloadUrl`
//   LINK     — curated documentation / reference link (opens in a new tab)
export const TOOL_KINDS = ["TOOL", "DOWNLOAD", "LINK"] as const;

export type ToolKind = (typeof TOOL_KINDS)[number];

export function isToolKind(value: unknown): value is ToolKind {
  return (
    typeof value === "string" && (TOOL_KINDS as readonly string[]).includes(value)
  );
}

export interface ToolAudienceMeta {
  id: ToolAudience;
  /** Tab + section label */
  label: string;
  /** One-line description of who the tab serves */
  blurb: string;
  /** Lucide icon name (kept as a string so server + client agree) */
  iconKey: string;
}

// Order here drives the tab order on /tools and the section order in /library.
export const TOOL_AUDIENCE_META: readonly ToolAudienceMeta[] = [
  {
    id: "server_owner",
    label: "Server owner",
    blurb: "Run, host, and manage a FiveM server.",
    iconKey: "Server",
  },
  {
    id: "tebex",
    label: "Tebex",
    blurb: "Monetize your server the legitimate, Cfx-compliant way.",
    iconKey: "ShoppingBag",
  },
  {
    id: "developer",
    label: "Developer",
    blurb: "Write, debug, and ship Lua resources.",
    iconKey: "Code2",
  },
  {
    id: "ai",
    label: "AI",
    blurb: "Models and assistants that speed up the build.",
    iconKey: "Sparkles",
  },
] as const;

export function audienceMeta(audience: string): ToolAudienceMeta {
  return (
    TOOL_AUDIENCE_META.find((a) => a.id === audience) ?? TOOL_AUDIENCE_META[0]
  );
}

// Public, serializable shape returned by the API and rendered in cards.
export interface PublicTool {
  id: string;
  name: string;
  description: string;
  url: string;
  kind: ToolKind;
  downloadUrl: string | null;
  audience: ToolAudience;
  category: string;
  iconKey: string | null;
  featured: boolean;
  position: number;
}

