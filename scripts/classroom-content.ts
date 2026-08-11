/**
 * Per-lesson content overlay for the classroom migration: clean title + a full
 * SOP (prerequisites, steps, pitfalls, done-when) written from each class topic.
 * Keyed by the original Discord thread title. richText is HTML.
 */

function sop(hook: string, before: string[], steps: string[], watch: string[], done: string): string {
  return [
    `<p><strong>${hook}</strong></p>`,
    `<h4>Before you start</h4><ul>${before.map((b) => `<li>${b}</li>`).join("")}</ul>`,
    `<h4>What you'll do</h4><ol>${steps.map((s) => `<li>${s}</li>`).join("")}</ol>`,
    `<h4>Watch out for</h4><ul>${watch.map((w) => `<li>${w}</li>`).join("")}</ul>`,
    `<h4>Done when</h4><p>${done}</p>`,
  ].join("\n");
}

export interface LessonContent {
  title: string;
  richText: string;
}

export const CONTENT: Record<string, LessonContent> = {
  // ── RED · Zero to Hero ──
  "Class 1/18 Zero to Hero – FiveM Development": {
    title: "1 · Getting set up + your first resource",
    richText: sop(
      "Go from nothing installed to a resource that prints to the server console.",
      ["A FiveM server you can restart (txAdmin or a local artifacts build)", "VS Code installed", "No coding experience needed — this is lesson one"],
      ["Install the FiveM server artifacts and confirm the server boots clean", "Create a <code>resources/[local]/hello</code> folder with an <code>fxmanifest.lua</code>", "Add a <code>server.lua</code> that runs <code>print('hello world')</code> on resource start", "Add <code>ensure hello</code> to your <code>server.cfg</code> and restart", "Read the console output to confirm your script ran"],
      ["<code>fxmanifest.lua</code> must declare <code>fx_version 'cerulean'</code> and a <code>game 'gta5'</code> or the resource silently fails to load", "Folder names in <code>[local]</code> are case-sensitive on Linux hosts", "Forgetting <code>ensure</code> in server.cfg = the resource never starts"],
      "Your server console prints your message every time you restart the resource.",
    ),
  },
  "CLASS 2/18 - LUA FROM ZERO TO HERO": {
    title: "2 · Lua fundamentals — variables, types, conditions",
    richText: sop(
      "Learn the Lua building blocks every FiveM script is made of.",
      ["Lesson 1 completed (a working resource)", "Your hello resource open in VS Code"],
      ["Declare variables and understand <code>nil</code>, numbers, strings and booleans", "Use <code>local</code> vs global and why <code>local</code> matters for performance", "Write <code>if / elseif / else</code> conditions", "Combine conditions with <code>and</code>, <code>or</code>, <code>not</code>", "Print values to test each concept in the console"],
      ["Undeclared variables are global and <code>nil</code> by default — a common source of silent bugs", "<code>=</code> assigns, <code>==</code> compares — mixing them breaks conditions", "Lua is 1-indexed, not 0-indexed like most languages"],
      "You can read a block of Lua and predict what it prints before running it.",
    ),
  },
  "Zero to hero by RED - Part 2 / Module 2": {
    title: "3 · Functions, loops & tables",
    richText: sop(
      "Structure real logic with functions, loops and Lua's one data structure: the table.",
      ["Lua basics from lesson 2"],
      ["Write functions with parameters and return values", "Loop with <code>for</code> (numeric + <code>ipairs</code>/<code>pairs</code>) and <code>while</code>", "Build array-style and key-value tables", "Iterate a table of items and act on each", "Refactor a repeated block into a reusable function"],
      ["<code>ipairs</code> stops at the first <code>nil</code> gap; <code>pairs</code> has no guaranteed order", "Returning nothing gives <code>nil</code> — always check what a function returns", "Tables are passed by reference — editing one edits every alias"],
      "You can loop over a table of players/items and run logic per entry.",
    ),
  },
  "Class 3.5/18 Zero to Hero - RED": {
    title: "4 · Events & client-server messaging",
    richText: sop(
      "Make the client and server talk — the heart of every multiplayer script.",
      ["Functions, loops and tables (lesson 3)"],
      ["Understand the client vs server split and why it exists", "Register a server event with <code>RegisterNetEvent</code>", "Trigger it from the client with <code>TriggerServerEvent</code>", "Send data back with <code>TriggerClientEvent</code>", "Always validate the <code>source</code> on the server side"],
      ["NEVER trust data from the client — validate everything server-side (this is how servers get exploited)", "<code>RegisterNetEvent</code> then <code>AddEventHandler</code> — forgetting the register means the handler never fires", "The <code>source</code> is only reliable inside a server event"],
      "A client action triggers a server response you can see in chat or console.",
    ),
  },
  "Zero to Hero by professor RED (2nd Module)": {
    title: "5 · Callbacks & the FiveM natives you'll actually use",
    richText: sop(
      "Get data back cleanly with callbacks, and learn to read the native reference.",
      ["Events (lesson 4)", "ox_lib installed (we use its callback helper)"],
      ["See why events alone can't return a value, and what a callback solves", "Register a server callback with <code>ox_lib</code> and await it from the client", "Look up a native on <code>cfxnatives.dev</code> and read its signature", "Use a common native (e.g. <code>GetEntityCoords</code>) in a real check", "Handle the async nature — code after an await runs later"],
      ["Callbacks are async — don't expect the value on the next line without awaiting", "Native names change between game builds; check the build column", "Overusing waits/threads tanks performance — only loop when you must"],
      "You can request a value from the server and use it on the client without race conditions.",
    ),
  },
  // ── RED · Scripts & Systems (rename: Lua Deep-Dives) ──
  "Professor RED Lua Beginner RE-CAP": {
    title: "Lua recap — lock in the fundamentals",
    richText: sop(
      "A fast consolidation of everything a beginner needs before building real scripts.",
      ["The Zero to Hero basics"],
      ["Recap variables, scope and types", "Recap functions, loops and tables with fresh examples", "Recap the event + callback flow", "Spot and fix common beginner mistakes live", "Self-test: predict the output of several snippets"],
      ["If any recap point feels shaky, replay that Zero to Hero lesson before moving on", "Global leaks and 0-index assumptions are the usual culprits"],
      "You can confidently read and write basic Lua without looking things up constantly.",
    ),
  },
  "High performance LUA code - Professor RED": {
    title: "Writing high-performance Lua",
    richText: sop(
      "Stop your scripts from eating server resmon time.",
      ["Comfortable with loops, threads and events"],
      ["Measure a resource with <code>resmon</code> and read the numbers", "Replace tight <code>while true do</code> loops with event-driven logic", "Cache expensive native calls instead of calling them every frame", "Use <code>Wait()</code> correctly to yield threads", "Re-measure and confirm the ms drop"],
      ["<code>Citizen.Wait(0)</code> in a loop still runs every frame — use the largest wait you can", "Distance-check on a timer, not every tick", "Premature micro-optimizing unreadable code — measure first"],
      "Your resource sits near 0.00ms idle in resmon.",
    ),
  },
  "Making a time reward script with professor RED! - Mastering LUA": {
    title: "Build a playtime reward script",
    richText: sop(
      "Reward players for time on the server — a complete, shippable script.",
      ["Events, callbacks and a framework (ESX or QBCore) for money/items"],
      ["Track each player's connected time server-side", "On an interval, grant a reward (money or item) via your framework", "Persist accumulated time so a reconnect doesn't reset it", "Notify the player with <code>ox_lib</code> when they're rewarded", "Add an admin command to check a player's playtime"],
      ["Store time server-side only — a client timer is trivially spoofed", "Guard the interval so disconnected players stop accruing", "Write to the DB on a sensible cadence, not every second"],
      "A player earns and receives a reward automatically the longer they play.",
    ),
  },
  // ── RED · UI/UX ──
  "Professor RED UI/UX Masterclass / Quasar University #1": {
    title: "1 · UI/UX foundations for FiveM",
    richText: sop(
      "Understand what makes a server UI feel professional instead of amateur.",
      ["No design experience needed"],
      ["Learn the core UI/UX principles that apply to NUI", "See real FiveM UIs and diagnose why they work or don't", "Understand hierarchy, contrast and spacing", "Plan a UI before writing a line of HTML", "Set up an NUI page skeleton to build on"],
      ["Copying another server's UI wholesale usually clashes with your identity", "Cluttered, everything-visible UIs read as amateur — hierarchy first", "NUI is just a browser — normal web rules apply"],
      "You can look at a UI and articulate concretely why it feels good or bad.",
    ),
  },
  "Professor RED UI/UX - Session 3: Wireframing & Information Architecture": {
    title: "2 · Wireframing & information architecture",
    richText: sop(
      "Design the structure of a UI before touching pixels.",
      ["UI/UX foundations (session 1)"],
      ["Wireframe a menu on paper/Figma before coding", "Group related actions and cut what doesn't belong", "Decide what's one click away vs buried", "Map the user's path through the interface", "Translate the wireframe into an HTML layout skeleton"],
      ["Designing in code first wastes hours — wireframe cheaply", "Too many top-level options overwhelms; group and nest", "Skipping IA gives you a pretty but confusing menu"],
      "You have a clear wireframe and structure before any styling.",
    ),
  },
  "Session 4: UI Patterns & Usability Heuristics Professor RED": {
    title: "3 · UI patterns & usability heuristics",
    richText: sop(
      "Apply the proven patterns that make interfaces obvious to use.",
      ["A wireframe from session 2"],
      ["Learn the common UI patterns (tabs, modals, lists, forms) and when to use each", "Apply usability heuristics: feedback, consistency, error prevention", "Add loading and empty states", "Make interactive elements obviously interactive", "Review your UI against a heuristics checklist"],
      ["Hover-only affordances break on controller/touch — always have a visible state", "No feedback on click makes users double-act", "Inconsistent patterns across menus increase cognitive load"],
      "Your UI follows recognizable patterns a new player understands instantly.",
    ),
  },
  "User Interface and Asynchronous Operations in Lua": {
    title: "4 · Wiring NUI to Lua (async messaging)",
    richText: sop(
      "Connect your interface to the game with clean async NUI messaging.",
      ["An HTML/CSS UI and Lua event basics"],
      ["Send data from Lua to the UI with <code>SendNUIMessage</code>", "Receive UI actions in Lua with <code>RegisterNUICallback</code>", "Toggle NUI focus correctly with <code>SetNuiFocus</code>", "Handle the async round-trip without freezing the game", "Close the UI cleanly and release focus"],
      ["Forgetting to release NUI focus traps the player's cursor", "Sending huge payloads every frame lags the UI — send on change", "Un-awaited callbacks cause the UI and game state to drift"],
      "Your UI opens, exchanges data with Lua, and closes without focus bugs.",
    ),
  },
  "RED UI UX - Patterns and usability / Quasar University": {
    title: "5 · Patterns & usability in practice",
    richText: sop(
      "Take a real menu and harden its usability end to end.",
      ["Sessions 1-4"],
      ["Audit an existing menu against the heuristics", "Fix inconsistent spacing, states and labels", "Add the missing feedback/loading/empty states", "Test the flow as a first-time player would", "Ship the polished version"],
      ["Polishing before the structure is right just moves the problems around", "Test with someone who's never seen it — you're blind to your own UI"],
      "A previously rough menu now feels finished and obvious.",
    ),
  },
  "RED - Structure Organization and Website analysis / Quasar University": {
    title: "6 · Structure, organization & real-site analysis",
    richText: sop(
      "Organize a UI codebase and learn by dissecting sites that get it right.",
      ["The UI/UX series so far"],
      ["Structure your NUI files (HTML/CSS/JS) for maintainability", "Separate concerns so styling and logic don't tangle", "Analyze professional websites and extract what makes them clear", "Apply one concrete lesson from that analysis to your UI", "Document your structure so future-you can navigate it"],
      ["One giant CSS file becomes unmaintainable fast — organize early", "Copying a site's look without its structure gives inconsistent results"],
      "Your UI project is organized well enough that adding a feature is easy.",
    ),
  },
  // ── Cruze · Scripts & Systems ──
  "Basics of Script Optimization": {
    title: "Script optimization basics",
    richText: sop(
      "Find and fix the performance killers in a typical FiveM script.",
      ["A working script and access to resmon"],
      ["Profile the script with <code>resmon</code>", "Identify the hot loop or repeated native call", "Convert polling to events where possible", "Increase waits and cache values", "Confirm the ms improvement"],
      ["Every-frame distance checks are the #1 killer", "Optimizing before measuring wastes effort"],
      "The script's resmon cost drops measurably.",
    ),
  },
  "FiveM Development Class: Interactive Lockpicking System": {
    title: "Build an interactive lockpicking system",
    richText: sop(
      "Create a reusable lockpick skill-check other scripts can call.",
      ["ox_lib installed", "Framework for items (lockpick item)"],
      ["Trigger a skill check with <code>ox_lib</code>'s skill-check UI", "Gate it behind holding a lockpick item", "Resolve success/failure server-side", "Reward or punish (open the door / break the pick)", "Expose it as an export other resources can call"],
      ["Deciding success on the client lets exploiters auto-pass — resolve on the server", "Not consuming the item on failure removes the risk/cost"],
      "Any script can call your lockpick and get a trustworthy pass/fail.",
    ),
  },
  "Small Class: Master Events & Callbacks in FiveM": {
    title: "Master events & callbacks",
    richText: sop(
      "Nail the client-server communication patterns cleanly.",
      ["Lua basics"],
      ["Compare events (fire-and-forget) vs callbacks (get a value back)", "Register and secure a net event", "Build a server callback and await it", "Pass and validate data both directions", "Refactor a messy event chain into clean callbacks"],
      ["Trusting client-sent values = the classic exploit vector", "Callback pyramids get unreadable — keep them flat"],
      "You choose the right tool (event vs callback) for each interaction.",
    ),
  },
  "Building a Blackmarket with ox_lib :shopping_cart::briefcase:": {
    title: "Build a black-market shop with ox_lib",
    richText: sop(
      "Ship a working illegal-goods shop using ox_lib menus and inventory.",
      ["ox_lib + ox_inventory", "A framework for money"],
      ["Build the shop menu with <code>ox_lib</code> context menus", "Place the vendor with a target/zone", "Validate purchases and take money server-side", "Give items via ox_inventory", "Add stock limits or a restock timer"],
      ["Confirm funds and remove money on the server, never the client", "Unlimited stock breaks the economy — add limits", "Leaking the vendor location in client code invites abuse"],
      "Players can buy from the black market and receive items, money-checked server-side.",
    ),
  },
  "Learn FiveM Drug System Development": {
    title: "Build a drug system from scratch",
    richText: sop(
      "Create a full grow → process → sell drug loop.",
      ["ox_lib, ox_inventory, a framework"],
      ["Set up planting/growth zones with timers", "Add a processing step that converts raw to sellable", "Build selling to NPCs or a black market with dynamic pricing", "Add police alerts / risk", "Persist grows so a restart doesn't wipe them"],
      ["Server-authoritative every step — money and items especially", "No risk = no gameplay; add police/loss chances", "Growth timers on the client can be skipped — keep them server-side"],
      "A player can run the full drug loop end to end and earn from it.",
    ),
  },
  // ── Cruze · Debugging ──
  "Basics on UI in FiveM": {
    title: "NUI basics for FiveM",
    richText: sop(
      "Understand how FiveM UIs actually work under the hood.",
      ["HTML/CSS familiarity helps"],
      ["Understand NUI = an embedded browser layer", "Create a basic NUI page and load it via the manifest", "Show/hide it and manage focus", "Pass a value in and read an action out", "Style it to match your server"],
      ["NUI focus not released = stuck cursor", "Relative asset paths must match the manifest <code>ui_page</code>/<code>files</code>"],
      "You can open, style and close a basic in-game UI.",
    ),
  },
  "Debugging in FiveM Lua - Real Fixes for Real Problems": {
    title: "Debug FiveM Lua — real fixes",
    richText: sop(
      "Turn cryptic errors into fast fixes with a repeatable method.",
      ["A script that's currently throwing an error"],
      ["Read a Lua stack trace and find the real line", "Use prints/<code>ox_lib</code> logging to narrow the cause", "Reproduce the bug on purpose to confirm the fix", "Fix the root cause, not the symptom", "Add a guard so it can't regress"],
      ["<code>attempt to index a nil value</code> means something you expected didn't exist — check upstream", "Fixing the symptom (wrapping in pcall) hides the real bug", "Client vs server errors show in different consoles"],
      "You can take an unknown error and reliably trace it to the line and fix it.",
    ),
  },
  // ── Cruze · Security ──
  "Apple Picking Script Tutorial - Secure Coding / Scripting": {
    title: "Secure scripting — the apple-picking example",
    richText: sop(
      "Build a simple gather script the secure way, so it can't be abused.",
      ["Events, callbacks, a framework"],
      ["Build the basic pick-an-apple interaction", "Move every reward decision to the server", "Rate-limit the action to stop spam/automation", "Validate the player is actually where they claim", "Test it, then try to exploit your own script"],
      ["Client-decided rewards = instant money exploit", "No rate limit = macro abuse", "Trusting client coordinates lets players teleport-farm"],
      "The script rewards legitimately and resists the obvious exploits.",
    ),
  },
  "Secure Coding - LUA FiveM": {
    title: "Secure coding principles for FiveM",
    richText: sop(
      "The rules that keep your scripts from becoming an exploit surface.",
      ["Understanding of events and callbacks"],
      ["Adopt the golden rule: never trust the client", "Validate every net event's source and inputs", "Keep authority (money, items, state) server-side", "Rate-limit and sanity-check actions", "Audit an existing script for these holes"],
      ["A single unvalidated event can drain your economy", "Hidden client values are still visible to attackers", "Copy-pasted scripts often carry known exploits — audit before using"],
      "You can spot the common security holes in a script on sight.",
    ),
  },
  "Stop Cheaters Launching Cars With This Script": {
    title: "Anti-cheat — stop vehicle-launch exploits",
    richText: sop(
      "Detect and block a specific common cheat: launching vehicles.",
      ["Server event basics"],
      ["Understand how the launch exploit works", "Monitor vehicle velocity/position server-side", "Flag impossible movement deltas", "Take action (freeze, kick, log) on detection", "Tune thresholds to avoid false positives on legit lag"],
      ["Too-tight thresholds punish laggy but legit players", "Client-side detection is trivially bypassed — check server-side", "Always log before you auto-kick so you can audit"],
      "The known vehicle-launch cheat is detected and stopped server-side.",
    ),
  },
  // ── Cruze · Job Center ──
  "Making a FiveM Job Center Script from 0 - Cruze": {
    title: "1 · Job center from scratch",
    richText: sop(
      "Build a central place for players to pick up and change jobs.",
      ["ox_lib, a framework (ESX/QBCore)"],
      ["Create the job-center location with a target/marker", "Build the job list menu with ox_lib", "Set the player's job via the framework server-side", "Restrict certain jobs (whitelist) if needed", "Notify the player of their new job"],
      ["Set jobs server-side — a client-set job is a free promotion exploit", "Whitelisted jobs must check permission on the server"],
      "A player can walk to the job center and switch jobs reliably.",
    ),
  },
  "FiveM Job Center Scripting / PART 2": {
    title: "2 · Job center — polish & extras",
    richText: sop(
      "Extend the job center with the details that make it feel complete.",
      ["Part 1 job center working"],
      ["Add job details (salary, description) to the menu", "Handle leaving/returning to a job", "Add a UI polish pass", "Guard edge cases (already on the job, restricted)", "Test the full flow"],
      ["Re-assigning the same job should be a no-op, not an error", "Keep the whitelist checks from part 1 intact"],
      "The job center is feature-complete and handles the edge cases.",
    ),
  },
  // ── Kishi · Business ──
  "Business & Marketing Class - Monetize your passion (Tebex/Business)": {
    title: "Monetize your passion — the business of FiveM",
    richText: sop(
      "Turn your FiveM skills into real, repeatable income.",
      ["You make scripts, servers or content worth paying for"],
      ["Pick what you sell (scripts, servers, services) and who buys it", "Set up Tebex to take payments", "Price for value, not hours", "Build a simple funnel: attention → offer → sale", "Deliver and get the review that drives the next sale"],
      ["Underpricing signals low quality and starves you", "No follow-up/review loop leaves money on the table", "Selling to everyone sells to no one — pick a buyer"],
      "You have a concrete plan to make your first (or next) sale.",
    ),
  },
  "Mastering Tebex - Monetization Strategies & Best Practices for Server Owners": {
    title: "Mastering Tebex — monetization done right",
    richText: sop(
      "Set up and optimize Tebex the way profitable servers do.",
      ["A server with players (or about to launch)"],
      ["Set up your Tebex store and connect it to the server", "Structure packages players actually want (perks, not pay-to-win)", "Price tiers using anchoring and a clear best-value option", "Stay within FiveM's monetization rules", "Track what sells and double down"],
      ["Pay-to-win packages violate Cfx rules and burn trust — sell convenience/cosmetics", "One flat package leaves money on the table — tier it", "Ignoring the data means guessing at what sells"],
      "Your Tebex store is live, compliant, and structured to convert.",
    ),
  },
};

