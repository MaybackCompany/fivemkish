/**
 * Compatibility content registry.
 *
 * Single source of truth for the /compatibility hub-and-spoke programmatic
 * SEO architecture: 1 hub + 4 framework spokes + 6 head-to-head pair pages
 * = 11 pages total, all derived from this file.
 *
 * Content discipline (per the seo-programmatic guardrails):
 * - Each page must clear the standalone-value test: would a developer find
 *   value here even if no sibling pages existed?
 * - >40% of body content per page is unique vs every other page in the set
 * - Public, verifiable FiveM ecosystem facts only (no invented Quasar-Store
 *   product data, that belongs in a separate registry the user owns)
 *
 * To extend: append to FRAMEWORKS or override PAIR_OVERRIDES. The hub page,
 * spoke pages, pair pages, and sitemap all pick up new entries automatically.
 */

export type FrameworkSlug = "esx" | "qbcore" | "qbox" | "standalone";

export interface CodeExample {
  title: string;
  /** Multi-line code, no leading/trailing newlines. */
  code: string;
  language?: "lua" | "json" | "sql";
}

export interface VersionMilestone {
  label: string;
  year: number;
  notes: string;
}

export interface Pitfall {
  title: string;
  body: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface Framework {
  slug: FrameworkSlug;
  /** Display name with parenthetical version qualifier where useful. */
  name: string;
  /** Short label used in tables, breadcrumbs, comparison cells. */
  shortName: string;
  /** One-line elevator pitch, used on cards and the hub matrix. */
  tagline: string;
  /** Used as <meta description> on the framework spoke page. ~150 chars. */
  metaDescription: string;
  /** Friendly publication-style year and maintainer for trust signals. */
  releasedYear: number;
  maintainer: string;
  /** Short positioning tag shown in comparison tables. */
  popularityLabel: string;

  /** Quick-reference fields used in the hub matrix table. */
  coreObjectAccess: string;
  inventoryDefault: string;
  databaseLayer: string;
  uiSystem: string;

  /** Long-form content used by the framework spoke page. */
  whatItIs: string[];
  whenToChoose: string[];
  versionTimeline: VersionMilestone[];
  commonPitfalls: Pitfall[];
  signatureExamples: CodeExample[];

  /** Member-only value-add (the conversion hook). */
  academyCoverage: "full" | "partial";
  academyNote: string;
  recommendedPath: "developer" | "server_owner";
  /** Slugs of blog posts at /blog/<slug> that are most relevant. */
  relatedBlogSlugs: readonly string[];

  faq: readonly FaqItem[];
}

export interface PairContent {
  /** When picking between these, what to ask yourself first. */
  decisionTree: { question: string; choose: string }[];
  /** What's genuinely different that the comparison-table can't capture. */
  keyDifferences: { aspect: string; a: string; b: string }[];
  /** Migration cost from A → B (or "n/a" if not a typical migration). */
  migrationDirection: { from: FrameworkSlug; to: FrameworkSlug; cost: "low" | "moderate" | "high"; notes: string }[];
  faq: readonly FaqItem[];
  /** Verdict copy: "Choose A if…", "Choose B if…", "Either works if…" */
  verdict: { chooseA: string; chooseB: string; either: string };
}

export interface Pair {
  /** Alphabetical slug, e.g. "esx-vs-qbcore". Canonical URL. */
  slug: string;
  a: FrameworkSlug;
  b: FrameworkSlug;
  content: PairContent;
}

/* ─────────────────────────── Framework data ─────────────────────────── */

export const FRAMEWORKS: readonly Framework[] = [
  {
    slug: "esx",
    name: "ESX (Legacy + Modern)",
    shortName: "ESX",
    tagline: "One of the largest FiveM ecosystems and script catalogs, classic xPlayer pattern.",
    metaDescription:
      "ESX framework compatibility on FiveM: xPlayer object, ox_inventory or esx_inventoryhud, mysql-async vs oxmysql, Legacy vs Modern, and where FiveM Coach by Quasar fits in.",
    releasedYear: 2017,
    maintainer: "esx-framework org (GitHub: esx-framework)",
    popularityLabel: "Largest catalog",
    coreObjectAccess: "ESX.GetPlayerFromId(source) → xPlayer",
    inventoryDefault: "esx_inventoryhud or ox_inventory",
    databaseLayer: "mysql-async (legacy) → oxmysql (modern)",
    uiSystem: "NUI with HTML/CSS/JS, many community templates",
    whatItIs: [
      "ESX is the oldest still-maintained FiveM roleplay framework. It originated in 2017 as EssentialMode Extended (es_extended), and over the next several years it became the default substrate for a vast number of public FiveM scripts on Tebex, Cfx forums, and GitHub. The phrase \"compatible with ESX\" on a script's product page typically means: it expects an ESX environment to provide a player object, an inventory, a money system, and identity utilities.",
      "Internally, ESX exposes a server-side ESX object and a client-side ESX object. On the server you call ESX.GetPlayerFromId(source) to get an xPlayer table, then call methods like xPlayer.addMoney, xPlayer.getInventoryItem, xPlayer.triggerEvent. On the client, ESX.PlayerData reflects the cached state. This pattern is verbose but extremely well-documented across thousands of community resources.",
      "ESX Legacy (the esx_core repo, maintained by the esx-framework org) is the single actively maintained line today, currently at 1.13.x (1.13.5 was released May 2026). Older 1.1/1.2-era servers still exist in the wild and most legacy scripts target that API, but new builds should use current esx_core. The versions are largely API-compatible at the xPlayer level but older releases diverge in shared exports, callback handling, and database adapter expectations.",
    ],
    whenToChoose: [
      "You are buying or porting Tebex scripts where the largest catalog of compatible work exists.",
      "Your team has prior ESX experience and the cost of retraining outweighs the benefits of a newer framework.",
      "Your server inherited an ESX codebase and a full migration would block other roadmap work.",
      "You want the broadest possible pool of community tutorials, YouTube content, and forum answers when something breaks at 2 AM.",
    ],
    versionTimeline: [
      { label: "ESX 1.1 / 1.2", year: 2019, notes: "Early stable line, mysql-async, esx_menu_default UIs." },
      { label: "ESX Legacy (1.7-1.10)", year: 2021, notes: "Stabilization phase, oxmysql adoption growing, shared exports refined." },
      { label: "esx_core 1.13.x", year: 2026, notes: "Current maintained line (1.13.5, May 2026), oxmysql, ox_inventory recommended, Lua 5.4." },
    ],
    commonPitfalls: [
      {
        title: "Shared exports timing",
        body: "Calling exports['es_extended']:getSharedObject() before the framework finishes loading returns nil and silently breaks downstream code. Wrap in a wait loop or use the AddEventHandler('esx:getSharedObject') pattern your specific ESX line ships with.",
      },
      {
        title: "Identifier vs source confusion",
        body: "source is the player's runtime network ID; identifier (license:..., steam:..., discord:...) is the persistent key. Database tables key on identifier, runtime events use source. Mixing them is the single most common bug in junior ESX code.",
      },
      {
        title: "mysql-async vs oxmysql",
        body: "Older scripts ship with mysql-async syntax (MySQL.Async.execute). Newer scripts assume oxmysql (MySQL.execute or exports.oxmysql:execute). Running both in the same server works but doubles your DB pool and complicates connection limits.",
      },
    ],
    signatureExamples: [
      {
        title: "Get a player and add money",
        language: "lua",
        code: `local xPlayer = ESX.GetPlayerFromId(source)
if xPlayer then
  xPlayer.addMoney(500)
  xPlayer.showNotification("You received $500")
end`,
      },
      {
        title: "Server callback (legacy)",
        language: "lua",
        code: `ESX.RegisterServerCallback('myresource:hasItem', function(source, cb, itemName)
  local xPlayer = ESX.GetPlayerFromId(source)
  local item = xPlayer.getInventoryItem(itemName)
  cb(item and item.count > 0)
end)`,
      },
    ],
    academyCoverage: "full",
    academyNote:
      "FiveM Coach by Quasar supports ESX end-to-end: weekly code review on Elite covers ESX-specific patterns, the Developer path includes ESX-targeted milestones, and our Store team builds against ESX as a first-class target.",
    recommendedPath: "developer",
    relatedBlogSlugs: ["qbcore-vs-qbox-vs-esx-framework-fit", "ox-lib-explained-fivem"],
    faq: [
      {
        q: "Is ESX Legacy still maintained?",
        a: "Yes. The esx-framework org actively maintains esx_core, with a steady release cadence (1.13.5 shipped May 2026). \"Dead\" framings circulating in 2022-2023 are out of date as of 2025-2026.",
      },
      {
        q: "Should I migrate from ESX to QBCore or QBox?",
        a: "Only if a concrete pain point demands it (specific script ecosystem, team preference, performance ceiling). The migration cost is non-trivial, see our /compatibility/esx-vs-qbcore and /compatibility/esx-vs-qbox decision pages for the trade-off math.",
      },
      {
        q: "Does FiveM Coach by Quasar support ESX 1.10 / 1.5 / Modern?",
        a: "Yes for all three. Code review and milestone work targets whichever ESX line your server actually runs. Tell us in onboarding which version you're on and we route you to the right examples.",
      },
      {
        q: "Can I run ESX scripts and QBCore scripts side by side?",
        a: "Technically yes, by running both frameworks and routing per-resource. Practically no, you double your shared object surface area, double your DB load, and create two competing player object lifecycles. Pick one.",
      },
      {
        q: "Should new servers in 2026 still pick ESX?",
        a: "If the ecosystem of compatible scripts you want to run is biggest on ESX, yes. If you're starting clean and want a more opinionated, performance-tuned base, QBox is worth a serious look. See /compatibility/esx-vs-qbox.",
      },
    ],
  },
  {
    slug: "qbcore",
    name: "QBCore Framework",
    shortName: "QBCore",
    tagline: "Modern, opinionated successor to ESX, strong community, large script catalog.",
    metaDescription:
      "QBCore framework compatibility on FiveM: QBCore.Functions player API, qb-inventory or ox_inventory, oxmysql, version differences, and FiveM Coach by Quasar support depth.",
    releasedYear: 2021,
    maintainer: "QBCore Framework organization",
    popularityLabel: "Modern standard",
    coreObjectAccess: "QBCore.Functions.GetPlayer(source) → Player",
    inventoryDefault: "qb-inventory or ox_inventory",
    databaseLayer: "oxmysql (canonical)",
    uiSystem: "qb-menu, qb-input, plus NUI templates community-shared",
    whatItIs: [
      "QBCore was built around 2021 as a more opinionated, more modern alternative to ESX. It standardized around oxmysql for database access (rather than the older mysql-async), introduced a cleaner Player object pattern via QBCore.Functions, and shipped a coherent set of qb-* resources (qb-inventory, qb-menu, qb-target, qb-policejob, qb-banking) so a new server could be operational with minimal external dependencies.",
      "Server-side, you typically grab the framework with QBCore = exports['qb-core']:GetCoreObject(), then access players with QBCore.Functions.GetPlayer(source). Player methods follow a verb-driven API (Functions.AddMoney, Functions.AddItem, Functions.SetMetaData) and metadata is a first-class concept rather than the bolted-on pattern it became in ESX.",
      "QBCore's growth from 2022 onward made it the default target for a large generation of scripts, anything labeled \"qb-\" or \"qb compatible\" assumes the QBCore environment. A meaningful subset of new servers from 2023 onward pick QBCore over ESX as their starting point.",
    ],
    whenToChoose: [
      "You want a more opinionated, more cohesive default resource set than ESX provides out of the box.",
      "Your team prefers verb-driven, namespaced APIs (Functions.AddMoney) over ESX's xPlayer.addMoney style.",
      "You're starting a new server in 2025-2026 and want a modern, well-maintained baseline without the QBox migration learning curve.",
      "You want metadata-driven design (player metadata, item metadata) as a first-class concept rather than a community pattern bolted on top.",
    ],
    versionTimeline: [
      { label: "QBCore 1.0", year: 2021, notes: "Initial public release, qb-* family established." },
      { label: "QBCore Modernization (2022-2023)", year: 2023, notes: "ox_inventory adoption surge, oxmysql canonicalized, performance tuning." },
      { label: "QBCore today", year: 2026, notes: "Stable, large script ecosystem, parallel community drift toward QBox for greenfield work." },
    ],
    commonPitfalls: [
      {
        title: "Player object null on join",
        body: "QBCore.Functions.GetPlayer(source) returns nil for the brief window between connection and full player load. Always nil-check before using methods, or hook the QBCore:Server:PlayerLoaded event to know it's safe.",
      },
      {
        title: "Metadata vs PlayerData",
        body: "Player.PlayerData.metadata is a free-form table you can extend, but writes to it must go through Player.Functions.SetMetaData('key', value) to fire the proper sync event, direct assignment leaves clients out of sync.",
      },
      {
        title: "qb-target vs ox_target",
        body: "Many qb-* scripts ship with qb-target as the assumed target system, but ox_target is a drop-in superior performer. If you swap, audit every exports['qb-target'] call site, the export shapes differ in subtle ways.",
      },
    ],
    signatureExamples: [
      {
        title: "Get a player and add money",
        language: "lua",
        code: `local Player = QBCore.Functions.GetPlayer(source)
if Player then
  Player.Functions.AddMoney('cash', 500, 'gift-from-admin')
  TriggerClientEvent('QBCore:Notify', source, 'You received $500', 'success')
end`,
      },
      {
        title: "Server callback (modern)",
        language: "lua",
        code: `QBCore.Functions.CreateCallback('myresource:hasItem', function(source, cb, itemName)
  local Player = QBCore.Functions.GetPlayer(source)
  local item = Player.Functions.GetItemByName(itemName)
  cb(item ~= nil and item.amount > 0)
end)`,
      },
    ],
    academyCoverage: "full",
    academyNote:
      "FiveM Coach by Quasar treats QBCore as a first-class target. Code review on Elite covers QBCore-specific architecture (Player.Functions, metadata, qb-target ecosystem) and the Developer path's milestone projects can target QBCore if you ask in onboarding.",
    recommendedPath: "developer",
    relatedBlogSlugs: ["qbcore-vs-qbox-vs-esx-framework-fit", "ox-lib-explained-fivem"],
    faq: [
      {
        q: "Is QBCore better than ESX?",
        a: "Better is the wrong frame. QBCore is more opinionated and more cohesive out of the box; ESX has the larger ecosystem of compatible scripts. Pick by ecosystem fit and team familiarity, not by which is \"newer.\"",
      },
      {
        q: "Should I migrate from QBCore to QBox?",
        a: "Qbox is the actively developed QBCore successor, built on the ox stack (ox_lib and oxmysql are hard dependencies; ox_inventory is the default, officially supported inventory). Its built-in qb-core bridge runs most QBCore scripts unmodified, so migration is usually low-effort. Move if you want active development and the ox ecosystem; stay on QBCore if its larger ready-made catalog matters more. See /compatibility/qbcore-vs-qbox.",
      },
      {
        q: "Does FiveM Coach by Quasar ship QBCore-specific milestones?",
        a: "Yes. Developer-path students can pick QBCore as their primary framework during onboarding, and milestone projects are scoped to the QBCore Player object and qb-* resource patterns.",
      },
      {
        q: "Can I run qb-* scripts under ESX?",
        a: "Not directly — running a qb-* script under ESX means rewriting it against the ESX API. There is no drop-in layer that runs unmodified qb scripts on ESX. (Multi-framework bridge libraries like community_bridge, bl_bridge, or jim_bridge exist, but those are abstraction APIs you write a new script against, not a compatibility shim for existing qb scripts.) Note this is the opposite of Qbox, which ships a built-in qb-core bridge so most QBCore scripts run on Qbox unmodified.",
      },
      {
        q: "Is QBCore still being updated in 2026?",
        a: "Yes, QBCore still receives ongoing maintenance (commits through mid-2026), but its development pace has slowed and most new-feature momentum has moved to Qbox, the actively developed QBCore-compatible successor. QBCore remains a viable production choice with a large ecosystem; Qbox is the common recommendation for new 2026 builds.",
      },
    ],
  },
  {
    slug: "qbox",
    name: "QBox (qbx_core)",
    shortName: "QBox",
    tagline: "Performance-first QBCore fork, ox_lib + ox_inventory required, leaner core.",
    metaDescription:
      "QBox framework compatibility on FiveM: qbx_core, ox_lib + ox_inventory required, exports.qbx_core:GetPlayer pattern, migration from QBCore, and FiveM Coach by Quasar support.",
    releasedYear: 2023,
    maintainer: "Qbox Project",
    popularityLabel: "Fast-growing",
    coreObjectAccess: "exports.qbx_core:GetPlayer(source) → Player",
    inventoryDefault: "ox_inventory (required)",
    databaseLayer: "oxmysql (required)",
    uiSystem: "ox_lib (required), context menus, inputs, notifications",
    whatItIs: [
      "QBox (technically qbx_core) is a 2023-era fork of QBCore that made breaking changes its core team considered overdue: ox_lib and ox_inventory became required dependencies rather than optional, the Player object API was tightened, and a number of legacy patterns were dropped to reduce surface area. The result is a leaner, more opinionated core at the cost of dropping compatibility with QBCore-only resources that haven't been ported.",
      "The QBox stance is essentially: \"the ecosystem already standardized on Overextended's libraries (ox_lib, ox_inventory, oxmysql, ox_target). Stop pretending those are optional. Build the core around them.\" That decision makes QBox feel cleaner to write against, but means a QBox server is best built with QBox-native or actively-ported scripts rather than vanilla QBCore stock.",
      "For greenfield 2025-2026 servers with no legacy script catalog to drag along, QBox is a serious starting point. For servers with a substantial QBCore script library that hasn't been ported, the migration cost is real, see /compatibility/qbcore-vs-qbox.",
    ],
    whenToChoose: [
      "You're building a new server in 2025-2026 and want the most modern, opinionated base.",
      "You're already committed to ox_lib + ox_inventory + ox_target as your library stack and don't want a core that pretends otherwise.",
      "You value framework leanness over framework feature breadth (smaller surface = fewer footguns).",
      "Your script-buying decisions can be filtered to QBox-compatible or actively-ported titles only.",
    ],
    versionTimeline: [
      { label: "qbx_core initial release", year: 2023, notes: "Fork from QBCore with ox_lib + ox_inventory required." },
      { label: "Stabilization (2024)", year: 2024, notes: "Resource ecosystem grew, qbx_* parallel resources matured." },
      { label: "QBox today", year: 2026, notes: "Production-ready for greenfield, ongoing port work for popular QBCore resources." },
    ],
    commonPitfalls: [
      {
        title: "Know what the qb-core bridge does and doesn't cover",
        body: "Qbox ships a built-in qb-core compatibility bridge (enabled by default via the qbx:enablebridge convar), so most QBCore scripts run on Qbox with zero changes — exports['qb-core']:GetCoreObject() returns a QBCore-compatible object. The exceptions are scripts that bypass the documented qb-core API: those that read/write the database tables directly or reach into qb-core internal files. For those, plan a port pass. Natively, Qbox uses exports.qbx_core:GetPlayer.",
      },
      {
        title: "ox_inventory metadata enforcement",
        body: "ox_inventory enforces a stricter metadata schema than qb-inventory. Items that worked under qb-inventory with loose metadata (random keys, mixed types) will fail validation. Audit your item definitions before launch.",
      },
      {
        title: "ox_lib version drift",
        body: "QBox, ox_inventory, ox_target, and your scripts may pin different ox_lib minimums. Always run the highest required ox_lib version across the server; downgrading to satisfy an older script silently breaks newer ones.",
      },
    ],
    signatureExamples: [
      {
        title: "Get a player and add money",
        language: "lua",
        code: `local Player = exports.qbx_core:GetPlayer(source)
if Player then
  Player.Functions.AddMoney('cash', 500, 'gift-from-admin')
  exports.qbx_core:Notify(source, 'You received $500', 'success')
end`,
      },
      {
        title: "ox_lib context menu (idiomatic QBox UI)",
        language: "lua",
        code: `lib.registerContext({
  id = 'shop_menu',
  title = 'Buy something',
  options = {
    { title = 'Bread', description = '$5', onSelect = function() buy('bread', 5) end },
    { title = 'Water', description = '$3', onSelect = function() buy('water', 3) end },
  },
})
lib.showContext('shop_menu')`,
      },
    ],
    academyCoverage: "full",
    academyNote:
      "FiveM Coach by Quasar supports QBox as a primary framework target. Elite code review covers qbx_core patterns and ox_lib idioms; the Developer path's milestone work can target QBox specifically.",
    recommendedPath: "developer",
    relatedBlogSlugs: ["qbcore-vs-qbox-vs-esx-framework-fit", "ox-lib-explained-fivem"],
    faq: [
      {
        q: "Is QBox just QBCore with breaking changes?",
        a: "Roughly, yes, that's the honest framing. QBox forked QBCore to enforce ox_lib + ox_inventory and drop a set of legacy patterns its maintainers considered debt. Whether the breakage is worth the leanness is the choice you're making.",
      },
      {
        q: "Will my QBCore scripts run on QBox?",
        a: "Most will, unmodified, thanks to Qbox's default-on qb-core bridge. The ones that need a port are scripts that touch the database directly or reach into qb-core internals instead of using the documented API. Budget port time for those specific scripts, not for the whole catalog.",
      },
      {
        q: "Should new servers pick QBox over QBCore in 2026?",
        a: "If you have no legacy script catalog and want the most modern base, yes. If you have a working QBCore catalog that meets your needs, the migration cost will outweigh the technical gains. See /compatibility/qbcore-vs-qbox.",
      },
      {
        q: "Does FiveM Coach by Quasar ship QBox-specific code review?",
        a: "Yes. Elite weekly review covers QBox idioms (qbx_core entry points, ox_lib UI patterns, ox_inventory metadata schema). Tell us in onboarding that QBox is your target.",
      },
      {
        q: "Can QBox and QBCore run on the same server?",
        a: "No, both register a 'core' role. Pick one core. You can mix per-script library usage (a script can use ox_lib and qb-target side by side) but not two parallel cores.",
      },
    ],
  },
  {
    slug: "standalone",
    name: "Standalone (no framework)",
    shortName: "Standalone",
    tagline: "Direct CFX natives + chosen libraries, maximum control, maximum responsibility.",
    metaDescription:
      "Standalone FiveM development without ESX, QBCore, or QBox: native CFX patterns, optional ox_lib, when to skip a framework, and FiveM Coach by Quasar's coverage of standalone Lua.",
    releasedYear: 2014,
    maintainer: "n/a (CFX natives only)",
    popularityLabel: "Specialized",
    coreObjectAccess: "GetPlayerName(source), custom registry as needed",
    inventoryDefault: "build your own or pull in ox_inventory standalone mode",
    databaseLayer: "oxmysql or raw MySQL driver, your choice",
    uiSystem: "raw NUI or ox_lib, fully your call",
    whatItIs: [
      "\"Standalone\" in FiveM means you've decided not to depend on ESX, QBCore, or QBox as your player and economy substrate. You're building directly on CFX server-side natives (GetPlayerName, GetPlayerIdentifiers, RegisterNetEvent, TriggerClientEvent) and assembling whatever supporting layer you need yourself.",
      "Standalone is correct when you have a tightly scoped server (drift server, race-only, RP-light) where the surface area of a full framework is overkill and the maintenance burden of one is real. It's also the right answer for one-off utility scripts that should run anywhere, a standalone admin tool, a custom logging resource, a Discord bot bridge, where forcing a framework dependency narrows your audience for no benefit.",
      "Standalone is wrong when you actually need a player-economy-inventory substrate and you're rebuilding ESX from scratch under another name. If you find yourself writing your fifth helper to track money per player, you've discovered why frameworks exist.",
    ],
    whenToChoose: [
      "Your server is single-purpose (racing, drifting, deathmatch) and doesn't need a roleplay economy.",
      "You're shipping a utility resource (admin tool, logging, monitoring) that should run on any server regardless of framework.",
      "You need maximum performance and the framework overhead is a measurable bottleneck.",
      "You're educating yourself on FiveM internals and want to feel the bare CFX surface before adopting an abstraction.",
    ],
    versionTimeline: [
      { label: "Pre-framework era", year: 2017, notes: "All FiveM resources were standalone or used essential mode." },
      { label: "Framework dominance", year: 2020, notes: "ESX and later QBCore became the assumed substrate; standalone became a choice rather than a default." },
      { label: "Standalone resurgence (2024-2026)", year: 2026, notes: "ox_lib's quality and modular scope made framework-free, library-light architectures viable again for many use cases." },
    ],
    commonPitfalls: [
      {
        title: "Building \"a small framework\" by accident",
        body: "Standalone projects routinely grow a money table, an inventory table, a job table, and a UI menu helper, at which point they have rebuilt ESX badly. If you're tracking three or more of those concepts, adopt a real framework.",
      },
      {
        title: "Source vs identifier (still)",
        body: "Standalone code without ESX/QBCore conveniences makes the source-vs-identifier mistake more visible, not less. source dies on disconnect; identifier persists. Always persist by identifier.",
      },
      {
        title: "Reinventing event security",
        body: "ESX/QBCore harden some event boundaries by convention. Standalone code must do this work explicitly: validate every TriggerServerEvent payload server-side, never trust client-claimed identity, never rely on client-claimed item counts.",
      },
    ],
    signatureExamples: [
      {
        title: "Track player connect/disconnect (standalone)",
        language: "lua",
        code: `local players = {}

AddEventHandler('playerJoining', function()
  local src = source
  local id = GetPlayerIdentifierByType(src, 'license')
  players[id] = { source = src, name = GetPlayerName(src), joinedAt = os.time() }
end)

AddEventHandler('playerDropped', function()
  local id = GetPlayerIdentifierByType(source, 'license')
  if players[id] then players[id].source = nil end
end)`,
      },
      {
        title: "Server-validate a client request (no framework)",
        language: "lua",
        code: `RegisterNetEvent('myresource:requestReward', function(claimedAmount)
  local src = source
  if type(claimedAmount) ~= 'number' or claimedAmount < 0 or claimedAmount > 1000 then
    return -- never trust the client
  end
  -- proceed with server-authoritative logic
end)`,
      },
    ],
    academyCoverage: "partial",
    academyNote:
      "Standalone Lua and FiveM natives are first-class on FiveM Coach by Quasar's Developer path: NUI fundamentals, server-authoritative event design, and ox_lib patterns apply regardless of framework. Code review on Elite covers standalone projects too.",
    recommendedPath: "developer",
    relatedBlogSlugs: ["ox-lib-explained-fivem", "fivem-server-tps-explained"],
    faq: [
      {
        q: "Is standalone development viable in 2026?",
        a: "Yes, especially for single-purpose servers (racing, drift, deathmatch) and for utility resources that need to run on any framework. ox_lib's quality made framework-free architectures meaningfully more practical than they were in 2020-2022.",
      },
      {
        q: "Can I add a framework later if I start standalone?",
        a: "Technically yes, practically painful. Adding ESX/QBCore/QBox to a server with significant standalone state requires migrating that state into the framework's player object and resource lifecycle. Plan this in advance or expect a substantial refactor.",
      },
      {
        q: "Does FiveM Coach by Quasar support standalone projects?",
        a: "Yes. Code review on Elite covers standalone Lua, NUI development, and CFX-native patterns. The Developer path's curriculum includes framework-agnostic foundations before specializing.",
      },
      {
        q: "When is standalone the wrong choice?",
        a: "When you've built three or more of: a money system, an inventory, a job system, a metadata system, a phone, a banking layer. At that point you've rebuilt a framework, badly. Adopt ESX, QBCore, or QBox.",
      },
      {
        q: "Can standalone scripts run on an ESX/QBCore/QBox server?",
        a: "Yes, that's a strength of standalone resources. A well-written standalone admin tool runs unmodified on any framework. Avoid coupling to a framework's exports if you want to preserve that portability.",
      },
    ],
  },
];

/* ─────────────────────────── Pair data ─────────────────────────── */

const PAIR_CONTENT: Record<string, PairContent> = {
  "esx-vs-qbcore": {
    decisionTree: [
      { question: "Are you porting/inheriting an existing FiveM script catalog?", choose: "ESX if catalog is ESX-heavy; QBCore if catalog is QB-heavy. Don't port the catalog to fit the framework, fit the framework to the catalog." },
      { question: "Does your team have prior framework experience?", choose: "Match the framework to existing knowledge; the cognitive switching cost is the dominant variable, not technical merit." },
      { question: "Do you want a more opinionated, cohesive default resource set?", choose: "QBCore. ESX leaves more architectural choices to you." },
      { question: "Do you need the largest possible community-tutorial / forum-answer pool?", choose: "ESX. The catalog of 5+ year old answers is meaningfully larger." },
    ],
    keyDifferences: [
      { aspect: "Player API style", a: "xPlayer.addMoney(500), verb on object", b: "Player.Functions.AddMoney('cash', 500, 'reason'), namespaced + reason argument" },
      { aspect: "Default inventory", a: "esx_inventoryhud or ox_inventory", b: "qb-inventory or ox_inventory" },
      { aspect: "Database adapter", a: "Mixed: mysql-async on legacy, oxmysql on modern", b: "Canonically oxmysql" },
      { aspect: "Metadata pattern", a: "Bolted-on community pattern", b: "First-class via Functions.SetMetaData" },
      { aspect: "Maturity / age", a: "~8 years (since ~2018)", b: "~5 years (since ~2021)" },
      { aspect: "Default UI helpers", a: "Community NUI templates, varies", b: "qb-menu / qb-input ship with the core" },
    ],
    migrationDirection: [
      { from: "esx", to: "qbcore", cost: "high", notes: "Player object reshape, event renames, inventory schema changes, metadata migration. Plan multi-week effort for a working server." },
      { from: "qbcore", to: "esx", cost: "high", notes: "Same magnitude in reverse, with the added pain of moving from a more cohesive default set to one that requires more glue." },
    ],
    faq: [
      { q: "Is QBCore a fork of ESX?", a: "Conceptually inspired by ESX but not a literal fork. QBCore reimplemented the player-economy-inventory pattern with its own API surface and resource family." },
      { q: "Which has more compatible scripts on Tebex?", a: "ESX still has the larger total catalog by virtue of age, though QBCore's catalog has grown faster since 2022. For any specific script category, check both before choosing." },
      { q: "Can a developer skilled in one pick up the other quickly?", a: "Yes. The mental model transfers within a week of focused work. The friction is in idioms (xPlayer.addMoney vs Player.Functions.AddMoney) more than in concepts." },
    ],
    verdict: {
      chooseA: "Choose ESX if your script ecosystem is ESX-heavy, your team has ESX experience, or you value the largest community knowledge base.",
      chooseB: "Choose QBCore if you're starting fresh in 2025-2026 with no legacy catalog, want a more opinionated default resource set, or prefer namespaced APIs.",
      either: "Either works for the same kind of server. Frame the choice by ecosystem and team familiarity, not by which is \"better.\"",
    },
  },

  "esx-vs-qbox": {
    decisionTree: [
      { question: "Do you have existing ESX scripts you can't or won't replace?", choose: "ESX. The QBox port effort isn't worth it for a working catalog." },
      { question: "Are you greenfield with no legacy?", choose: "QBox. Modern, opinionated, less framework debt." },
      { question: "Do you want ox_lib + ox_inventory + ox_target as a non-negotiable base?", choose: "QBox enforces it. ESX doesn't." },
      { question: "Do you need broad community-tutorial coverage when you're stuck at 2 AM?", choose: "ESX. QBox's tutorial corpus is smaller (younger framework, narrower audience)." },
    ],
    keyDifferences: [
      { aspect: "Library philosophy", a: "ox libraries are optional", b: "ox_lib + ox_inventory required" },
      { aspect: "Maturity", a: "~8 years", b: "~3 years" },
      { aspect: "Player entry point", a: "ESX.GetPlayerFromId(source)", b: "exports.qbx_core:GetPlayer(source)" },
      { aspect: "Ecosystem size", a: "Largest of any FiveM framework", b: "Growing, smaller than ESX or QBCore" },
      { aspect: "Default opinionation", a: "Loose, many architectural choices left to you", b: "Tight, opinionated stack baked in" },
    ],
    migrationDirection: [
      { from: "esx", to: "qbox", cost: "high", notes: "Cross-family migration: player API reshape + library adoption + per-script port. Multi-week minimum." },
      { from: "qbox", to: "esx", cost: "high", notes: "Loosening opinionation while keeping a working server is rarely worth doing, usually a sign you should have started ESX." },
    ],
    faq: [
      { q: "Is QBox compatible with ESX scripts?", a: "No. They're different framework families. A bridge layer exists in concept but no production-grade ESX-on-QBox bridge has emerged." },
      { q: "Should I switch from ESX to QBox?", a: "Only if a concrete pain point demands it (perf ceiling, library debt, team preference for opinionated stacks). The migration cost is real." },
      { q: "Which has the larger script catalog right now?", a: "ESX, by a meaningful margin. QBox's catalog is growing but starts from a much smaller base." },
    ],
    verdict: {
      chooseA: "Choose ESX if you have a meaningful ESX script catalog, a team with ESX experience, or value the largest possible community resource pool.",
      chooseB: "Choose QBox if you're greenfield and want the most modern, opinionated stack with ox_lib + ox_inventory enforced from day one.",
      either: "These rarely compete head-to-head, they appeal to different team postures (ecosystem-loyal vs opinionated-modern).",
    },
  },

  "esx-vs-standalone": {
    decisionTree: [
      { question: "Does your server need a player economy, inventory, and job system?", choose: "ESX. Don't rebuild a framework badly." },
      { question: "Is your server single-purpose (race / drift / DM)?", choose: "Standalone. ESX overhead is unjustified." },
      { question: "Is your goal to ship a portable utility (admin tool, logger, Discord bridge)?", choose: "Standalone. Forcing ESX dependency narrows your audience." },
      { question: "Do you have any prior FiveM development experience?", choose: "If no, start with ESX or QBCore. The substrate teaches you the shape of FiveM patterns. Standalone first is harder to learn from." },
    ],
    keyDifferences: [
      { aspect: "Player object", a: "Provided (xPlayer with money/inventory/job methods)", b: "None, you build whatever you need yourself" },
      { aspect: "Default scope", a: "Roleplay-shaped (money, jobs, identity, inventory)", b: "Whatever you write" },
      { aspect: "Server-event security", a: "Framework conventions reduce some footguns", b: "You handle every validation explicitly" },
      { aspect: "Compatible scripts", a: "Largest FiveM catalog", b: "Anything framework-agnostic, plus your own" },
      { aspect: "Maintenance burden", a: "Framework absorbs FiveM API changes for you", b: "You absorb them yourself" },
    ],
    migrationDirection: [
      { from: "standalone", to: "esx", cost: "moderate", notes: "If you've stayed framework-agnostic, adoption is mostly additive. If you've built a partial framework yourself, expect refactor pain." },
      { from: "esx", to: "standalone", cost: "high", notes: "Practically: don't. You'd be unwinding an entire substrate to recreate it badly." },
    ],
    faq: [
      { q: "Can standalone code run on an ESX server?", a: "Yes, well-written standalone resources are framework-agnostic by design and run unmodified on ESX servers." },
      { q: "Should beginners start standalone or with ESX?", a: "ESX (or QBCore). The framework's player object teaches you the shape of FiveM concepts. Standalone first means learning everything at once." },
      { q: "When is standalone genuinely better than ESX?", a: "Single-purpose servers where the framework adds no value, and portable utility resources that should run on any server." },
    ],
    verdict: {
      chooseA: "Choose ESX for any server that needs a player economy, inventory, or job system. Don't rebuild that wheel.",
      chooseB: "Choose standalone for single-purpose servers (racing, drifting), portable utilities, or learning the bare CFX surface.",
      either: "These rarely compete, they answer different questions (substrate vs no-substrate). The choice is about server type, not framework preference.",
    },
  },

  "qbcore-vs-qbox": {
    decisionTree: [
      { question: "Do you have a working QBCore catalog you don't want to port?", choose: "QBCore. The QBox migration isn't free." },
      { question: "Are you greenfield in 2025-2026?", choose: "QBox is worth a serious look. Most modern, leanest stack." },
      { question: "Do you want ox_lib + ox_inventory enforced as non-negotiable defaults?", choose: "QBox enforces it; QBCore treats them as optional adoption." },
      { question: "Is your team allergic to breaking changes in dependency upgrades?", choose: "QBCore. QBox's stance is breaking changes are sometimes the right call." },
    ],
    keyDifferences: [
      { aspect: "Required libraries", a: "ox_lib + ox_inventory optional", b: "ox_lib + ox_inventory required" },
      { aspect: "Player entry point", a: "QBCore.Functions.GetPlayer(source)", b: "exports.qbx_core:GetPlayer(source)" },
      { aspect: "Resource ecosystem", a: "Mature, large, qb-* family", b: "Younger, qbx_* family + ports of popular qb-* resources" },
      { aspect: "Stance on legacy patterns", a: "Tolerant, backward-compat valued", b: "Aggressive deprecation for leanness" },
      { aspect: "Performance posture", a: "Solid, broadly comparable to ESX", b: "Specifically tuned, ox_inventory enforcement helps" },
    ],
    migrationDirection: [
      { from: "qbcore", to: "qbox", cost: "low", notes: "Qbox's default-on qb-core bridge runs most qb-* scripts unmodified. Port time only for scripts that hit the DB directly or use qb-core internals. Ensure ox_lib + oxmysql are present (hard dependencies)." },
      { from: "qbox", to: "qbcore", cost: "moderate", notes: "Possible but rare, typically a sign of needing broader script ecosystem rather than a technical preference." },
    ],
    faq: [
      { q: "Is QBox compatible with QBCore scripts?", a: "Yes — Qbox's built-in, default-enabled qb-core bridge runs most qb-* scripts unmodified. Only scripts that access the database directly or reach into qb-core internals need a port pass." },
      { q: "Is QBox just QBCore with extra opinions?", a: "Roughly, yes. QBox is QBCore with breaking changes that enforce ox_lib + ox_inventory and drop a set of legacy patterns. Whether that opinionation is worth the breakage is your call." },
      { q: "Which has more active development?", a: "Both are actively maintained. QBox attracts more greenfield attention; QBCore attracts more catalog-focused attention. Neither is obsolete." },
    ],
    verdict: {
      chooseA: "Choose QBCore if you have an existing QBCore catalog, want broad ecosystem support, or aren't ready to commit to ox_lib + ox_inventory as required.",
      chooseB: "Choose QBox if you're greenfield in 2025-2026 and want the leanest, most opinionated, ox-library-enforced base.",
      either: "Both are production-quality. The choice is about catalog inheritance and stance on opinionated dependencies, not about which is \"better.\"",
    },
  },

  "qbcore-vs-standalone": {
    decisionTree: [
      { question: "Does your server need a player economy and inventory?", choose: "QBCore. Don't rebuild it badly." },
      { question: "Is your server single-purpose (race / drift / DM)?", choose: "Standalone." },
      { question: "Are you shipping a portable utility?", choose: "Standalone, framework dependency narrows your audience." },
      { question: "Are you learning FiveM development?", choose: "QBCore. Framework patterns teach you the shape of FiveM concepts." },
    ],
    keyDifferences: [
      { aspect: "Substrate", a: "Provided (Player object, inventory, jobs, metadata)", b: "None, you assemble or skip" },
      { aspect: "Default opinionation", a: "qb-* family ships defaults", b: "Zero defaults" },
      { aspect: "Compatible scripts", a: "Large QB catalog", b: "Framework-agnostic only" },
      { aspect: "Performance ceiling", a: "Good, framework overhead exists but is well-optimized", b: "Highest theoretical ceiling, your discipline is the limiter" },
    ],
    migrationDirection: [
      { from: "standalone", to: "qbcore", cost: "moderate", notes: "Adopting QBCore on a standalone server is mostly additive if you've stayed framework-agnostic." },
      { from: "qbcore", to: "standalone", cost: "high", notes: "Practically: don't. You'd be unwinding a working substrate." },
    ],
    faq: [
      { q: "Can standalone resources run on QBCore?", a: "Yes, that's the point of staying framework-agnostic. A standalone admin tool, logger, or Discord bridge runs unmodified on QBCore." },
      { q: "Is QBCore overkill for a small server?", a: "For a tightly scoped server (drift, race), yes. For anything roleplay-shaped, the framework pays for itself within weeks of feature work." },
      { q: "Should beginners start with QBCore or standalone?", a: "QBCore. The framework's Player object and qb-* resources teach you the shape of FiveM patterns faster than reading bare CFX docs." },
    ],
    verdict: {
      chooseA: "Choose QBCore for any server needing a player economy, inventory, or job system, i.e., almost any roleplay or roleplay-adjacent server.",
      chooseB: "Choose standalone for single-purpose servers and portable utility resources.",
      either: "Different questions, not direct competitors. Server type decides; framework preference doesn't.",
    },
  },

  "qbox-vs-standalone": {
    decisionTree: [
      { question: "Does your server need a player economy?", choose: "QBox. Standalone means rebuilding it." },
      { question: "Single-purpose server?", choose: "Standalone." },
      { question: "Portable utility?", choose: "Standalone, keep framework dependencies out." },
      { question: "Greenfield roleplay server in 2025-2026 with no existing catalog?", choose: "QBox is the leanest, most modern substrate available." },
    ],
    keyDifferences: [
      { aspect: "Substrate", a: "Opinionated, ox-library-enforced", b: "None" },
      { aspect: "Library stack", a: "ox_lib + ox_inventory required", b: "Whatever you choose (ox_lib often still useful)" },
      { aspect: "Compatible scripts", a: "qbx_* family + ports", b: "Framework-agnostic only" },
      { aspect: "Maintenance burden", a: "QBox absorbs FiveM API changes for you", b: "You absorb them" },
    ],
    migrationDirection: [
      { from: "standalone", to: "qbox", cost: "moderate", notes: "Mostly additive if you stayed framework-agnostic. If you've already adopted ox_lib heavily, QBox feels natural." },
      { from: "qbox", to: "standalone", cost: "high", notes: "Practically: don't. Unwinds the substrate." },
    ],
    faq: [
      { q: "Can standalone scripts run on QBox?", a: "Framework-agnostic standalone resources run unmodified on QBox. Resources that touch QBox's player object obviously can't be standalone." },
      { q: "Is ox_lib useful on a standalone project?", a: "Very much so. ox_lib's UI primitives (lib.registerContext, lib.notify) and developer ergonomics are valuable independent of any framework substrate." },
      { q: "When is QBox the wrong choice?", a: "When you don't need a player-economy substrate (single-purpose servers) or when you can't commit to ox_lib + ox_inventory as required dependencies." },
    ],
    verdict: {
      chooseA: "Choose QBox for greenfield roleplay servers wanting the most modern, opinionated, ox-library-enforced substrate.",
      chooseB: "Choose standalone for single-purpose servers and portable utility resources.",
      either: "Like QBCore vs standalone: different questions, not direct competitors.",
    },
  },
};

/* ─────────────────────────── Helpers ─────────────────────────── */

export function getFramework(slug: string): Framework | undefined {
  return FRAMEWORKS.find((f) => f.slug === slug);
}

/**
 * Returns alphabetically-sorted pair slug, e.g. ("qbcore","esx") → "esx-vs-qbcore".
 * Alphabetical ordering prevents duplicate URLs (esx-vs-qbcore vs qbcore-vs-esx).
 */
export function pairSlug(a: FrameworkSlug, b: FrameworkSlug): string {
  return [a, b].sort().join("-vs-");
}

/** All canonical pair slugs derived from FRAMEWORKS combinatorially. */
export const PAIRS: readonly Pair[] = (() => {
  const out: Pair[] = [];
  for (let i = 0; i < FRAMEWORKS.length; i++) {
    for (let j = i + 1; j < FRAMEWORKS.length; j++) {
      const a = FRAMEWORKS[i].slug;
      const b = FRAMEWORKS[j].slug;
      const slug = pairSlug(a, b);
      const content = PAIR_CONTENT[slug];
      if (!content) {
        throw new Error(`Missing PAIR_CONTENT for slug "${slug}"`);
      }
      const [orderedA, orderedB] = [a, b].sort() as [FrameworkSlug, FrameworkSlug];
      out.push({ slug, a: orderedA, b: orderedB, content });
    }
  }
  return out;
})();

export function getPair(slug: string): Pair | undefined {
  return PAIRS.find((p) => p.slug === slug);
}

/** Sitemap-ready URLs (no locale prefix; canonical). */
export function allCompatibilityUrls(baseUrl: string): { url: string; priority: number }[] {
  return [
    { url: `${baseUrl}/compatibility`, priority: 0.85 },
    ...FRAMEWORKS.map((f) => ({
      url: `${baseUrl}/compatibility/framework/${f.slug}`,
      priority: 0.75,
    })),
    ...PAIRS.map((p) => ({
      url: `${baseUrl}/compatibility/${p.slug}`,
      priority: 0.75,
    })),
  ];
}
