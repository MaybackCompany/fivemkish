// Canonical registry of external tools referenced across the roadmap,
// 7-day plan, and resource library. Verified 2026-06 (Manus research pass):
// official homepages, stable docs/download URLs, brand colors.
// Marks: /public/logos/tools/*.svg (simple-icons) or /public/logos/brands/*.
// Tools without a mark render as a brand-color monogram tile (ToolBadge).

export interface ToolInfo {
  /** Display name, e.g. "HeidiSQL" */
  name: string;
  /** Primary click-through: official docs or download page */
  url: string;
  /** Brand color (hex) — monogram tile bg + accents */
  color: string;
  /** Path under /public to a logo mark, when we have one */
  mark?: string;
  /** One-line "why you need it" shown in cards/tooltips */
  blurb: string;
  /** Community project, not officially affiliated (renders a hint) */
  community?: boolean;
}

export type ToolId =
  | "fivem"
  | "fivem-docs"
  | "natives"
  | "cfxnatives"
  | "cfxportal"
  | "txadmin"
  | "lua"
  | "esx"
  | "qbcore"
  | "qbox"
  | "ox"
  | "ox_lib"
  | "oxmysql"
  | "ox_inventory"
  | "ox_target"
  | "mariadb"
  | "mysql"
  | "heidisql"
  | "vscode"
  | "vscode-luals"
  | "vscode-cfxlua"
  | "github"
  | "git"
  | "github-desktop"
  | "nodejs"
  | "7zip"
  | "winrar"
  | "winscp"
  | "tebex"
  | "discord";

export const TOOLS: Record<ToolId, ToolInfo> = {
  fivem: {
    name: "FiveM",
    url: "https://docs.fivem.net/docs/getting-started/setup-fivem-server/",
    color: "#F40552",
    mark: "/logos/tools/fivem.svg",
    blurb: "The GTA V multiplayer platform your server runs on.",
  },
  "fivem-docs": {
    name: "FiveM Docs",
    url: "https://docs.fivem.net/docs/",
    color: "#F40552",
    mark: "/logos/tools/fivem.svg",
    blurb: "Official Cfx.re documentation — the canonical setup and scripting reference.",
  },
  natives: {
    name: "FiveM Natives",
    url: "https://docs.fivem.net/natives/",
    color: "#F40552",
    mark: "/logos/tools/fivem.svg",
    blurb: "Official native function reference for talking to the game.",
  },
  cfxnatives: {
    name: "cfxnatives.dev",
    url: "https://cfxnatives.dev/",
    color: "#111827",
    blurb: "Community native search with fast indexing and snippets.",
    community: true,
  },
  cfxportal: {
    name: "Cfx.re Portal",
    url: "https://portal.cfx.re/",
    color: "#F40552",
    mark: "/logos/tools/fivem.svg",
    blurb: "Create and manage your server license keys.",
  },
  txadmin: {
    name: "txAdmin",
    url: "https://docs.fivem.net/docs/resources/txAdmin/",
    color: "#22C55E",
    blurb: "Server management panel — ships inside FXServer, no separate download.",
  },
  lua: {
    name: "Lua 5.4",
    url: "https://www.lua.org/manual/5.4/",
    color: "#000080",
    mark: "/logos/tools/lua.svg",
    blurb: "The language FiveM scripts are written in. 5.4 is the current runtime.",
  },
  esx: {
    name: "ESX Legacy",
    url: "https://docs.esx-framework.org/",
    color: "#F59E0B",
    mark: "/logos/brands/esx-white.webp",
    blurb: "Mature open-source RP framework with the largest legacy ecosystem.",
  },
  qbcore: {
    name: "QBCore",
    url: "https://docs.qbcore.org/qbcore-documentation/guides/windows-installation",
    color: "#39A2DB",
    mark: "/logos/brands/qbcore-mark.webp",
    blurb: "The largest QB-compatible framework ecosystem.",
  },
  qbox: {
    name: "Qbox",
    url: "https://docs.qbox.re/",
    color: "#7C3AED",
    mark: "/logos/brands/qbox-logo.webp",
    blurb: "Modern QBCore-origin framework with backwards compatibility.",
  },
  ox: {
    name: "Overextended",
    url: "https://overextended.dev/",
    color: "#65A30D",
    blurb: "The ox ecosystem: modern libraries most quality servers depend on.",
  },
  ox_lib: {
    name: "ox_lib",
    url: "https://overextended.dev/ox_lib",
    color: "#65A30D",
    blurb: "UI, callbacks, and utility library used by modern resources.",
  },
  oxmysql: {
    name: "oxmysql",
    url: "https://overextended.dev/oxmysql",
    color: "#65A30D",
    blurb: "The standard MySQL/MariaDB connector for FiveM resources.",
  },
  ox_inventory: {
    name: "ox_inventory",
    url: "https://overextended.dev/ox_inventory",
    color: "#65A30D",
    blurb: "Slot-based inventory with metadata; pairs with ox_lib + oxmysql.",
  },
  ox_target: {
    name: "ox_target",
    url: "https://overextended.dev/ox_target",
    color: "#65A30D",
    blurb: "Eye-target interaction for props, peds, and vehicles.",
  },
  mariadb: {
    name: "MariaDB",
    url: "https://mariadb.org/download/",
    color: "#003545",
    mark: "/logos/tools/mariadb.svg",
    blurb: "The recommended database for FiveM — better compatibility than MySQL 8.",
  },
  mysql: {
    name: "MySQL",
    url: "https://dev.mysql.com/downloads/mysql/",
    color: "#00758F",
    mark: "/logos/tools/mysql.svg",
    blurb: "Works, but many FiveM resources target 5.7 — prefer MariaDB.",
  },
  heidisql: {
    name: "HeidiSQL",
    url: "https://www.heidisql.com/download.php",
    color: "#2563EB",
    blurb: "Free GUI for browsing and editing your server database.",
  },
  vscode: {
    name: "VS Code",
    url: "https://code.visualstudio.com/download",
    color: "#007ACC",
    blurb: "The editor for FiveM development.",
  },
  "vscode-luals": {
    name: "Lua Language Server",
    url: "https://marketplace.visualstudio.com/items?itemName=sumneko.lua",
    color: "#000080",
    blurb: "VS Code extension (sumneko.lua): autocomplete + diagnostics for Lua.",
  },
  "vscode-cfxlua": {
    name: "CfxLua IntelliSense",
    url: "https://marketplace.visualstudio.com/items?itemName=overextended.cfxlua-vscode",
    color: "#65A30D",
    blurb: "VS Code extension: FiveM native autocomplete (not official Cfx.re tooling).",
    community: true,
  },
  github: {
    name: "GitHub",
    url: "https://github.com/",
    color: "#181717",
    mark: "/logos/tools/github.svg",
    blurb: "Host your code, back it up, collaborate.",
  },
  git: {
    name: "Git",
    url: "https://git-scm.com/downloads",
    color: "#F05032",
    mark: "/logos/tools/git.svg",
    blurb: "Version control — the safety net under every change.",
  },
  "github-desktop": {
    name: "GitHub Desktop",
    url: "https://desktop.github.com/download/",
    color: "#6F42C1",
    blurb: "Git with a GUI — commit and push without a terminal.",
  },
  nodejs: {
    name: "Node.js",
    url: "https://nodejs.org/en",
    color: "#5FA04E",
    mark: "/logos/tools/nodejs.svg",
    blurb: "JS runtime for NUI builds and JS resources (manifest-controlled in FiveM).",
  },
  "7zip": {
    name: "7-Zip",
    url: "https://www.7-zip.org/download.html",
    color: "#404040",
    mark: "/logos/tools/7zip.svg",
    blurb: "Free archiver for extracting server artifacts (.7z).",
  },
  winrar: {
    name: "WinRAR",
    url: "https://www.win-rar.com/download.html",
    color: "#7B1FA2",
    blurb: "Alternative archiver for .7z artifacts.",
  },
  winscp: {
    name: "WinSCP",
    url: "https://winscp.net/eng/download.php",
    color: "#2F7D32",
    blurb: "SFTP client for moving files to your VPS.",
  },
  tebex: {
    name: "Tebex",
    url: "https://docs.tebex.io/developers",
    color: "#41C4C3",
    mark: "/logos/brands/tebex.svg",
    blurb: "The monetization platform for FiveM stores.",
  },
  discord: {
    name: "Discord",
    url: "https://discord.com/download",
    color: "#5865F2",
    mark: "/logos/brands/discord.svg",
    blurb: "Where your community lives: support, events, staff ops.",
  },
};

export function getTool(id: string): ToolInfo | null {
  return (TOOLS as Record<string, ToolInfo>)[id] ?? null;
}

/** Our own site base — lessons now live IN-APP under /school/lessons, not on the
 *  old quasaruniversity.com. Absolute so the same helper works in emails. */
export const SITE_BASE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com"
).replace(/\/$/, "");

/**
 * Resolve a legacy lesson reference ("lessons/<slug>" or "server/<slug>") to the
 * in-app FiveM School lesson by slug. Was pointing at quasaruniversity.com, which
 * is a dead external link for our members — every lesson is now at
 * /school/lessons/<slug>. Locale is added by the intl middleware.
 */
export function quLink(path: string): string {
  const slug = path.replace(/^\//, "").split("/").pop() ?? "";
  return `${SITE_BASE_URL}/school/lessons/${slug}`;
}

