// Seed the member Resource Library (/library) as an INDEX over:
//  - 59 Quasar University lessons (external links, canonical content stays there)
//  - QU hub pages: cheatsheets, copy-paste templates, expansion deep-dives, server ops
//  - the 9 in-app quick-win guides (/resources/<slug>)
// No content is copied — every row is kind:"link". Idempotent (upsert by slug).
// Run: npx tsx --env-file=.env scripts/seed-resource-library.ts

import { db } from "../src/lib/db";

const QU = (process.env.NEXT_PUBLIC_QU_LESSONS_URL ?? "https://quasaruniversity.com").replace(/\/$/, "");

const CATEGORIES = [
  { slug: "start-here", name: "Start Here & Orientation", emoji: "🚀" },
  { slug: "server-foundations", name: "Server Foundations", emoji: "🖥️" },
  { slug: "frameworks-and-stack", name: "Frameworks & Stack", emoji: "🧱" },
  { slug: "lua-and-resource-basics", name: "Lua & Resource Basics", emoji: "💻" },
  { slug: "events-natives-networking", name: "Events, Natives & Networking", emoji: "🔌" },
  { slug: "database-and-persistence", name: "Database & Persistence", emoji: "🗄️" },
  { slug: "interaction-and-entities", name: "Interaction & Entities", emoji: "📦" },
  { slug: "ui-and-nui", name: "UI & NUI", emoji: "🎨" },
  { slug: "production-and-debugging", name: "Production, Testing & Debugging", emoji: "🧪" },
  { slug: "templates", name: "Copy-Paste Templates", emoji: "📋" },
  { slug: "cheatsheets", name: "Cheatsheets", emoji: "📑" },
  { slug: "operations-and-launch", name: "Operations & Launch", emoji: "🛡️" },
  { slug: "monetization", name: "Monetization & Tebex", emoji: "💰" },
  { slug: "advanced-expansion", name: "Advanced Expansion", emoji: "🔬" },
] as const;

type CategorySlug = (typeof CATEGORIES)[number]["slug"];

interface Entry {
  slug: string;
  title: string;
  description: string;
  url: string; // absolute (QU) or in-app path
  category: CategorySlug;
}

const lesson = (slug: string, title: string, description: string, category: CategorySlug): Entry => ({
  slug, title, description, url: `${QU}/lessons/${slug}`, category,
});

const ENTRIES: Entry[] = [
  /* ── Track A — Run a server ─────────────────────────────── */
  lesson("fivem-2026-orientation", "FiveM in 2026: orientation", "The four layers every server runs on and which tool does which job.", "start-here"),
  lesson("install-fivem-client", "Install the FiveM client", "Get FiveM installed and launching.", "start-here"),
  lesson("tools-and-database", "Install tools and database", "VS Code, archive tool, WinSCP, MariaDB, HeidiSQL, and your Cfx.re key.", "server-foundations"),
  lesson("artifacts-txadmin", "Artifacts, txAdmin, recipe", "Download a pinned FXServer artifact, open txAdmin, deploy a recipe.", "server-foundations"),
  lesson("server-cfg", "server.cfg and dependencies", "Ensure resources in the right order; wire dependencies.", "server-foundations"),
  lesson("txadmin-tour", "The txAdmin tour", "Players, resources, console — the panels you live in.", "server-foundations"),
  lesson("connect-restart", "Connect, restart, read console", "F8 console, direct connect, ensure vs restart.", "server-foundations"),
  lesson("convars-server-cfg", "ConVars and secrets", "Keep webhook URLs and keys out of the repo with GetConvar.", "operations-and-launch"),
  lesson("shipping", "Shipping: launch checklist", "Production server.cfg and the opening-night sweep.", "operations-and-launch"),

  /* ── Track B — Write scripts ────────────────────────────── */
  lesson("debug-class", "Debug class for beginners", "What nil, missing exports, and SQL errors actually mean.", "lua-and-resource-basics"),
  lesson("first-line-of-lua", "Your first line of Lua", "Print to server console; variables, strings, print.", "lua-and-resource-basics"),
  lesson("variables-numbers-strings", "Variables, numbers, strings", "The three data types used 95% of the time.", "lua-and-resource-basics"),
  lesson("if-else-elseif", "If, else, elseif", "Conditions, comparison operators, nil vs false.", "lua-and-resource-basics"),
  lesson("loops", "Loops: for, while, when to stop", "Repetition and why a loop without Wait freezes the server.", "lua-and-resource-basics"),
  lesson("functions", "Functions", "Reuse logic; arguments and return values.", "lua-and-resource-basics"),
  lesson("tables", "Tables", "Arrays, dictionaries, nesting — Lua's everything-structure.", "lua-and-resource-basics"),
  lesson("vscode-fivem-setup", "Set up VS Code for FiveM", "Editor, Lua language server, native autocomplete.", "lua-and-resource-basics"),
  lesson("anatomy-of-a-resource", "Anatomy of a resource", "fxmanifest.lua line by line.", "lua-and-resource-basics"),
  lesson("client-server-shared", "Client, server, shared", "Why the split exists and the one rule you never break.", "lua-and-resource-basics"),
  lesson("dev-loop", "Start, restart, stop: the dev loop", "ensure vs restart; reading console as feedback.", "lua-and-resource-basics"),
  lesson("github-desktop", "Version control with GitHub Desktop", "Git without a terminal — the safety net every pro uses.", "lua-and-resource-basics"),
  lesson("git-localhost-to-vps", "Localhost to VPS with Git", "Code locally, push, pull on the VPS, restart, with rollback.", "operations-and-launch"),
  lesson("two-worlds", "Two worlds, one resource", "Client vs server; they can't read each other's variables.", "events-natives-networking"),
  lesson("createthread-and-wait", "CreateThread and Wait", "Background loops and the tick budget without freezing.", "events-natives-networking"),
  lesson("natives-toolbox", "FiveM natives: the toolbox", "What a native is and how to find one in the docs.", "events-natives-networking"),
  lesson("trust-and-authority", "Trust and authority", "The server must stay in charge or cheaters win.", "events-natives-networking"),
  lesson("trigger-event", "TriggerEvent: same-side", "A one-line pattern that keeps code clean.", "events-natives-networking"),
  lesson("trigger-server-client-event", "TriggerServer/TriggerClientEvent", "Crossing the client/server wall and the source variable.", "events-natives-networking"),
  lesson("latent-events", "Latent events", "Streaming big payloads without overflow.", "events-natives-networking"),
  lesson("cancelling-events", "Cancelling events", "CancelEvent() and WasEventCanceled().", "events-natives-networking"),
  lesson("callbacks", "Callbacks", "Ask and wait for an answer with lib.callback.", "events-natives-networking"),
  lesson("state-bags", "State bags", "Entity/Player/Global state without events.", "events-natives-networking"),
  lesson("ox-lib-notifications-ui", "ox_lib: notifications and UI", "Notifications, inputs, progress bars, context menus.", "ui-and-nui"),
  lesson("sql-from-zero", "SQL from zero: oxmysql", "Parameterized queries; remember data safely.", "database-and-persistence"),
  lesson("oxmysql-crud", "Database with oxmysql (CRUD)", "CRUD without footguns; prepared statements, transactions.", "database-and-persistence"),
  lesson("persistence", "Persistence: cache and write-back", "Survive restarts without smashing the DB.", "database-and-persistence"),
  lesson("frameworks", "Frameworks: QBCore, ESX and Qbox", "Player objects, money, jobs, shared patterns.", "frameworks-and-stack"),
  lesson("heal-command", "/heal command: your first build", "Plan before coding; a command with a cooldown.", "lua-and-resource-basics"),
  lesson("teleport-menu", "Teleport menu with ox_lib", "Locations, permission checks, cooldowns.", "ui-and-nui"),
  lesson("mini-banking-capstone", "Mini banking capstone", "Balance checks, server validation, safe writes.", "database-and-persistence"),
  lesson("server-only-banking-audit", "Server-only banking and audit", "Persist balances, audit-log every transaction.", "database-and-persistence"),
  lesson("jobs-framework", "Jobs framework", "Clock-in, grades, a payroll loop that never double-pays.", "frameworks-and-stack"),
  lesson("http-webhooks", "HTTP requests and webhooks", "PerformHttpRequest, Discord webhooks, JSON.", "production-and-debugging"),
  lesson("exports", "Exports across resources", "exports(name, fn), server vs client.", "events-natives-networking"),
  lesson("promises", "Promises and async", "promise.new, resolve, Citizen.Await.", "events-natives-networking"),
  lesson("oop-metatables", "OOP via metatables", "setmetatable, __index, the class pattern.", "advanced-expansion"),
  lesson("performance-resmon", "Performance and profiling", "resmon, threads, the 0.5ms hot path.", "production-and-debugging"),
  lesson("network-onesync", "OneSync and routing buckets", "Cull distance, instancing, population.", "advanced-expansion"),
  lesson("anti-cheat", "Anti-cheat patterns", "Server-authority, rate limits, integrity.", "production-and-debugging"),
  lesson("debugging-like-a-developer", "Debugging like a developer", "Structured logging, pcall, stop-and-collect checklist.", "production-and-debugging"),

  /* ── Track C — Build the game world ─────────────────────── */
  lesson("ox-target-interactions", "ox_target: interact with anything", "Eye-targeting on props, peds, vehicles.", "interaction-and-entities"),
  lesson("spawning-entities-safely", "Spawning entities safely", "Model loading, handles, a registry for objects and peds.", "interaction-and-entities"),
  lesson("cleanup-discipline", "Cleanup discipline", "Delete on stop, drop, and timeout — no leaks.", "interaction-and-entities"),
  lesson("vehicles-spawn-modify-store", "Vehicles: spawn, modify, store", "Spawn patterns, network ownership, cleanup on timeout.", "interaction-and-entities"),
  lesson("handling-basics", "Handling basics and safe edits", "handling.meta with a Git revert path.", "interaction-and-entities"),
  lesson("vehicles-garages", "Vehicles and garages", "Plate-as-key, the spawn-store-retrieve loop.", "interaction-and-entities"),
  lesson("inventories", "Inventories", "Stack, weight, slot — the ox_inventory shape.", "interaction-and-entities"),
  lesson("nui-from-scratch", "NUI from scratch", "A Chromium overlay with two-way messages.", "ui-and-nui"),
  lesson("nui-advanced", "NUI advanced: React and Vite", "SetNuiFocus, callbacks, the production React setup.", "ui-and-nui"),

  /* ── QU hubs: cheatsheets ───────────────────────────────── */
  ...["lua-syntax", "events", "tables", "oxmysql", "ox-target", "ox-lib-ui", "entity-cleanup", "resource-skeleton"].map((s): Entry => ({
    slug: `cheatsheet-${s}`,
    title: `Cheatsheet: ${s.replace(/-/g, " ")}`,
    description: "One-page reference card.",
    url: `${QU}/cheatsheets/${s}`,
    category: "cheatsheets",
  })),

  /* ── QU hubs: copy-paste templates ──────────────────────── */
  ...["banking", "trade", "teleport", "vehicle-spawn", "ped-system", "prop-interaction", "revive-command", "sql-save-load", "nui-survey", "ox-target", "configurable-blips", "debug-capture", "entity-registry", "event-gateway", "map-asset-qa", "resource-skeleton"].map((s): Entry => ({
    slug: `template-${s}`,
    title: `Template: ${s.replace(/-/g, " ")}`,
    description: "Copy-paste system with a prerequisite lesson.",
    url: `${QU}/templates/${s}`,
    category: "templates",
  })),

  /* ── QU hubs: expansion deep-dives ──────────────────────── */
  ...["native-families", "performance-reliability", "sql-migrations", "vehicle-persistence", "prop-ped-systems", "advanced-logger", "spec-logging-rollback", "sql-failures", "entity-ownership-cleanup", "natives-reading-checklist", "framework-patterns"].map((s): Entry => ({
    slug: `expansion-${s}`,
    title: `Deep-dive: ${s.replace(/-/g, " ")}`,
    description: "Production-grade expansion of a core lesson.",
    url: `${QU}/expansion/${s}`,
    category: "advanced-expansion",
  })),

  /* ── QU hubs: server ops ────────────────────────────────── */
  { slug: "server-txadmin-server-cfg", title: "txAdmin and server.cfg", description: "Operate the panel and the config together.", url: `${QU}/server/txadmin-server-cfg`, category: "operations-and-launch" },
  { slug: "server-stack-dependencies", title: "The dependency spine", description: "MariaDB → oxmysql → ox_lib → framework, in order.", url: `${QU}/server/stack-dependencies`, category: "frameworks-and-stack" },
  { slug: "server-goodleaf-hosting", title: "Hosting with Goodleaf", description: "VPS hosting setup for FiveM.", url: `${QU}/server/goodleaf-hosting`, category: "operations-and-launch" },
  { slug: "server-qa-launch", title: "QA and launch", description: "Beta testing, issue capture, launch decision.", url: `${QU}/server/qa-launch`, category: "operations-and-launch" },
  { slug: "server-staff-permissions", title: "Staff and permissions", description: "ACE permissions and txAdmin roles without footguns.", url: `${QU}/server/staff-permissions`, category: "operations-and-launch" },
  { slug: "server-tools-artifacts", title: "Tools and artifacts", description: "Artifact updates and the tooling around them.", url: `${QU}/server/tools-artifacts`, category: "operations-and-launch" },
  { slug: "server-resources-assets", title: "Resources and assets", description: "Adding custom content with QA, not drag-and-drop.", url: `${QU}/server/resources-assets`, category: "operations-and-launch" },
  { slug: "server-concept-scope", title: "Concept and scope", description: "Define the server before you build it.", url: `${QU}/server/concept-scope`, category: "start-here" },

  /* ── QU hubs: reference ─────────────────────────────────── */
  { slug: "qu-error-catalog", title: "Error catalog", description: "Symptom → cause → fix, indexed.", url: `${QU}/resources/error-catalog`, category: "production-and-debugging" },
  { slug: "qu-framework-matrix", title: "Framework matrix", description: "ESX vs QBCore vs Qbox, compared honestly.", url: `${QU}/resources/framework-matrix`, category: "frameworks-and-stack" },
  { slug: "qu-install-fivem-script", title: "How to install a FiveM script", description: "The generic install workflow that fits any resource.", url: `${QU}/resources/install-fivem-script`, category: "start-here" },
  { slug: "qu-script-planning", title: "Script planning", description: "Plan before coding: spec, scope, edge cases.", url: `${QU}/resources/script-planning`, category: "lua-and-resource-basics" },
  { slug: "qu-starter-kit", title: "7-day browser starter kit", description: "Learn the core in your browser — no install needed.", url: `${QU}/starter-kit`, category: "start-here" },

  /* ── In-app quick-win guides ────────────────────────────── */
  { slug: "guide-server-launch-checklist", title: "Server Launch Checklist", description: "The 2–4h pre-launch sweep.", url: "/resources/server-launch-checklist", category: "operations-and-launch" },
  { slug: "guide-framework-setup-guide", title: "Framework Setup Guide", description: "ESX, QBCore, and QBox compared + install.", url: "/resources/framework-setup-guide", category: "frameworks-and-stack" },
  { slug: "guide-essential-scripts-pack", title: "Essential Scripts Pack", description: "15 scripts every server needs.", url: "/resources/essential-scripts-pack", category: "frameworks-and-stack" },
  { slug: "guide-lua-starter-template", title: "Lua Starter Template", description: "A clean resource skeleton to start from.", url: "/resources/lua-starter-template", category: "lua-and-resource-basics" },
  { slug: "guide-first-script-walkthrough", title: "First Script Walkthrough", description: "Build a /tp waypoint command end to end.", url: "/resources/first-script-walkthrough", category: "lua-and-resource-basics" },
  { slug: "guide-dev-environment-setup", title: "Dev Environment Setup", description: "Editor, extensions, local test server.", url: "/resources/dev-environment-setup", category: "lua-and-resource-basics" },
  { slug: "guide-tebex-store-setup", title: "Tebex Store Setup Guide", description: "Store, listings, payments — compliant from day one.", url: "/resources/tebex-store-setup", category: "monetization" },
  { slug: "guide-script-pricing-guide", title: "Script Pricing Guide", description: "Price against the market, not your hopes.", url: "/resources/script-pricing-guide", category: "monetization" },
  { slug: "guide-first-sale-blueprint", title: "First Sale Blueprint", description: "10 steps to your first Tebex sale within 72 hours.", url: "/resources/first-sale-blueprint", category: "monetization" },
];

async function main() {
  // Categories first
  const catIds = new Map<string, string>();
  for (const [i, cat] of CATEGORIES.entries()) {
    const row = await db.resourceCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, emoji: cat.emoji, position: i },
      create: { slug: cat.slug, name: cat.name, emoji: cat.emoji, position: i },
    });
    catIds.set(cat.slug, row.id);
  }
  console.log(`Upserted ${CATEGORIES.length} resource categories`);

  // Guard against accidental slug collisions inside ENTRIES
  const seen = new Set<string>();
  for (const e of ENTRIES) {
    if (seen.has(e.slug)) throw new Error(`Duplicate resource slug: ${e.slug}`);
    seen.add(e.slug);
  }

  let count = 0;
  for (const [i, e] of ENTRIES.entries()) {
    const data = {
      title: e.title,
      description: e.description,
      kind: "link",
      externalUrl: e.url,
      permissionLevel: 0, // library rows are an index; gating lives on the content itself
      published: true,
      categoryId: catIds.get(e.category)!,
      position: i,
    };
    await db.resource.upsert({
      where: { slug: e.slug },
      update: data,
      create: { slug: e.slug, ...data },
    });
    count++;
  }
  console.log(`Upserted ${count} library resources (links only, no content copied)`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[seed-resource-library] failed:", err);
    process.exit(1);
  });

