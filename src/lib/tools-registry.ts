import type { PrismaClient } from "@/generated/prisma/client";
import type { ToolAudience } from "@/lib/tools-config";

export const TOOL_CATEGORIES = [
  "Server & frameworks",
  "Development",
  "Tebex & commerce",
  "AI",
  "Hosting & infrastructure",
  "Security",
  "Learning & references",
] as const;

export type ToolCategory = (typeof TOOL_CATEGORIES)[number];

export interface RegistryTool {
  name: string;
  description: string;
  url: string;
  audience: ToolAudience;
  category: ToolCategory;
  iconKey: string | null;
  featured?: boolean;
}

export const TOOL_REGISTRY = [
  {
    name: "txAdmin",
    description: "The server management panel included with FXServer.",
    url: "https://docs.fivem.net/docs/resources/txAdmin/",
    audience: "server_owner",
    category: "Server & frameworks",
    iconKey: "Gauge",
    featured: true,
  },
  {
    name: "FiveM artifacts",
    description: "Official FXServer builds for running a FiveM server.",
    url: "https://runtime.fivem.net/artifacts/fivem/build_server_windows/master/",
    audience: "server_owner",
    category: "Server & frameworks",
    iconKey: "Download",
    featured: true,
  },
  {
    name: "ox_lib",
    description: "Shared callbacks, interfaces, and utilities for FiveM resources.",
    url: "https://overextended.dev/ox_lib",
    audience: "server_owner",
    category: "Server & frameworks",
    iconKey: "Library",
  },
  {
    name: "ESX",
    description: "An open-source roleplay framework with documentation and community resources.",
    url: "https://docs.esx-framework.org/",
    audience: "server_owner",
    category: "Server & frameworks",
    iconKey: "Boxes",
  },
  {
    name: "QBCore",
    description: "An open-source roleplay framework and resource ecosystem.",
    url: "https://docs.qbcore.org/",
    audience: "server_owner",
    category: "Server & frameworks",
    iconKey: "Boxes",
  },
  {
    name: "Qbox",
    description: "A FiveM roleplay framework that began as a QBCore fork.",
    url: "https://docs.qbox.re/",
    audience: "server_owner",
    category: "Server & frameworks",
    iconKey: "Boxes",
  },
  {
    name: "MariaDB and HeidiSQL",
    description: "A database server and a Windows client for inspecting server data.",
    url: "https://www.heidisql.com/download.php",
    audience: "server_owner",
    category: "Server & frameworks",
    iconKey: "Database",
  },
  {
    name: "Overextended",
    description: "Documentation for ox_lib, ox_inventory, ox_target, and oxmysql.",
    url: "https://overextended.dev/",
    audience: "developer",
    category: "Server & frameworks",
    iconKey: "Boxes",
  },
  {
    name: "Visual Studio Code",
    description: "A free editor with extensions for Lua and FiveM development.",
    url: "https://code.visualstudio.com/",
    audience: "developer",
    category: "Development",
    iconKey: "Code2",
    featured: true,
  },
  {
    name: "Visual Studio Code",
    description: "A free editor that supports coding assistants and Lua tooling.",
    url: "https://code.visualstudio.com/",
    audience: "ai",
    category: "Development",
    iconKey: "Code2",
  },
  {
    name: "Lua Language Server",
    description: "Lua language tooling for completion, diagnostics, and type annotations.",
    url: "https://luals.github.io/",
    audience: "developer",
    category: "Development",
    iconKey: "Braces",
  },
  {
    name: "CfxLua IntelliSense",
    description: "A community VS Code extension for CfxLua diagnostics and completion.",
    url: "https://marketplace.visualstudio.com/items?itemName=overextended.cfxlua-vscode",
    audience: "developer",
    category: "Development",
    iconKey: "Braces",
  },
  {
    name: "oxmysql",
    description: "A database connector for FiveM resources using MySQL-compatible servers.",
    url: "https://overextended.dev/oxmysql",
    audience: "developer",
    category: "Development",
    iconKey: "Database",
  },
  {
    name: "GitHub Desktop",
    description: "A desktop client for common Git and GitHub workflows.",
    url: "https://desktop.github.com/download/",
    audience: "developer",
    category: "Development",
    iconKey: "GitBranch",
  },
  {
    name: "Postman",
    description: "A client for inspecting and testing HTTP APIs and webhooks.",
    url: "https://www.postman.com/downloads/",
    audience: "developer",
    category: "Development",
    iconKey: "Braces",
  },
  {
    name: "Notepad++",
    description: "A lightweight Windows editor for configuration and source files.",
    url: "https://notepad-plus-plus.org/downloads/",
    audience: "developer",
    category: "Development",
    iconKey: "FileCode",
  },
  {
    name: "DBeaver",
    description: "A cross-platform database client for inspecting and editing data.",
    url: "https://dbeaver.io/download/",
    audience: "server_owner",
    category: "Development",
    iconKey: "Database",
  },
  {
    name: "refero",
    description: "A searchable library of interface references and product patterns.",
    url: "https://refero.design/",
    audience: "ai",
    category: "Development",
    iconKey: "LayoutTemplate",
  },
  {
    name: "shadcn/ui",
    description: "Source components for building React interfaces.",
    url: "https://ui.shadcn.com/",
    audience: "ai",
    category: "Development",
    iconKey: "Component",
  },
  {
    name: "HeroUI",
    description: "A React component library for application interfaces.",
    url: "https://www.heroui.com/",
    audience: "ai",
    category: "Development",
    iconKey: "Palette",
  },
  {
    name: "Tebex",
    description: "A commerce platform used for FiveM stores and digital products.",
    url: "https://www.tebex.io/",
    audience: "tebex",
    category: "Tebex & commerce",
    iconKey: "ShoppingBag",
    featured: true,
  },
  {
    name: "Tebex Creator docs",
    description: "Documentation for configuring and operating a Tebex store.",
    url: "https://docs.tebex.io/creators/",
    audience: "tebex",
    category: "Tebex & commerce",
    iconKey: "BookOpen",
  },
  {
    name: "Tebex package guide",
    description: "Documentation for creating, grouping, and testing store packages.",
    url: "https://docs.tebex.io/creators/tebex-control-panel/how-to-create-packages",
    audience: "tebex",
    category: "Tebex & commerce",
    iconKey: "Tags",
  },
  {
    name: "Claude",
    description: "An AI assistant for planning, explanation, and code review.",
    url: "https://claude.ai/",
    audience: "ai",
    category: "AI",
    iconKey: "Sparkles",
    featured: true,
  },
  {
    name: "ChatGPT",
    description: "An AI assistant for drafting, debugging, and research.",
    url: "https://chatgpt.com/",
    audience: "ai",
    category: "AI",
    iconKey: "MessageSquare",
  },
  {
    name: "Claude Code",
    description: "Anthropic's coding agent for terminal and development workflows.",
    url: "https://code.claude.com/docs/en/overview",
    audience: "ai",
    category: "AI",
    iconKey: "TerminalSquare",
    featured: true,
  },
  {
    name: "Codex",
    description: "OpenAI's coding agent for understanding, changing, and testing code.",
    url: "https://openai.com/codex/",
    audience: "ai",
    category: "AI",
    iconKey: "Terminal",
  },
  {
    name: "Higgsfield",
    description: "Generative media tools for creating images and video.",
    url: "https://higgsfield.ai/",
    audience: "ai",
    category: "AI",
    iconKey: "Clapperboard",
  },
  {
    name: "DeepSeek API",
    description: "Hosted model APIs for adding AI features to applications.",
    url: "https://platform.deepseek.com/",
    audience: "ai",
    category: "AI",
    iconKey: "Cpu",
  },
  {
    name: "Ollama",
    description: "A local runtime for downloading and running supported models.",
    url: "https://ollama.com/",
    audience: "ai",
    category: "AI",
    iconKey: "HardDrive",
  },
  {
    name: "FiveM server setup",
    description: "Official instructions for downloading FXServer and configuring txAdmin.",
    url: "https://docs.fivem.net/docs/server-manual/setting-up-a-server-txadmin/",
    audience: "server_owner",
    category: "Hosting & infrastructure",
    iconKey: "Cloud",
  },
  {
    name: "Avoro",
    description: "A game-server hosting provider with managed FiveM plans.",
    url: "https://avoro.eu/en/gameserver/",
    audience: "server_owner",
    category: "Hosting & infrastructure",
    iconKey: "Server",
  },
  {
    name: "G-Portal",
    description: "A game-server hosting provider with FiveM plans.",
    url: "https://www.g-portal.com/en/gameserver/fivem-server-hosting",
    audience: "server_owner",
    category: "Hosting & infrastructure",
    iconKey: "Cloud",
  },
  {
    name: "Nodecraft",
    description: "A managed game-server hosting provider.",
    url: "https://nodecraft.com/",
    audience: "server_owner",
    category: "Hosting & infrastructure",
    iconKey: "Cloud",
  },
  {
    name: "Shockbyte",
    description: "A game-server hosting provider with FiveM plans.",
    url: "https://shockbyte.com/games/fivem-server-hosting",
    audience: "server_owner",
    category: "Hosting & infrastructure",
    iconKey: "Server",
  },
  {
    name: "ZAP-Hosting",
    description: "A game-server hosting provider with FiveM plans.",
    url: "https://zap-hosting.com/en/fivem-server-hosting/",
    audience: "server_owner",
    category: "Hosting & infrastructure",
    iconKey: "Server",
  },
  {
    name: "OVHcloud",
    description: "A cloud and dedicated-server provider with game-server infrastructure.",
    url: "https://www.ovhcloud.com/en/bare-metal/game/",
    audience: "server_owner",
    category: "Hosting & infrastructure",
    iconKey: "Cloud",
  },
  {
    name: "Hetzner",
    description: "A cloud and dedicated-server provider; review current regions and terms.",
    url: "https://www.hetzner.com/",
    audience: "server_owner",
    category: "Hosting & infrastructure",
    iconKey: "HardDrive",
  },
  {
    name: "Pterodactyl",
    description: "An open-source panel for managing self-hosted game servers.",
    url: "https://pterodactyl.io/",
    audience: "server_owner",
    category: "Hosting & infrastructure",
    iconKey: "Boxes",
  },
  {
    name: "Secure your FiveM events",
    description: "Official guidance for validating network events and server-side state.",
    url: "https://docs.fivem.net/docs/developers/server-security/",
    audience: "developer",
    category: "Security",
    iconKey: "Wrench",
    featured: true,
  },
  {
    name: "FiveM natives reference",
    description: "Official reference for client and server native functions.",
    url: "https://docs.fivem.net/natives/",
    audience: "developer",
    category: "Learning & references",
    iconKey: "FileCode",
    featured: true,
  },
  {
    name: "Cfx.re scripting reference",
    description: "Official references for events, functions, runtimes, and resource APIs.",
    url: "https://docs.fivem.net/docs/scripting-reference/",
    audience: "developer",
    category: "Learning & references",
    iconKey: "BookOpen",
  },
  {
    name: "Cfx.re forum",
    description: "Community releases, support discussions, and technical references.",
    url: "https://forum.cfx.re/",
    audience: "developer",
    category: "Learning & references",
    iconKey: "MessageSquare",
  },
  {
    name: "FiveM on GitHub",
    description: "The public CitizenFX/FiveM source repository and issue tracker.",
    url: "https://github.com/citizenfx/fivem",
    audience: "developer",
    category: "Learning & references",
    iconKey: "GitBranch",
  },
  {
    name: "cfxnatives.dev",
    description: "A community-maintained searchable index of FiveM natives.",
    url: "https://cfxnatives.dev/",
    audience: "developer",
    category: "Learning & references",
    iconKey: "BookOpen",
  },
  {
    name: "Lua 5.4 reference manual",
    description: "The official reference for Lua syntax and standard libraries.",
    url: "https://www.lua.org/manual/5.4/",
    audience: "developer",
    category: "Learning & references",
    iconKey: "Library",
  },
] as const satisfies readonly RegistryTool[];

type ToolSeedClient = Pick<PrismaClient, "tool">;

export async function seedToolRegistry(db: ToolSeedClient) {
  let created = 0;
  let updated = 0;
  const positions = new Map<ToolAudience, number>();

  for (const tool of TOOL_REGISTRY) {
    const position = positions.get(tool.audience) ?? 0;
    positions.set(tool.audience, position + 1);

    const existing = await db.tool.findFirst({
      where: { name: tool.name, audience: tool.audience },
      select: { id: true },
    });
    const data = {
      ...tool,
      kind: "TOOL" as const,
      downloadUrl: null,
      featured: "featured" in tool ? tool.featured : false,
      position,
      published: true,
    };

    if (existing) {
      await db.tool.update({ where: { id: existing.id }, data });
      updated += 1;
    } else {
      await db.tool.create({ data });
      created += 1;
    }
  }

  const hidden = await db.tool.updateMany({
    where: { url: { startsWith: "/admin" }, published: true },
    data: { published: false },
  });

  return { created, updated, hidden: hidden.count };
}
