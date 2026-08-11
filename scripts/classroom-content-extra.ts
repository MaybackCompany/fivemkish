/**
 * Second content overlay for the classroom migration — covers every remaining
 * class video (Alphi, JaxDanger, Matej, the captioned Loom "class recordings",
 * and the mis-bucketed Kishi security set). Same shape as classroom-content.ts.
 *
 * Guides follow a teaching structure (thesis -> prerequisites -> steps ->
 * pitfalls -> done-when) and cite a primary source to read/watch alongside the
 * video, so a learner grounds the skill in a trusted reference, not just the
 * recording. Keyed by the EXACT original Discord thread title.
 */
import type { LessonContent } from "./classroom-content";

/** Build guide HTML. `source` is an optional {label, url} primary reference. */
function sop(
  hook: string,
  before: string[],
  steps: string[],
  watch: string[],
  done: string,
  source?: { label: string; url: string },
): string {
  const parts = [
    `<p><strong>${hook}</strong></p>`,
    `<h4>Before you start</h4><ul>${before.map((b) => `<li>${b}</li>`).join("")}</ul>`,
    `<h4>What you'll do</h4><ol>${steps.map((s) => `<li>${s}</li>`).join("")}</ol>`,
    `<h4>Watch out for</h4><ul>${watch.map((w) => `<li>${w}</li>`).join("")}</ul>`,
    `<h4>Done when</h4><p>${done}</p>`,
  ];
  if (source) {
    parts.push(
      `<h4>Primary source</h4><p>Read alongside the video: <a href="${source.url}" target="_blank" rel="noreferrer">${source.label}</a></p>`,
    );
  }
  return parts.join("\n");
}

const FIVEM_DOCS = { label: "FiveM native reference & docs", url: "https://docs.fivem.net/docs/" };
const OXLIB = { label: "ox_lib documentation", url: "https://overextended.dev/ox_lib" };

export const CONTENT_EXTRA: Record<string, LessonContent> = {
  // ────────────────────────── Alphi · Coding Cookbook ──────────────────────────
  "Coding Cookbook - Become a qualified Developer": {
    title: "1 · Dev standards — code like a real developer",
    richText: sop(
      "Stop copy-pasting scripts you don't understand and start writing code you can reason about.",
      ["A working FiveM server you can restart", "VS Code installed", "Basic Lua from a Zero-to-Hero style intro helps but isn't required"],
      [
        "Set up a clean project structure (one folder per resource, predictable file names)",
        "Adopt naming conventions for variables, events and exports",
        "Learn to read an error and trace it back to the file and line",
        "Write small, single-purpose functions instead of one giant script block",
        "Use comments to explain <em>why</em>, not <em>what</em>",
      ],
      [
        "Copying a full script without understanding it means you can't fix it when it breaks",
        "Global variables leak across resources — prefer <code>local</code>",
        "Inconsistent naming is the #1 reason a codebase becomes unmaintainable",
      ],
      "You can start a new resource with a clean structure and explain every line you wrote.",
      FIVEM_DOCS,
    ),
  },
  "Alphis COOKBOOK Session 2 / Quasar University": {
    title: "2 · Lua standards, SQL tools & Git",
    richText: sop(
      "Level up from working code to professional code: consistent Lua, a real database workflow, and version control.",
      ["Cookbook session 1 (dev standards)", "A database (MariaDB/MySQL) connected via oxmysql or mysql-async"],
      [
        "Apply Lua style standards: indentation, early returns, guard clauses",
        "Query your database safely with parameterised queries via oxmysql",
        "Initialise a Git repository for your resource",
        "Commit in small, meaningful steps and write clear commit messages",
        "Use <code>.gitignore</code> to keep secrets and build junk out of the repo",
      ],
      [
        "String-concatenating SQL is an injection risk — always use <code>?</code> placeholders",
        "Committing your <code>server.cfg</code> or keys leaks secrets — gitignore them",
        "Force-pushing over shared history destroys teammates' work",
      ],
      "Your resource lives in Git with clean commits and every DB query is parameterised.",
      { label: "oxmysql — safe database queries", url: "https://overextended.dev/oxmysql" },
    ),
  },
  "FiveM Dev Fundamentals: SQL, JS/LUA, Git Masterclass | Quasar University": {
    title: "3 · SQL, JS/Lua & Git — the full fundamentals",
    richText: sop(
      "Tie the toolchain together: database, both scripting languages, and version control in one workflow.",
      ["Cookbook sessions 1 and 2"],
      [
        "Model a simple table (players, items) and write create/read/update queries",
        "Decide when to use Lua (game logic) vs JS (NUI / heavier processing)",
        "Wire a Lua resource and a JS/NUI front-end together",
        "Branch in Git for a new feature, then merge it back",
        "Review your own diff before committing",
      ],
      [
        "Running DB writes on every frame will tank your server — batch and cache",
        "Mixing languages without a clear boundary makes bugs hard to trace",
        "Long-lived feature branches drift and become painful to merge",
      ],
      "You can build a small feature end-to-end (DB + Lua + NUI) and ship it on a Git branch.",
      FIVEM_DOCS,
    ),
  },

  // ────────────────────────── Alphi · Live Scripting Builds ──────────────────────────
  "Alphi Dev Masterclass #1": {
    title: "1 · Dev masterclass — mindset & first build",
    richText: sop(
      "Set the foundation: how a professional FiveM developer approaches a build before writing code.",
      ["A FiveM server you can restart", "VS Code"],
      [
        "Break a feature request into small, testable pieces",
        "Sketch the client/server split before coding",
        "Scaffold a resource and confirm it loads",
        "Add one small piece of behaviour and test it in-game",
        "Iterate: build a little, test a little",
      ],
      [
        "Trying to build the whole feature before testing anything hides where bugs come from",
        "Skipping the client/server plan leads to insecure or laggy scripts",
      ],
      "You can turn a vague feature idea into a short, ordered build plan.",
      FIVEM_DOCS,
    ),
  },
  "Scripting Class – Admin Script | LUA + UI": {
    title: "Admin script — Lua logic + NUI panel",
    richText: sop(
      "Build an admin tool: server-side permission checks plus a clean NUI panel to trigger actions.",
      ["Lua basics and events", "A resource that loads", "Comfort opening/closing an NUI"],
      [
        "Define admin permissions on the server (ace perms or a DB flag)",
        "Build an NUI panel (HTML/CSS/JS) with buttons for each action",
        "Send actions from NUI to Lua with a fetch/NUI callback",
        "Validate the caller is actually an admin on the server before acting",
        "Return a result to the NUI so the admin sees success/failure",
      ],
      [
        "NEVER trust the NUI — verify admin rights server-side on every action",
        "Exposing raw commands to the client lets cheaters call them too",
        "Leaving the NUI focused traps the player's mouse — release focus after use",
      ],
      "An admin can open the panel, trigger an action, and non-admins are rejected server-side.",
      { label: "FiveM NUI documentation", url: "https://docs.fivem.net/docs/scripting-manual/nui-development/" },
    ),
  },
  "Alphi – Admin Menu (Part 2)": {
    title: "Admin menu — part 2 (actions & polish)",
    richText: sop(
      "Extend the admin menu with real moderation actions and a polished, usable layout.",
      ["Admin script part 1 (permissions + panel)"],
      [
        "Add player-targeted actions (kick, teleport, spectate)",
        "Populate a live player list from the server",
        "Confirm destructive actions before they run",
        "Style the menu for fast scanning (grouping, clear labels)",
        "Log every admin action server-side for accountability",
      ],
      [
        "Actions without a server-side permission re-check can be spoofed",
        "No confirmation on kick/ban leads to costly misclicks",
        "An unlogged admin panel makes abuse impossible to trace",
      ],
      "Admins can act on specific players safely, and every action is logged.",
      { label: "FiveM server commands & ace perms", url: "https://docs.fivem.net/docs/server-manual/server-commands/" },
    ),
  },
  "Alphi coding a speed cam LIVE / Session 2": {
    title: "Speed camera — live build (session 2)",
    richText: sop(
      "Build a working speed-camera zone that detects fast vehicles and reacts.",
      ["Lua, events, and basic natives", "A resource that loads"],
      [
        "Place a camera position and define a detection zone",
        "Read the player's vehicle speed with the right native",
        "Trigger when speed exceeds a threshold inside the zone",
        "Give feedback (notification, flash, fine) on the server",
        "Debounce so one pass doesn't fire repeatedly",
      ],
      [
        "Reading speed every frame for every player is expensive — gate it by proximity",
        "Client-reported speed can be faked; confirm server-side before fining",
        "No debounce means a single car triggers dozens of events",
      ],
      "Driving fast past the camera fires exactly once and applies the consequence.",
      { label: "GetEntitySpeed native", url: "https://docs.fivem.net/natives/?_0xD5037BA82E12416F" },
    ),
  },
  "Quasar University / Alphi Speed Cam Script / FiveM University": {
    title: "Speed cam — full script & refinements",
    richText: sop(
      "Turn the live speed-cam build into a finished, configurable resource.",
      ["The speed-cam live build session"],
      [
        "Move hard-coded values (threshold, fine, positions) into a config",
        "Support multiple camera locations from a table",
        "Add a cooldown per player so fines don't spam",
        "Optimise the detection loop with distance checks and sleep",
        "Test edge cases (passengers, teleporting, disconnects)",
      ],
      [
        "One global cooldown instead of per-player breaks with many drivers",
        "A tight loop with no <code>Wait</code> will hitch the client",
        "Storing config in code means every change needs a redeploy",
      ],
      "The speed cam runs from a config, handles many cameras, and performs well under load.",
      FIVEM_DOCS,
    ),
  },
  "Professor Alphi / Making a ring system LIVE / Mastering LUA": {
    title: "Ring system — live build",
    richText: sop(
      "Build a wearable-item (ring) system: give, equip, and apply an effect.",
      ["Lua, tables, and events", "An inventory system or a simple item store"],
      [
        "Define the ring as an item with metadata",
        "Handle equipping/unequipping via events",
        "Apply the ring's effect while equipped (stat, cosmetic, ability)",
        "Persist equipped state so it survives relog",
        "Remove the effect cleanly on unequip or disconnect",
      ],
      [
        "Applying an effect on the client without server validation is exploitable",
        "Forgetting to remove effects on disconnect leaves ghost buffs",
        "Not persisting state means players lose their equipped ring on relog",
      ],
      "A player can equip the ring, gain its effect, relog, and still have it applied.",
      OXLIB,
    ),
  },

  // ────────────────────────── JaxDanger ──────────────────────────
  "Getting Started as a FiveM Developer": {
    title: "1 · Getting started as a FiveM developer",
    richText: sop(
      "Go from player to developer: understand how a FiveM server is built from resources.",
      ["A FiveM server (txAdmin or local artifacts)", "VS Code"],
      [
        "Understand the resource model and <code>fxmanifest.lua</code>",
        "Learn the client/server/shared script split",
        "Create and <code>ensure</code> your first resource",
        "Read the F8 console and server console for output",
        "Find and read a native in the FiveM docs",
      ],
      [
        "Editing files without restarting the resource means nothing changes",
        "Putting server logic in a client script exposes it to cheaters",
        "Skipping the docs and guessing native names wastes hours",
      ],
      "You understand what a resource is and can create, load, and debug a basic one.",
      FIVEM_DOCS,
    ),
  },
  "Creating a Banking Script in FiveM": {
    title: "Build a banking script",
    richText: sop(
      "Build a bank: balances, deposits, withdrawals, and transfers — all server-authoritative.",
      ["Lua, events, and a database (oxmysql)"],
      [
        "Model an accounts table (identifier, balance)",
        "Load a player's balance on join",
        "Handle deposit/withdraw/transfer as server events",
        "Validate every amount server-side (positive, sufficient funds)",
        "Persist balance changes to the database atomically",
      ],
      [
        "Trusting a client-sent balance is a duplication exploit waiting to happen",
        "Non-atomic transfers can create or destroy money on a crash",
        "Missing negative-amount checks let players 'withdraw' into debt",
      ],
      "Money can only change through validated server events, and balances survive restarts.",
      { label: "oxmysql — transactions", url: "https://overextended.dev/oxmysql" },
    ),
  },
  "How to Use ReactJS in Your FiveM LUA Scripts": {
    title: "Use ReactJS in your NUI",
    richText: sop(
      "Build modern, reactive FiveM UIs with React instead of hand-written HTML/JS.",
      ["Basic NUI (a resource that shows an HTML page)", "Node.js installed for the build step"],
      [
        "Scaffold a React app inside your resource's NUI folder",
        "Build it to static files the NUI can load",
        "Send data from Lua to React with <code>SendNUIMessage</code>",
        "Send actions from React back to Lua with fetch/NUI callbacks",
        "Manage open/close and focus from Lua",
      ],
      [
        "Shipping the dev server instead of a production build bloats and breaks the NUI",
        "Forgetting <code>RegisterNUICallback</code> means React actions do nothing",
        "Leaving NUI focus on traps the player — release it when the UI closes",
      ],
      "Your React UI receives live data from Lua and sends actions back reliably.",
      { label: "FiveM NUI callbacks", url: "https://docs.fivem.net/docs/scripting-manual/nui-development/nui-callbacks/" },
    ),
  },
  "Learn how OXLib makes FiveM development easier": {
    title: "Why ox_lib makes development easier",
    richText: sop(
      "Stop reinventing menus, notifications, and callbacks — ox_lib gives you clean, shared primitives.",
      ["A resource that loads", "ox_lib installed and started before your resource"],
      [
        "Add <code>ox_lib</code> as a dependency in your manifest",
        "Replace custom notifications with <code>lib.notify</code>",
        "Build menus and inputs with <code>lib.registerContext</code> / <code>lib.inputDialog</code>",
        "Use <code>lib.callback</code> for clean server/client request-response",
        "Use <code>lib.points</code> / zones instead of hand-rolled distance loops",
      ],
      [
        "Not declaring ox_lib as a dependency causes load-order errors",
        "Mixing ox_lib callbacks with raw events for the same flow gets confusing",
        "Copying ox_lib snippets without reading the docs hides available options",
      ],
      "You can build a menu, notify the player, and do a server callback using ox_lib.",
      OXLIB,
    ),
  },
  "Making your own Framework with JaxDanger": {
    title: "Build your own framework — OOP foundations",
    richText: sop(
      "Understand what a framework (ESX/QBCore) actually does by building a tiny one with OOP patterns.",
      ["Solid Lua including tables and functions", "Familiarity with events and exports"],
      [
        "Model a Player as an object (table + methods) with metatables",
        "Store online players in a central registry",
        "Expose framework functions via <code>exports</code> for other resources",
        "Handle player load/unload lifecycle events",
        "Persist player data to the database on save",
      ],
      [
        "Global mutable state without a registry leads to desync bugs",
        "Exposing internal tables directly lets other resources corrupt state",
        "Saving on every change hammers the DB — save on interval and on logout",
      ],
      "You can explain how ESX/QBCore structure players and expose functions, because you built the pattern.",
      { label: "Lua metatables & OOP", url: "https://www.lua.org/manual/5.4/manual.html#2.4" },
    ),
  },

  // ────────────────────────── Matej · Mapping ──────────────────────────
  "The basics of mapping in FiveM": {
    title: "Mapping basics — MLOs, props & CodeWalker",
    richText: sop(
      "Place your first custom map: understand MLOs, props, and the tools that put them in the world.",
      ["A FiveM server you can restart", "CodeWalker downloaded (for viewing/placing)"],
      [
        "Understand the difference between an MLO (interior) and prop placement",
        "Open the world in CodeWalker and find a location",
        "Place props / objects and export a ymap",
        "Package the map as a resource and <code>ensure</code> it",
        "Test collision and LOD in-game",
      ],
      [
        "Overlapping or floating props break immersion — check placement in-game",
        "Too many high-detail props in one area tanks FPS",
        "Missing the ymap in the manifest means the map never loads",
      ],
      "Your custom props load in-game at the right position with working collision.",
      { label: "FiveM map/asset docs", url: "https://docs.fivem.net/docs/game-references/" },
    ),
  },

  // ────────────────────────── Recorded · FiveM Build Sessions (Loom) ──────────────────────────
  "Creating a FiveM Server - Full Setup (MariaDB + First Script)": {
    title: "1 · Server setup — artifacts, MariaDB & first script",
    richText: sop(
      "Stand up a real FiveM server from nothing: artifacts, a MariaDB database, and a working first resource.",
      ["A machine or a host (this session uses GoodLeaf Hosting)", "Basic comfort with a terminal"],
      [
        "Download the server artifacts and folder structure",
        "Install and connect MariaDB, create the database",
        "Configure <code>server.cfg</code> (license key, db connection, ensures)",
        "Create and <code>ensure</code> your first resource",
        "Boot the server and connect to confirm it works",
      ],
      [
        "A wrong or missing <code>connection_string</code> makes every DB query fail silently",
        "Committing your license key or db password leaks them",
        "Skipping <code>ensure</code> means your resource never starts",
      ],
      "Your server boots clean, the database connects, and your first resource runs.",
      { label: "FiveM server setup guide", url: "https://docs.fivem.net/docs/server-manual/setting-up-a-server/" },
    ),
  },
  "FiveM Scripting Fundamentals — Debugging, Natives, Vectors & Polyzones": {
    title: "2 · Scripting fundamentals — natives, vectors & polyzones",
    richText: sop(
      "Master the core building blocks every script uses: natives, vectors, and zones.",
      ["Basic Lua", "A resource that loads"],
      [
        "Look up and call natives correctly from the docs",
        "Work with <code>vector3</code>/<code>vector4</code> coordinates and distance",
        "Detect when a player enters/leaves an area with polyzones",
        "Print and inspect values while developing",
        "Combine these to trigger logic at a location",
      ],
      [
        "Passing the wrong argument types to a native fails silently or crashes",
        "Recomputing distance every frame for everything is a performance killer",
        "Confusing client-only vs server-only natives causes 'nil' errors",
      ],
      "You can make something happen when a player reaches a specific point in the world.",
      { label: "ox_lib zones", url: "https://overextended.dev/ox_lib/Modules/Zones/Shared" },
    ),
  },
  "FiveM Debugging - Understand how errors work on FiveM": {
    title: "3 · How errors work (client vs server)",
    richText: sop(
      "Read FiveM errors like a developer instead of guessing — know where they come from and what they mean.",
      ["A resource that loads (even if it errors)"],
      [
        "Open the F8 client console and the server console",
        "Read a stack trace: file, line, and the actual message",
        "Tell client errors from server errors by where they appear",
        "Reproduce an error deliberately to understand it",
        "Fix the root cause, then confirm the error is gone",
      ],
      [
        "Ignoring the first error and chasing later ones — the first is usually the cause",
        "Assuming an error is server-side when it's printing in F8 (client)",
        "'Fixing' by deleting the failing line instead of understanding it",
      ],
      "Given an error, you can say which side it's on and trace it to the exact line.",
      { label: "FiveM console & debugging", url: "https://docs.fivem.net/docs/scripting-manual/debugging/" },
    ),
  },
  "Debug Like a Pro in FiveM — Trigger Bugs on Purpose & Fix Them (Client/Server)": {
    title: "4 · Debug like a pro — reproduce, then fix",
    richText: sop(
      "Build a repeatable debugging method: trigger bugs on purpose so you can fix them with confidence.",
      ["Understanding of how errors print (previous lesson)"],
      [
        "Form a hypothesis about what's breaking",
        "Add targeted prints / <code>lib.print</code> to test it",
        "Trigger the bug deliberately to confirm the cause",
        "Change one thing at a time and re-test",
        "Remove debug prints once fixed",
      ],
      [
        "Changing several things at once so you don't know what fixed it",
        "Leaving spammy prints in production",
        "Debugging on the wrong side (client vs server) wastes time",
      ],
      "You can reliably reproduce a bug, isolate its cause, and confirm the fix.",
      FIVEM_DOCS,
    ),
  },
  "Callbacks vs Events in FiveM (Lua) — Server ↔ Client Explained": {
    title: "5 · Callbacks vs events — server and client",
    richText: sop(
      "Know exactly when to use an event and when to use a callback — the source of endless confusion.",
      ["Events basics (RegisterNetEvent / TriggerServerEvent)"],
      [
        "Use events for fire-and-forget messages (no reply needed)",
        "Use callbacks when you need a value back (request-response)",
        "Implement a server callback with <code>lib.callback</code>",
        "Await the result on the client cleanly",
        "Validate inputs on the server for both",
      ],
      [
        "Faking request-response with two events creates race conditions",
        "Never trusting the client still applies — validate callback inputs too",
        "Blocking the thread waiting for a reply freezes the client",
      ],
      "You can pick the right tool and get a validated value back from the server.",
      { label: "ox_lib callbacks", url: "https://overextended.dev/ox_lib/Modules/Callback/Lua/Client" },
    ),
  },
  "Skill Check System in FiveM — Build a Lockpicking Mini-Game (NUI)": {
    title: "6 · Lockpicking mini-game — skill check + NUI",
    richText: sop(
      "Build a lockpicking skill-check: an NUI mini-game whose result is trusted only on the server.",
      ["NUI basics", "Callbacks vs events (previous lesson)", "ox_lib installed"],
      [
        "Trigger the skill check from an interaction (target/zone)",
        "Run the mini-game in NUI (or use <code>lib.skillCheck</code>)",
        "Return pass/fail from NUI to Lua",
        "Have the SERVER decide the outcome and grant the reward",
        "Handle cancel / timeout gracefully",
      ],
      [
        "Letting the client report 'success' lets cheaters auto-pass — the server must gate the reward",
        "No timeout leaves the player stuck in the mini-game",
        "Not releasing NUI focus traps the mouse",
      ],
      "Passing the skill check grants the reward, and a spoofed 'pass' is rejected server-side.",
      { label: "ox_lib skillCheck", url: "https://overextended.dev/ox_lib/Modules/SkillCheck/Client" },
    ),
  },
  "Build a “Drug Script” in FiveM (Lua + ox_lib) - Step-by-Step (Part 1)": {
    title: "7 · Drug script with ox_lib (part 1)",
    richText: sop(
      "Build a complete gameplay loop with ox_lib: zones, interaction, progress, and server-side rewards.",
      ["Zones and callbacks", "ox_lib and an inventory (ox_inventory or similar)"],
      [
        "Define processing zones with ox_lib points",
        "Add an interaction (target) to start processing",
        "Show a progress bar with <code>lib.progressBar</code>",
        "Grant/remove items on the SERVER after progress completes",
        "Gate the whole loop behind server validation",
      ],
      [
        "Granting items on the client is an instant duplication exploit",
        "No cooldown/limit turns the loop into infinite money",
        "Heavy per-frame zone checks hurt performance — use ox_lib points",
      ],
      "A player can run the full processing loop, and all item changes happen server-side.",
      OXLIB,
    ),
  },
  "Creating an ATM Robbery Script in GTA 5 FiveM - with OxLib": {
    title: "8 · ATM robbery script with ox_lib",
    richText: sop(
      "Build an ATM robbery: interaction, skill check/progress, cooldown, and a server-granted payout.",
      ["The drug-script / gameplay-loop lesson helps", "ox_lib installed"],
      [
        "Add a target/interaction to ATM props",
        "Require a tool or condition to start",
        "Run a skill check or progress bar",
        "Grant the payout on the SERVER with a per-ATM cooldown",
        "Optionally alert police via an event",
      ],
      [
        "Client-granted cash is a duplication exploit — pay out server-side only",
        "No per-ATM cooldown lets players farm one ATM forever",
        "Forgetting to validate the tool/condition server-side bypasses the requirement",
      ],
      "Robbing an ATM pays out once per cooldown, validated entirely on the server.",
      OXLIB,
    ),
  },

  // ────────────────────────── Kishi · Systems & Security ──────────────────────────
  "HOW TO INSTALL & SETUP KALI LINUX": {
    title: "Install & set up Kali Linux (security lab)",
    richText: sop(
      "Set up a safe, isolated environment to learn security concepts — never against systems you don't own.",
      ["A PC with virtualisation support", "VirtualBox or VMware installed"],
      [
        "Download the official Kali Linux image",
        "Create a virtual machine and allocate resources",
        "Install Kali inside the VM (isolated from your main OS)",
        "Update the system and tools",
        "Snapshot the clean state so you can reset",
      ],
      [
        "Only ever test against systems you own or have explicit permission for — unauthorised access is illegal",
        "Running security tools on your host network can disrupt it — keep the VM isolated",
        "An un-updated Kali has outdated, unreliable tools",
      ],
      "You have an isolated Kali VM you can safely experiment and reset in.",
      { label: "Kali Linux official docs", url: "https://www.kali.org/docs/" },
    ),
  },
  "Master the Essentials of Online Security": {
    title: "Online security essentials",
    richText: sop(
      "Protect yourself, your server, and your players with the security fundamentals every owner needs.",
      ["No prerequisites — this is foundational"],
      [
        "Use a password manager and unique passwords everywhere",
        "Turn on 2FA for Discord, hosting, email, and Tebex",
        "Recognise phishing and fake 'staff' DMs",
        "Secure your server host and database (no public DB, strong creds)",
        "Keep backups you actually test restoring",
      ],
      [
        "Reusing passwords means one breach compromises everything",
        "SMS 2FA is weaker than an authenticator app",
        "Untested backups often fail exactly when you need them",
      ],
      "Your accounts and server have 2FA, unique credentials, and working backups.",
      { label: "Have I Been Pwned — check exposure", url: "https://haveibeenpwned.com/" },
    ),
  },
  "Everything About Malware": {
    title: "Understand malware (protect your server & PC)",
    richText: sop(
      "Understand how malware spreads in the FiveM scene so you don't get burned by a 'free' script or leak.",
      ["Online security essentials helps"],
      [
        "Learn the common types (stealers, RATs, backdoored scripts)",
        "Spot red flags in leaked/free resources (obfuscated code, odd http calls)",
        "Scan and sandbox unknown files before running them",
        "Lock down what your server resources can reach",
        "Know the steps if you're already compromised (rotate everything)",
      ],
      [
        "Obfuscated Lua/JS in a 'free' script often hides a backdoor",
        "Running unknown executables on your main PC risks a stealer grabbing your tokens",
        "A single leaked Discord token can hand over your whole community",
      ],
      "You can evaluate an unknown resource for red flags and respond to a compromise.",
      { label: "Malware basics (CISA)", url: "https://www.cisa.gov/news-events/news/protecting-against-malicious-code" },
    ),
  },
  "Zone Management System Class": {
    title: "Zone management system",
    richText: sop(
      "Build a reusable zone system: define areas once and run logic when players enter or leave.",
      ["Lua, vectors, and events", "ox_lib recommended for its zone module"],
      [
        "Define zones (box/poly/sphere) from a config table",
        "Detect enter/leave with ox_lib zones instead of manual loops",
        "Run entry logic (show UI, enable blip, restrict actions)",
        "Run exit logic (clean up UI, disable behaviour)",
        "Make zones data-driven so new areas need no new code",
      ],
      [
        "Manual distance loops for many zones destroy performance — use the zone module",
        "Forgetting exit cleanup leaves UI/blips stuck on",
        "Hard-coding zones means every new area is a code change",
      ],
      "You can add a new zone by editing config, and enter/exit logic fires reliably.",
      { label: "ox_lib zones", url: "https://overextended.dev/ox_lib/Modules/Zones/Shared" },
    ),
  },
};

