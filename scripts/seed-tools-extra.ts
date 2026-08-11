import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

// ─── Extra tools seed (additive) ─────────────────────────────
//
// Appends new curated entries to the Tool registry (/toolkit) WITHOUT touching
// any existing row. Idempotent: upsert keyed on (name, audience), so re-running
// is safe and never duplicates. New rows are appended after the current max
// position in their audience. Real URLs only.
//
// Run: npx tsx --env-file=.env scripts/seed-tools-extra.ts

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
}

const TOOLS: SeedTool[] = [
  // ─── Hosting (server_owner) ───────────────────────────────
  { name: "Avoro", description: "EU game-server host with container isolation and strong DDoS protection.", url: "https://avoro.eu/en/gameserver/", audience: "server_owner", category: "Hosting", iconKey: "Server" },
  { name: "G-Portal", description: "Fast one-click FiveM deployment, global locations, a beginner-friendly panel.", url: "https://www.g-portal.com/en/gameserver/fivem-server-hosting", audience: "server_owner", category: "Hosting", iconKey: "Cloud" },
  { name: "Nodecraft", description: "Simple managed FiveM hosting with easy backups and a clean panel.", url: "https://nodecraft.com/games/fivem-server-hosting", audience: "server_owner", category: "Hosting", iconKey: "Cloud" },
  { name: "Shockbyte", description: "Budget FiveM plans with global locations and 24/7 support.", url: "https://shockbyte.com/games/fivem-server-hosting", audience: "server_owner", category: "Hosting", iconKey: "Server" },
  { name: "ZAP-Hosting", description: "Official FiveM-recommended partner. Instant deployment, beginner-friendly.", url: "https://zap-hosting.com/en/rent-a-fivem-server/", audience: "server_owner", category: "Hosting", iconKey: "Server" },
  { name: "OVHcloud", description: "Enterprise dedicated servers and anti-DDoS for high player counts.", url: "https://www.ovhcloud.com/", audience: "server_owner", category: "Hosting", iconKey: "Cloud" },
  { name: "Hetzner", description: "Best price/performance in the EU. A dedicated box for 64+ slots once you grow.", url: "https://www.hetzner.com/", audience: "server_owner", category: "Hosting", iconKey: "HardDrive" },

  // ─── Server management / database (server_owner) ──────────
  { name: "Pterodactyl", description: "Open-source game-server panel for self-managed hosts. What many providers run under the hood.", url: "https://pterodactyl.io/", audience: "server_owner", category: "Server management", iconKey: "Boxes" },
  { name: "DBeaver", description: "Free universal database client. A cross-platform alternative to HeidiSQL.", url: "https://dbeaver.io/", audience: "server_owner", category: "Database", iconKey: "Database" },

  // ─── References (developer) ───────────────────────────────
  { name: "cfxnatives.dev", description: "Faster, searchable native index (community, not official Cfx.re).", url: "https://cfxnatives.dev/", audience: "developer", category: "Reference", iconKey: "BookOpen" },
  { name: "Cfx.re forum", description: "Releases, support threads, and the community knowledge base.", url: "https://forum.cfx.re/", audience: "developer", category: "Reference", iconKey: "MessageSquare" },
  { name: "FiveM on GitHub", description: "The FiveM source. Read how natives and the runtime actually work.", url: "https://github.com/citizenfx/fivem", audience: "developer", category: "Reference", iconKey: "GitBranch" },
  { name: "Scripting reference", description: "Events, convars, the function reference, and runtime APIs.", url: "https://docs.fivem.net/docs/scripting-reference/", audience: "developer", category: "Reference", iconKey: "BookOpen" },
  { name: "Lua-users wiki", description: "Community Lua patterns, idioms, and gotchas beyond the manual.", url: "http://lua-users.org/wiki/", audience: "developer", category: "Reference", iconKey: "Library" },

  // ─── Libraries & tooling (developer) ──────────────────────
  { name: "Overextended", description: "ox_lib, ox_inventory, ox_target, oxmysql: the 2026 standard libraries.", url: "https://overextended.dev/", audience: "developer", category: "Libraries", iconKey: "Boxes" },
  { name: "Postman", description: "Test webhooks and HTTP APIs your scripts call, outside the game.", url: "https://www.postman.com/", audience: "developer", category: "Tooling", iconKey: "Braces" },
  { name: "Notepad++", description: "Lightweight editor for quick .cfg / .lua / .sql edits on Windows.", url: "https://notepad-plus-plus.org/", audience: "developer", category: "Tooling", iconKey: "FileCode" },
];

async function main() {
  let created = 0;
  let updated = 0;

  for (const tool of TOOLS) {
    const existing = await db.tool.findFirst({
      where: { name: tool.name, audience: tool.audience },
    });

    if (existing) {
      await db.tool.update({
        where: { id: existing.id },
        data: {
          description: tool.description,
          url: tool.url,
          category: tool.category,
          iconKey: tool.iconKey,
          published: true,
        },
      });
      updated += 1;
      continue;
    }

    const max = await db.tool.aggregate({
      where: { audience: tool.audience },
      _max: { position: true },
    });
    const position = (max._max.position ?? -1) + 1;

    await db.tool.create({
      data: {
        name: tool.name,
        description: tool.description,
        url: tool.url,
        audience: tool.audience,
        category: tool.category,
        iconKey: tool.iconKey,
        position,
        featured: false,
        published: true,
      },
    });
    created += 1;
  }

  // eslint-disable-next-line no-console
  console.log(`Extra tools seed complete: created ${created}, updated ${updated}.`);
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

