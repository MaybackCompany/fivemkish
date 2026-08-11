export type LessonTier = "core" | "optional" | "advanced" | "reference";

export interface Lesson {
  num: string;
  title: string;
  blurb: string;
  slug: string;
  tag: string;
  // Attainability tier. `core` = the mandatory spine to the track's first real
  // outcome; `optional` = useful but skippable; `advanced` = specialist/deep;
  // `reference` = lookup material, not a linear lesson. Drives the badge on the
  // track page and the "N core - M optional & advanced" count headline.
  tier: LessonTier;
  bonus?: boolean;
}

export interface Module {
  num: string;
  title: string;
  desc: string;
  lessons: Lesson[];
}

export interface Path {
  id: "server" | "scripts" | "gameworld";
  flag: string;
  title: string;
  desc: string;
  startIf: string;
  firstProof: string;
  modules: Module[];
}

export interface LessonLookupEntry {
  lesson: Lesson;
  module: Module;
  path: Path | null;
  prev: Lesson | null;
  next: Lesson | null;
  index: number;
}

// Two goal tracks. Each lesson lives in exactly one track, ordered so each step
// only depends on steps before it. Pick a goal, start at step 1. Modules follow
// the 2026 curriculum architecture: tooling and security come before the
// exercises that lean on them; specialist and reference material is tiered out
// of the core path so the visible count stays honest and attainable.
export const PATHS: Path[] = [
  {
    id: "server",
    flag: "Track A",
    title: "Run a FiveM server",
    desc: "Install, configure, and manage a FiveM server. No coding: you edit config, you don't write scripts.",
    startIf: "You want to run your own server.",
    firstProof: "A live, secured server your players can join.",
    modules: [
      {
        num: "A1",
        title: "Plan your server",
        desc: "Decide what you're building before you install anything.",
        lessons: [
          { num: "01", title: "Start here: running a FiveM server", blurb: "Who this track is for, the four layers of a server, and the exact path from nothing to live.", slug: "start-here-server-owner", tag: "Start here", tier: "core" },
          { num: "02", title: "Plan your first FiveM server", blurb: "Choose a hosting route, map the stack and dependencies, and define the first playable test before installing anything.", slug: "fivem-2026-orientation", tag: "Planning", tier: "core" },
        ],
      },
      {
        num: "A2",
        title: "Install your server",
        desc: "From an empty folder to a live framework server you can join.",
        lessons: [
          { num: "01", title: "Install the FiveM client", blurb: "Get FiveM installed and launching.", slug: "install-fivem-client", tag: "Setup", tier: "core" },
          { num: "02", title: "Install tools and database", blurb: "Editor, MySQL, and the tools every resource needs.", slug: "tools-and-database", tag: "Setup", tier: "core" },
          { num: "03", title: "Install your first server with txAdmin", blurb: "Download the latest artifact, open txAdmin, run a framework recipe, and join your own server.", slug: "artifacts-txadmin", tag: "Setup", tier: "core" },
          { num: "06", title: "Configure server.cfg: complete annotated guide", blurb: "ensure resources in the right order, wire dependencies.", slug: "server-cfg", tag: "Setup", tier: "core" },
          { num: "08", title: "Endpoints, ports, and going public", blurb: "endpoint_add lines, port 30120, and what to open so players outside your PC can join.", slug: "server-cfg-endpoints-ports", tag: "Networking", tier: "core" },
          { num: "09", title: "ConVars and secrets", blurb: "Keep webhook URLs and keys out of the repo with GetConvar.", slug: "convars-server-cfg", tag: "Security", tier: "core" },
          { num: "10", title: "Operate your server with txAdmin", blurb: "Players, resources, console: the panels you live in.", slug: "txadmin-tour", tag: "Setup", tier: "core" },
          { num: "12", title: "How to set up a FiveM server on Linux", blurb: "Ubuntu VPS from zero: artifacts, server.cfg, screen, firewall, and the modern stack.", slug: "linux-server-setup", tag: "Setup", tier: "optional" },
          { num: "13", title: "txAdmin recipes: what a build installs", blurb: "What a recipe actually sets up when you deploy: the resources, database, and config it wires for you.", slug: "txadmin-recipe", tag: "Reference", tier: "reference" },
        ],
      },
      {
        num: "A3",
        title: "Resources and database",
        desc: "Install any script the right way, and wire its database.",
        lessons: [
          { num: "01", title: "Organize your server: folders and resources", blurb: "server vs server-data, [category] folders, and why load order follows folders.", slug: "organize-server-folders", tag: "Setup", tier: "core" },
          { num: "02", title: "Install, update, disable, and remove any script", blurb: "Read the deps, install them first, import the SQL, ensure in order, restart.", slug: "install-a-script-walkthrough", tag: "Setup", tier: "core" },
          { num: "04", title: "Reading and editing a script's config.lua", blurb: "The Config table, what most scripts expose, and safe edits vs core logic.", slug: "script-config-files", tag: "Config", tier: "core" },
          { num: "05", title: "Databases, oxmysql, and SQL importing", blurb: "MariaDB → oxmysql → FiveM chain, connection strings, .sql files, and the database workflow.", slug: "databases-oxmysql", tag: "SQL", tier: "core" },
          { num: "06", title: "HeidiSQL hands-on", blurb: "Navigate HeidiSQL, run a table, import a script's SQL, and see a script's writes land.", slug: "heidisql-hands-on", tag: "SQL", tier: "core" },
          { num: "07", title: "Database backups and migrations", blurb: "Dump, store off-box, migrate safely, and test the restore.", slug: "database-backup-migration-sop", tag: "Data", tier: "core" },
        ],
      },
      {
        num: "A4",
        title: "Framework config",
        desc: "Permissions, jobs, and inventory in your framework.",
        lessons: [
          { num: "01", title: "Giving players permissions (ESX, QBCore, Qbox)", blurb: "ACE groups, add_principal, and admin/jobs in each framework.", slug: "player-permissions-frameworks", tag: "Permissions", tier: "core" },
          { num: "02", title: "FiveM ACE permissions and principals", blurb: "Player → Group → Permissions: the complete ACE system from principals to wildcards.", slug: "ace-permissions", tag: "Permissions", tier: "core" },
          { num: "03", title: "Create and edit jobs in your framework", blurb: "Define jobs and grades in qb-core/shared/jobs.lua, then assign them in game.", slug: "qbcore-jobs", tag: "Frameworks", tier: "core" },
          { num: "06", title: "Inventories", blurb: "Stack, weight, slot. The ox_inventory shape.", slug: "inventories", tag: "Gameplay", tier: "core" },
          { num: "07", title: "Creating items for ox and qs inventory", blurb: "data/items.lua, the icon, AddItem, and the qs-inventory equivalent.", slug: "creating-items-ox-qs-inventory", tag: "Items", tier: "optional" },
          { num: "08", title: "Configure qb-smallresources", blurb: "Where QBCore hides consumables, weapon draw, seatbelt, and more, and how to toggle one safely.", slug: "qb-smallresources", tag: "Frameworks", tier: "optional" },
        ],
      },
      {
        num: "A5",
        title: "Add content",
        desc: "Install add-on assets as streamed resources.",
        lessons: [
          { num: "01", title: "Clothing, EUP, and asset policy", blurb: "Add packs without tanking performance or licensing trouble.", slug: "clothing-eup-asset-policy", tag: "Assets", tier: "core" },
          { num: "02", title: "Add-on vehicles: the complete process", blurb: "Every file type, every data_file line, spawn code - the definitive add-on vehicle guide.", slug: "addon-vehicles-detailed", tag: "Assets", tier: "core" },
          { num: "03", title: "Stream add-on weapons and custom loadouts", blurb: "Weapon .yft/.ytd/, weapons.meta, GiveWeaponToPed, and inventory integration.", slug: "addon-weapons", tag: "Assets", tier: "optional" },
          { num: "04", title: "Stream add-on peds and custom characters", blurb: "Ped streaming, CreatePed, scenarios, guard tasks, and relationship groups.", slug: "addon-peds", tag: "Assets", tier: "optional" },
          { num: "05", title: "Change vehicle handling like a pro", blurb: "Tune mass, traction, suspension, and top speed. Test in real-time with vehicleDebug.", slug: "vehicle-handling-tuning", tag: "Handling", tier: "optional" },
          { num: "06", title: "Build a FiveM carpack from scratch", blurb: "Full carpack structure: data/, stream/, audio/, handling, spawn codes, fxmanifest integration.", slug: "carpack-from-scratch", tag: "Assets", tier: "advanced" },
          { num: "07", title: "Map an interior and stream it in FiveM", blurb: "CodeWalker MLO creation, export YMAP/YTYP, fxmanifest streaming, and collision fixes.", slug: "map-interior-stream", tag: "Assets", tier: "advanced" },
          { num: "08", title: "MLO and map optimization", blurb: "Collisions, LODs, asset weight, and a QA pass under load.", slug: "mlo-map-optimization", tag: "Assets", tier: "advanced" },
        ],
      },
      {
        num: "A6",
        title: "Test and optimize",
        desc: "Read errors and keep the box healthy under load.",
        lessons: [
          { num: "01", title: "Diagnose FiveM errors: console, txAdmin, and F8", blurb: "The three places FiveM shows errors, how to read any error to the resource, file, and line, and why client and server errors are separate.", slug: "read-console-txadmin-f8-errors", tag: "Debugging", tier: "core" },
          { num: "02", title: "Reading and fixing common errors", blurb: "The console errors every beginner hits: what each means and the fix.", slug: "fivem-error-catalog", tag: "Debugging", tier: "reference" },
        ],
      },
      {
        num: "A7",
        title: "Secure and launch",
        desc: "Harden the box, gate connections, and run the launch sweep.",
        lessons: [
          { num: "01", title: "Server security baseline", blurb: "Permissions, secrets, resource trust, webhook hygiene.", slug: "server-security-baseline", tag: "Security", tier: "core" },
          { num: "02", title: "Protect your server from common cheaters", blurb: "ConVars and ACE permissions that block explosions, ped spam, sound attacks, and teleporting.", slug: "server-hardening", tag: "Security", tier: "core" },
          { num: "03", title: "The connection flow: deferrals and queue", blurb: "playerConnecting, deferral cards, and gating who gets in.", slug: "deferrals-connection-queue", tag: "Ops", tier: "optional" },
          { num: "04", title: "DDoS, proxy, and networking basics", blurb: "Why nobody can join, why it lags, what protection does.", slug: "ddos-proxy-networking-basics", tag: "Networking", tier: "optional" },
          { num: "05", title: "Choosing an anti-cheat", blurb: "Evaluate options without snake oil. Authority comes first.", slug: "anti-cheat-evaluation-matrix", tag: "Security", tier: "optional" },
          { num: "06", title: "Voice setup and troubleshooting", blurb: "Proximity voice working, and the blockers that break it.", slug: "voice-setup-troubleshooting", tag: "Voice", tier: "optional" },
          { num: "07", title: "Shipping: launch checklist", blurb: "Production server.cfg and the pre-launch sweep.", slug: "shipping", tag: "Ops", tier: "core" },
        ],
      },
      {
        num: "A8",
        title: "Operate",
        desc: "Update, respond to incidents, and run the community.",
        lessons: [
          { num: "01", title: "Artifact update SOP", blurb: "Pin, back up, update, test, roll back. Beat the support clock.", slug: "artifact-update-sop", tag: "Ops", tier: "core" },
          { num: "02", title: "Incident log runbook", blurb: "Capture, reproduce, classify, fix, record. No panic edits.", slug: "incident-log-runbook", tag: "Ops", tier: "optional" },
          { num: "03", title: "Discord community ops kit", blurb: "Channels, roles, tickets, escalation, announcements.", slug: "discord-community-ops-kit", tag: "Community", tier: "optional" },
          { num: "04", title: "Quasar Store: every slash command", blurb: "Every Quasar Store script's chat command, grouped by script, with who can run it.", slug: "quasar-store-commands", tag: "Reference", tier: "reference" },
        ],
      },
    ],
  },
  {
    id: "scripts",
    flag: "Track B",
    title: "Build and sell FiveM scripts",
    desc: "Write FiveM scripts in Lua, from your first line to a resource you can sell.",
    startIf: "You want to write scripts.",
    firstProof: "A tested, documented FiveM resource ready to release or sell.",
    modules: [
      {
        num: "B1",
        title: "Developer setup",
        desc: "Tooling and version control before you write a line.",
        lessons: [
          { num: "01", title: "Start here: building FiveM scripts", blurb: "Who this track is for, the two-world rule, and the path from your first line of Lua to a sellable resource.", slug: "start-here-developer", tag: "Start here", tier: "core" },
          { num: "02", title: "Choose a runtime: Lua, JS, or C#", blurb: "Why Lua is the default, and when JavaScript or C# fit instead.", slug: "csharp-js-runtimes", tag: "Runtimes", tier: "optional" },
          { num: "03", title: "Set up VS Code for FiveM", blurb: "Editor, Lua language server, and Cfx native autocomplete.", slug: "vscode-fivem-setup", tag: "Tooling", tier: "core" },
          { num: "04", title: "Git and GitHub for FiveM developers", blurb: "Git without a terminal. The safety net every pro uses.", slug: "github-desktop", tag: "Tooling", tier: "core" },
          { num: "06", title: "Deploy changes from localhost to your server", blurb: "Code on your PC, push, pull on the VPS, restart, with a rollback path.", slug: "git-localhost-to-vps", tag: "Workflow", tier: "core" },
        ],
      },
      {
        num: "B2",
        title: "Lua fundamentals",
        desc: "Read and write Lua.",
        lessons: [
          { num: "01", title: "Your first line of Lua", blurb: "Print to the server console. Variables, strings, the most-used function in Lua.", slug: "first-line-of-lua", tag: "Lua core", tier: "core" },
          { num: "02", title: "Variables, numbers, strings", blurb: "Store, change, combine. The three data types you use 95% of the time.", slug: "variables-numbers-strings", tag: "Lua core", tier: "core" },
          { num: "03", title: "If, else, elseif", blurb: "Conditions, comparison operators, and nil vs false.", slug: "if-else-elseif", tag: "Lua core", tier: "core" },
          { num: "04", title: "Loops: for, while, when to stop", blurb: "Repeat actions and why a loop without Wait freezes the server.", slug: "loops", tag: "Lua core", tier: "core" },
          { num: "05", title: "Functions", blurb: "Reuse logic instead of copy-paste. Arguments and return values.", slug: "functions", tag: "Lua core", tier: "core" },
          { num: "06", title: "Tables", blurb: "Arrays, dictionaries, nesting. Lua's everything structure.", slug: "tables", tag: "Lua core", tier: "core" },
          { num: "07", title: "Read errors and debug your first script", blurb: "What nil, missing exports, and SQL errors actually mean. Optional, useful again later.", slug: "debug-class", tag: "Debugging", tier: "core" },
        ],
      },
      {
        num: "B3",
        title: "Your first resource",
        desc: "Turn Lua into a real FiveM resource.",
        lessons: [
          { num: "01", title: "Anatomy of a resource", blurb: "fxmanifest.lua line by line.", slug: "anatomy-of-a-resource", tag: "Skeleton", tier: "core" },
          { num: "02", title: "Client, server, shared", blurb: "Why the split exists and the one rule you never break.", slug: "client-server-shared", tag: "Skeleton", tier: "core" },
          { num: "03", title: "Your first FiveM script: an in-game command", blurb: "Build a /bananas command that prints to the F8 console in-game. Client vs server, your first real resource.", slug: "first-asset-banana-command", tag: "Lua core", tier: "core" },
          { num: "04", title: "Create a basic FiveM script from zero", blurb: "The minimum files, a thread, a chat command, and a key-press detector.", slug: "first-resource-skeleton", tag: "Scripting", tier: "core" },
          { num: "05", title: "Start, restart, stop: the dev loop", blurb: "ensure vs restart, reading the console as feedback.", slug: "dev-loop", tag: "Workflow", tier: "core" },
        ],
      },
      {
        num: "B4",
        title: "FiveM fundamentals",
        desc: "Natives, threads, events, and the trust boundary.",
        lessons: [
          { num: "01", title: "FiveM natives: the toolbox", blurb: "What a native is and how to find one in the docs.", slug: "natives-toolbox", tag: "Natives", tier: "core" },
          { num: "02", title: "Players, peds, and ids", blurb: "PlayerId vs PlayerPedId vs server id vs network id, and the source variable.", slug: "player-ped-ids", tag: "Mental model", tier: "core" },
          { num: "03", title: "Coordinates, vectors, and distance", blurb: "vector3, GetEntityCoords, heading, and #(a - b) distance checks.", slug: "coordinates-vectors-distance", tag: "Natives", tier: "core" },
          { num: "04", title: "Reading player input: controls and keys", blurb: "Control IDs, IsControlJustPressed, disabling keys, RegisterKeyMapping.", slug: "controls-and-input", tag: "Input", tier: "core" },
          { num: "05", title: "Two worlds, one resource", blurb: "Client vs server. They cannot read each other's variables.", slug: "two-worlds", tag: "Mental model", tier: "core" },
          { num: "06", title: "CreateThread and Wait", blurb: "Background loops without freezing the server.", slug: "createthread-and-wait", tag: "Threading", tier: "core" },
          { num: "07", title: "Trust and authority", blurb: "The server must stay in charge, or cheaters win.", slug: "trust-and-authority", tag: "Security", tier: "core" },
          { num: "08", title: "TriggerEvent: same-side", blurb: "A one-line pattern that keeps code clean.", slug: "trigger-event", tag: "Events", tier: "core" },
          { num: "09", title: "TriggerServer and TriggerClientEvent", blurb: "Crossing the wall, plus the source variable.", slug: "trigger-server-client-event", tag: "Events", tier: "core" },
          { num: "10", title: "Callbacks", blurb: "Ask and wait for an answer with lib.callback.", slug: "callbacks", tag: "Callbacks", tier: "core" },
          { num: "11", title: "ox_lib: notifications and UI", blurb: "Notifications, inputs, progress bars, and context menus.", slug: "ox-lib-notifications-ui", tag: "ox_lib", tier: "core" },
          { num: "12", title: "State bags: concepts and basic usage", blurb: "Shared state without events.", slug: "state-bags", tag: "State", tier: "optional" },
          { num: "13", title: "How to use State Bags", blurb: "Set, get, and react to State Bag changes - share data between resources without events.", slug: "state-bags-patterns", tag: "State", tier: "optional" },
          { num: "15", title: "Latent events", blurb: "Streaming big payloads without overflow.", slug: "latent-events", tag: "Events", tier: "optional" },
          { num: "16", title: "Cancelling events", blurb: "Stop an event before other handlers see it.", slug: "cancelling-events", tag: "Events", tier: "optional" },
          { num: "17", title: "Built-in resources: chat, spawnmanager, baseevents", blurb: "The stock resources every server runs and their hooks.", slug: "built-in-resources-chat-spawnmanager-baseevents", tag: "Built-ins", tier: "reference" },
        ],
      },
      {
        num: "B5",
        title: "Data and persistence",
        desc: "JSON, KVS, oxmysql, and data that survives a restart.",
        lessons: [
          { num: "01", title: "Using JSON in FiveM", blurb: "json.encode/decode, SaveResourceFile, LoadResourceFile, and multi-player data patterns.", slug: "json-in-fivem", tag: "Data", tier: "core" },
          { num: "02", title: "Persistence without a database: the KVS", blurb: "SetResourceKvp/GetResourceKvp for small state with no SQL.", slug: "kvs-no-database-persistence", tag: "SQL", tier: "optional" },
          { num: "03", title: "SQL fundamentals and your first queries", blurb: "Parameterized queries, remember data safely.", slug: "sql-from-zero", tag: "SQL", tier: "core" },
          { num: "05", title: "CRUD and prepared queries with oxmysql", blurb: "CRUD without footguns, prepared statements, transactions.", slug: "oxmysql-crud", tag: "SQL", tier: "core" },
          { num: "06", title: "Persistence: cache and write-back", blurb: "Survive restarts without smashing the DB.", slug: "persistence", tag: "SQL", tier: "core" },
        ],
      },
      {
        num: "B6",
        title: "Framework integration",
        desc: "Standalone vs frameworks, and the QBCore, Qbox, and ESX paths.",
        lessons: [
          { num: "01", title: "Framework integration: QBCore, Qbox, ESX", blurb: "Player objects, money, jobs, shared patterns.", slug: "frameworks", tag: "Frameworks", tier: "core" },
          { num: "03", title: "QBCore: how the framework works", blurb: "The Core object, PlayerData, server and client functions, commands, and callbacks.", slug: "qbcore-framework-guide", tag: "Frameworks", tier: "optional" },
          { num: "04", title: "ESX: how the framework works", blurb: "The shared object, xPlayer, money and jobs and items, commands, and callbacks.", slug: "esx-framework-guide", tag: "Frameworks", tier: "optional" },
          { num: "05", title: "Qbox: how the framework works", blurb: "The ox-based fork: direct exports, ox_inventory, ox_lib notify, commands, callbacks.", slug: "qbox-framework-guide", tag: "Frameworks", tier: "optional" },
          { num: "06", title: "Multi-character and identity systems", blurb: "License vs character id, and why everything keys off it.", slug: "multicharacter-identity-systems", tag: "Frameworks", tier: "advanced" },
          { num: "07", title: "Inventory migration: QB, ESX, ox", blurb: "Move to ox_inventory without losing player items.", slug: "inventory-migration-qb-esx-ox", tag: "Migration", tier: "advanced" },
          { num: "08", title: "QBCore to Qbox migration", blurb: "The ox stack, the bridge, and a staged cutover.", slug: "qbcore-to-qbox-migration", tag: "Migration", tier: "advanced" },
        ],
      },
      {
        num: "B7",
        title: "Build real products",
        desc: "Ship jobs, menus, trades, and a banking feature end to end.",
        lessons: [
          { num: "01", title: "/heal command: your first build", blurb: "Plan before coding. A command with a cooldown.", slug: "heal-command", tag: "Build", tier: "core" },
          { num: "02", title: "Jobs framework", blurb: "Clock-in, grades, a payroll loop that never double-pays.", slug: "jobs-framework", tag: "Gameplay", tier: "core" },
          { num: "03", title: "Mini banking capstone", blurb: "Balance checks, server validation, safe writes.", slug: "mini-banking-capstone", tag: "Capstone", tier: "core" },
          { num: "04", title: "Server-only banking and audit", blurb: "Persist balances, audit-log every transaction.", slug: "server-only-banking-audit", tag: "Capstone", tier: "core" },
          { num: "05", title: "Cleanup discipline", blurb: "Delete on stop, drop, and timeout. No leaks.", slug: "cleanup-discipline", tag: "Cleanup", tier: "core" },
          { num: "06", title: "ox_target: interact with anything", blurb: "Eye targeting on props, peds, vehicles.", slug: "ox-target-interactions", tag: "ox_target", tier: "optional" },
          { num: "07", title: "Spawning entities safely", blurb: "Model loading, handles, a registry for objects, props, peds.", slug: "spawning-entities-safely", tag: "Entities", tier: "optional" },
          { num: "08", title: "Teleport menu with ox_lib", blurb: "Locations, permission checks, cooldowns.", slug: "teleport-menu", tag: "Build", tier: "optional" },
          { num: "09", title: "Player-to-player trade system", blurb: "Build a server-authoritative trade with ox_inventory: ownership + proximity checks, both-confirm, anti-dupe lock.", slug: "trade-system", tag: "Build", tier: "optional" },
          { num: "10", title: "Player survey form with ox_lib", blurb: "A /survey command that draws a free NUI form, then re-validates every answer server-side.", slug: "survey-command", tag: "ox_lib", tier: "optional" },
          { num: "11", title: "Vehicles: spawn, modify, store", blurb: "Spawn patterns, network ownership, cleanup on timeout.", slug: "vehicles-spawn-modify-store", tag: "Vehicles", tier: "optional" },
          { num: "12", title: "Vehicles and garages", blurb: "Plate as key, the spawn-store-retrieve loop.", slug: "vehicles-garages", tag: "Gameplay", tier: "optional" },
          { num: "13", title: "Blips, markers, and checkpoints", blurb: "Map icons, world markers, and standing-in-it detection.", slug: "blips-markers-checkpoints", tag: "World", tier: "optional" },
          { num: "14", title: "Draw on screen: text, 3D text, and markers", blurb: "DrawText, a DrawText3D helper, DrawMarker, and gating the draw loop by distance.", slug: "drawtext-markers", tag: "World", tier: "optional" },
          { num: "15", title: "Animations and scenarios", blurb: "RequestAnimDict, TaskPlayAnim flags, scenarios, and ClearPedTasks.", slug: "animations-scenarios", tag: "World", tier: "optional" },
        ],
      },
      {
        num: "B8",
        title: "Interfaces (NUI)",
        desc: "Build in-game HTML/CSS/JS interfaces.",
        lessons: [
          { num: "01", title: "Build your first NUI with HTML, CSS, and JavaScript", blurb: "A Chromium overlay with two-way messages.", slug: "nui-from-scratch", tag: "NUI", tier: "core" },
          { num: "03", title: "NUI accessibility and performance", blurb: "Focus traps, resolution scaling, render cost, readability.", slug: "nui-accessibility-performance", tag: "NUI", tier: "core" },
          { num: "04", title: "NUI advanced: React and Vite", blurb: "SetNuiFocus, callbacks, the production React setup.", slug: "nui-advanced", tag: "NUI", tier: "advanced" },
          { num: "05", title: "Build FiveM UIs faster with fivem-ui-lib", blurb: "NUI simplified: .send() and .on() for Lua↔JS, built-in notifications, no boilerplate.", slug: "fivem-ui-lib", tag: "NUI", tier: "optional" },
          { num: "06", title: "DUI: render HTML on 3D surfaces", blurb: "Paint a live webpage onto a prop or screen with CreateDui.", slug: "dui-3d-surfaces", tag: "NUI", tier: "advanced" },
          { num: "07", title: "Reskin a script's UI colors", blurb: "Change NUI colors safely: find the CSS, edit values not structure, refresh.", slug: "reskin-script-ui-colors", tag: "NUI", tier: "optional" },
          { num: "08", title: "Custom loading screen with music", blurb: "Branded loading screen with logo, background, progress bar, rotating tips, and background music.", slug: "custom-loading-screen", tag: "NUI", tier: "optional" },
        ],
      },
      {
        num: "B9",
        title: "Production engineering",
        desc: "Exports, performance, OneSync, security, and production debugging.",
        lessons: [
          { num: "01", title: "Exports across resources", blurb: "exports(name, fn), server vs client.", slug: "exports", tag: "Architecture", tier: "core" },
          { num: "02", title: "HTTP requests and webhooks", blurb: "PerformHttpRequest, Discord webhooks, JSON.", slug: "http-webhooks", tag: "HTTP", tier: "core" },
          { num: "03", title: "Promises and async", blurb: "promise.new, resolve, Citizen.Await.", slug: "promises", tag: "Async", tier: "core" },
          { num: "04", title: "Measure performance with resmon and the profiler", blurb: "resmon, threads, the 0.5ms hot path.", slug: "performance-resmon", tag: "Performance", tier: "core" },
          { num: "06", title: "Optimize client, server, network, and database performance", blurb: "Distance checks, throttled loops, Wait tuning, and verifying your fix with resmon.", slug: "resource-performance-tune", tag: "Performance", tier: "core" },
          { num: "07", title: "Systematic debugging for production resources", blurb: "Structured logging, pcall, the stop-and-collect checklist.", slug: "debugging-like-a-developer", tag: "Debug", tier: "core" },
          { num: "09", title: "Anti-cheat patterns", blurb: "Server-authority, rate limits, integrity.", slug: "anti-cheat", tag: "Security", tier: "core" },
          { num: "10", title: "OneSync fundamentals and entity ownership", blurb: "Cull distance, instancing, population.", slug: "network-onesync", tag: "Networking", tier: "advanced" },
          { num: "12", title: "Migrating legacy resources to OneSync", blurb: "Entity ownership checks, scoped events, and the patterns that changed with OneSync.", slug: "onesync-migration", tag: "Networking", tier: "advanced" },
          { num: "13", title: "OOP via metatables", blurb: "setmetatable, __index, the class pattern.", slug: "oop-metatables", tag: "Lua", tier: "advanced" },
          { num: "14", title: "Multi-threading for advanced scripts", blurb: "Offload heavy computation to separate threads, use Citizen.SetTimeout for deferred work.", slug: "multithreading-patterns", tag: "Performance", tier: "advanced" },
          { num: "15", title: "Voice scripting: proximity, channels, radio", blurb: "The mumble natives that build voice features, beyond config.", slug: "voice-scripting-natives", tag: "Voice", tier: "advanced" },
          { num: "16", title: "Setting up C# for FiveM resources", blurb: "When C# beats Lua, the .NET project setup, BaseScript lifecycle, and calling natives from C#.", slug: "csharp-resource-setup", tag: "Scripting", tier: "advanced" },
          { num: "17", title: "Handling basics and safe edits", blurb: "handling.meta with a Git revert path.", slug: "handling-basics", tag: "Handling", tier: "optional" },
          { num: "18", title: "Add Discord rich presence to your server", blurb: "Show player count, server name, and custom art in Discord with a Join button.", slug: "discord-rich-presence", tag: "Integration", tier: "optional" },
        ],
      },
      {
        num: "B10",
        title: "Test and release",
        desc: "Review, version, and package for release.",
        lessons: [
          { num: "01", title: "Production code review checklist", blurb: "Security, performance, correctness, on every change.", slug: "fivem-code-review-checklist", tag: "Quality", tier: "core" },
          { num: "02", title: "Release notes and semantic versioning", blurb: "MAJOR.MINOR.PATCH, changelogs, tagged releases.", slug: "script-release-notes-semver", tag: "Product", tier: "core" },
          { num: "03", title: "Webhooks and privacy", blurb: "Server-side only, redact data, rate-limit, split by severity.", slug: "webhooks-privacy-and-redaction", tag: "Security", tier: "optional" },
        ],
      },
      {
        num: "B11",
        title: "Sell and support",
        desc: "License, sell on Tebex, and support paying customers.",
        lessons: [
          { num: "01", title: "Resource licensing and escrow", blurb: "Open vs escrowed, buyer editing rights, protect your core.", slug: "resource-licensing-escrow", tag: "Business", tier: "core" },
          { num: "02", title: "Build and grow a trustworthy Tebex store", blurb: "Store setup, package pages, test delivery, offers, growth tools, and a measured launch plan.", slug: "tebex-store-growth", tag: "Business", tier: "core" },
          { num: "03", title: "Tebex compliance and refunds", blurb: "Refund policy, chargebacks, records, platform rules.", slug: "tebex-compliance-refunds", tag: "Business", tier: "core" },
          { num: "04", title: "Paid script support workflow", blurb: "Intake template, reproduction, triage, fix-and-release.", slug: "paid-script-support-workflow", tag: "Product", tier: "core" },
        ],
      },
    ],
  },
];

const LESSONS_WITH_CONTEXT = PATHS.flatMap((path) =>
  path.modules.flatMap((module) => module.lessons.map((lesson) => ({ path, module, lesson }))),
);

/** Count a track's lessons split by tier, for the attainability headline. */
export function tierCounts(pathId: string): { core: number; extra: number; total: number } {
  const path = PATHS.find((p) => p.id === pathId);
  const lessons = path ? path.modules.flatMap((m) => m.lessons) : [];
  const core = lessons.filter((l) => l.tier === "core").length;
  return { core, extra: lessons.length - core, total: lessons.length };
}

export const STATS = [
  { value: PATHS.length, label: "learning tracks" },
  { value: LESSONS_WITH_CONTEXT.filter(({ lesson }) => lesson.tier === "core").length, label: "core lessons" },
  { value: LESSONS_WITH_CONTEXT.filter(({ lesson }) => lesson.tier !== "core").length, label: "optional & advanced guides" },
  { value: 7, label: "project templates" },
] as const;

const LESSON_GROUPS: Array<{ path: Path | null; module: Module }> = PATHS.flatMap((path) =>
  path.modules.map((module) => ({ path, module })),
);

export const ORDERED_LESSONS: Lesson[] = LESSON_GROUPS.flatMap(({ module }) => module.lessons);

export const LESSON_LOOKUP: Record<string, LessonLookupEntry> = LESSON_GROUPS.reduce(
  (lookup, group) => {
    group.module.lessons.forEach((lesson) => {
      const index = ORDERED_LESSONS.findIndex((orderedLesson) => orderedLesson.slug === lesson.slug);
      lookup[lesson.slug] = {
        lesson,
        module: group.module,
        path: group.path,
        prev: ORDERED_LESSONS[index - 1] ?? null,
        next: ORDERED_LESSONS[index + 1] ?? null,
        index,
      };
    });

    return lookup;
  },
  {} as Record<string, LessonLookupEntry>,
);

export function getLessonLookup(slug: string): LessonLookupEntry | null {
  return LESSON_LOOKUP[slug] ?? null;
}

// Top-of-funnel free lessons: the highest-intent, highest-search-volume module
// of each exposed track — Track A's install module (A2) and Track B's Lua
// fundamentals (B2). These render in full to logged-out visitors and crawlers
// (real indexable content that pulls search traffic into the paid school);
// every other lesson shows a first-section preview behind the paywall. When
// module numbers move, update this set so the install + Lua lessons stay free.
export const FREE_MODULE_NUMS: ReadonlySet<string> = new Set(["A2", "B2"]);

export const FREE_LESSON_SLUGS: ReadonlySet<string> = new Set(
  PATHS.flatMap((path) =>
    path.modules
      .filter((module) => FREE_MODULE_NUMS.has(module.num))
      .flatMap((module) => module.lessons.map((lesson) => lesson.slug)),
  ),
);

export function isFreeLesson(slug: string): boolean {
  return FREE_LESSON_SLUGS.has(slug);
}

