import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

// ─── Tools registry seed ─────────────────────────────────────
//
// Seeds the curated Tool registry surfaced on /tools and inside /library,
// grouped by audience (server_owner | tebex | developer | ai).
//
// Idempotent: upsert keyed on (name, audience) so re-running is safe and
// never duplicates a row. Real URLs only, no invented products.
//
// Run: npx tsx --env-file=.env scripts/seed-tools.ts

const url = new URL(process.env.DATABASE_URL!);
const adapter = new PrismaMariaDb({
  host: url.hostname,
  port: url.port ? Number(url.port) : 3306,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: url.pathname.replace(/^\//, ""),
  connectionLimit: 10,
});
const db = new PrismaClient({ adapter });

type Audience = "server_owner" | "tebex" | "developer" | "ai";

interface SeedTool {
  name: string;
  description: string;
  url: string;
  audience: Audience;
  category: string;
  iconKey: string | null;
  featured: boolean;
}

const TOOLS: SeedTool[] = [
  // ─── AI ────────────────────────────────────────────────────
  {
    name: "Claude",
    description:
      "Anthropic's assistant for planning features, explaining Lua, and reviewing your code.",
    url: "https://claude.ai",
    audience: "ai",
    category: "Assistants",
    iconKey: "Sparkles",
    featured: true,
  },
  {
    name: "ChatGPT",
    description:
      "OpenAI's chat assistant for drafting scripts, debugging errors, and quick research.",
    url: "https://chat.openai.com",
    audience: "ai",
    category: "Assistants",
    iconKey: "MessageSquare",
    featured: false,
  },
  {
    name: "Claude Code",
    description:
      "Anthropic's terminal coding agent that edits your resource files and runs commands.",
    url: "https://claude.com/claude-code",
    audience: "ai",
    category: "Coding agents",
    iconKey: "TerminalSquare",
    featured: true,
  },
  {
    name: "Codex",
    description:
      "OpenAI's Codex CLI coding agent, drive script changes from your terminal.",
    url: "https://github.com/openai/codex",
    audience: "ai",
    category: "Coding agents",
    iconKey: "Terminal",
    featured: false,
  },
  {
    name: "Higgsfield",
    description:
      "Generate cinematic video and images for server trailers, promos, and store art.",
    url: "https://higgsfield.ai",
    audience: "ai",
    category: "Media",
    iconKey: "Clapperboard",
    featured: false,
  },
  {
    name: "refero MCP",
    description:
      "Design-reference MCP server: pull real UI screens and patterns into your AI agent.",
    url: "https://refero.design",
    audience: "ai",
    category: "Design",
    iconKey: "LayoutTemplate",
    featured: false,
  },
  {
    name: "shadcn/ui",
    description:
      "Copy-paste React components for building NUI panels and admin dashboards fast.",
    url: "https://ui.shadcn.com",
    audience: "ai",
    category: "Design",
    iconKey: "Component",
    featured: false,
  },
  {
    name: "HeroUI",
    description:
      "React component library for polished NUI and tool front-ends.",
    url: "https://heroui.com",
    audience: "ai",
    category: "Design",
    iconKey: "Palette",
    featured: false,
  },
  {
    name: "Visual Studio Code",
    description:
      "The editor most FiveM developers use, pairs with AI extensions and Lua tooling.",
    url: "https://code.visualstudio.com",
    audience: "ai",
    category: "Editors",
    iconKey: "Code2",
    featured: false,
  },
  {
    name: "Hermes AI",
    description:
      "Our in-house AI writing assistant, tuned for FiveM server, store, and monetization topics.",
    url: "/admin/blog",
    audience: "ai",
    category: "In-house",
    iconKey: "PenTool",
    featured: false,
  },
  {
    name: "DeepSeek API",
    description:
      "Low-cost reasoning and coding models you can wire into your own tooling.",
    url: "https://platform.deepseek.com",
    audience: "ai",
    category: "APIs",
    iconKey: "Cpu",
    featured: false,
  },
  {
    name: "Ollama",
    description:
      "Run open models locally on your own machine, private, offline coding help.",
    url: "https://ollama.com",
    audience: "ai",
    category: "APIs",
    iconKey: "HardDrive",
    featured: false,
  },

  // ─── Server owner ──────────────────────────────────────────
  {
    name: "txAdmin",
    description:
      "The server management panel, ships inside FXServer, no separate download.",
    url: "https://docs.fivem.net/docs/resources/txAdmin/",
    audience: "server_owner",
    category: "Server management",
    iconKey: "Gauge",
    featured: true,
  },
  {
    name: "FiveM artifacts",
    description:
      "Official Cfx.re server build (FXServer), the runtime your server boots from.",
    url: "https://runtime.fivem.net/artifacts/fivem/build_server_windows/master/",
    audience: "server_owner",
    category: "Server management",
    iconKey: "Download",
    featured: true,
  },
  {
    name: "ox_lib",
    description:
      "UI, callbacks, and utilities most modern resources depend on.",
    url: "https://overextended.dev/ox_lib",
    audience: "server_owner",
    category: "Frameworks & libraries",
    iconKey: "Library",
    featured: false,
  },
  {
    name: "ESX",
    description:
      "Mature open-source RP framework with the largest legacy ecosystem.",
    url: "https://docs.esx-framework.org/",
    audience: "server_owner",
    category: "Frameworks & libraries",
    iconKey: "Boxes",
    featured: false,
  },
  {
    name: "QBCore",
    description:
      "The largest QB-compatible RP framework, huge resource ecosystem.",
    url: "https://docs.qbcore.org/",
    audience: "server_owner",
    category: "Frameworks & libraries",
    iconKey: "Boxes",
    featured: false,
  },
  {
    name: "Qbox",
    description:
      "Modern QBCore-origin framework with backwards compatibility.",
    url: "https://docs.qbox.re/",
    audience: "server_owner",
    category: "Frameworks & libraries",
    iconKey: "Boxes",
    featured: false,
  },
  {
    name: "MariaDB / HeidiSQL",
    description:
      "MariaDB is the recommended database; HeidiSQL is the free GUI to browse it.",
    url: "https://www.heidisql.com/download.php",
    audience: "server_owner",
    category: "Database",
    iconKey: "Database",
    featured: false,
  },
  {
    name: "Hosting guide",
    description:
      "VPS vs game-host vs home box, Cfx.re's notes on what to run your server on.",
    url: "https://docs.fivem.net/docs/server-manual/setting-up-a-server/",
    audience: "server_owner",
    category: "Hosting",
    iconKey: "Cloud",
    featured: false,
  },

  // ─── Tebex ─────────────────────────────────────────────────
  {
    name: "Tebex",
    description:
      "The Cfx-approved monetization platform for FiveM stores and donations.",
    url: "https://www.tebex.io/",
    audience: "tebex",
    category: "Platform",
    iconKey: "ShoppingBag",
    featured: true,
  },
  {
    name: "Tebex Creator docs",
    description:
      "Set up your store, packages, and the FiveM integration step by step.",
    url: "https://docs.tebex.io/creators/",
    audience: "tebex",
    category: "Docs",
    iconKey: "BookOpen",
    featured: false,
  },
  {
    name: "Packaging & pricing guide",
    description:
      "How to structure packages and price them within Cfx.re monetization rules.",
    url: "https://docs.tebex.io/creators/packages",
    audience: "tebex",
    category: "Docs",
    iconKey: "Tags",
    featured: false,
  },

  // ─── Developer ─────────────────────────────────────────────
  {
    name: "Visual Studio Code",
    description:
      "The editor for FiveM development, fast, free, and extensible.",
    url: "https://code.visualstudio.com",
    audience: "developer",
    category: "Editor",
    iconKey: "Code2",
    featured: true,
  },
  {
    name: "Lua Language Server",
    description:
      "sumneko.lua extension: autocomplete and diagnostics for Lua in VS Code.",
    url: "https://marketplace.visualstudio.com/items?itemName=sumneko.lua",
    audience: "developer",
    category: "Editor extensions",
    iconKey: "Braces",
    featured: false,
  },
  {
    name: "CfxLua IntelliSense",
    description:
      "VS Code extension adding FiveM native autocomplete on top of the Lua server.",
    url: "https://marketplace.visualstudio.com/items?itemName=overextended.cfxlua-vscode",
    audience: "developer",
    category: "Editor extensions",
    iconKey: "Braces",
    featured: false,
  },
  {
    name: "oxmysql",
    description:
      "The standard MySQL/MariaDB connector for FiveM resources.",
    url: "https://overextended.dev/oxmysql",
    audience: "developer",
    category: "Libraries",
    iconKey: "Database",
    featured: false,
  },
  {
    name: "GitHub Desktop",
    description:
      "Commit, branch, and push your resources without touching the terminal.",
    url: "https://desktop.github.com/download/",
    audience: "developer",
    category: "Version control",
    iconKey: "GitBranch",
    featured: false,
  },
  {
    name: "FiveM natives reference",
    description:
      "Official Cfx.re native function reference, the canonical scripting docs.",
    url: "https://docs.fivem.net/natives/",
    audience: "developer",
    category: "Reference",
    iconKey: "FileCode",
    featured: true,
  },
];

async function main() {
  let created = 0;
  let updated = 0;

  for (const [index, tool] of TOOLS.entries()) {
    // Upsert by (name, audience): no compound unique exists on the model, so
    // we look it up explicitly and create or update accordingly.
    const existing = await db.tool.findFirst({
      where: { name: tool.name, audience: tool.audience },
      select: { id: true },
    });

    const data = {
      name: tool.name,
      description: tool.description,
      url: tool.url,
      audience: tool.audience,
      category: tool.category,
      iconKey: tool.iconKey,
      position: index,
      featured: tool.featured,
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

  const counts = await db.tool.groupBy({
    by: ["audience"],
    _count: { _all: true },
  });

  // eslint-disable-next-line no-console
  console.log(
    `Tools seed complete, created ${created}, updated ${updated}.\n` +
      counts
        .map((c) => `  ${c.audience}: ${c._count._all}`)
        .join("\n"),
  );
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  })
  .finally(() => {
    void db.$disconnect();
  });

