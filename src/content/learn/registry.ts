// /learn · FiveM Server Owner Hub: the 7 pillar pages (SEO topical authority).
// Code-first registry (same pattern as content/compatibility). Section bodies
// are markdown rendered through lib/markdown (sanitized, h2 ids for TOC).
// One intent = one pillar. Cluster keys match the admin blog clusters so
// published articles auto-attach to their pillar.

export interface PillarSection {
  title: string;
  body: string; // markdown
}

export interface PillarCta {
  label: string;
  href: string; // locale-relative, leading slash
}

export interface PillarPage {
  slug: string;
  cluster: "setup" | "frameworks" | "optimization" | "monetization" | "growth" | "scripts" | "ai";
  stage: string; // who/when, shown on hub card
  title: string;
  metaTitle: string;
  metaDescription: string;
  dek: string; // hub card + hero subline
  quickAnswer: string;
  sections: PillarSection[];
  checklistMd: string;
  tableMd: string;
  mistakesMd: string;
  recommendationMd: string; // "The Quasar recommendation"
  faq: { q: string; a: string }[];
  primaryCta: PillarCta;
  secondaryCta: PillarCta;
  related: { label: string; href: string }[];
  disclaimer?: string;
  // When true, the pillar teaches an ordered, step-by-step procedure, so the
  // page emits HowTo JSON-LD whose steps mirror the visible section headings
  // (the H2s). Only set on genuine how-to guides, not decision/roundup pillars,
  // so structured data always reflects the visible content.
  howTo?: boolean;
}

export const LEARN_HUB = {
  title: "FiveM Server Owner Hub",
  metaTitle: "FiveM Server Guides: Setup, Growth, Monetization",
  metaDescription:
    "14 in-depth guides covering FiveM server setup, frameworks, script stacks, lag fixes, Tebex monetization and player growth. Start with the launch path.",
  heroTitle: "Build a FiveM server players actually want to join.",
  // Pillar count verified against PILLARS below (14 entries); the 60,000+
  // figure is the locked proof stat from /facts and the brand proof bands.
  heroDek:
    "14 in-depth pillar guides covering launch, frameworks, optimization, scripts, and Tebex monetization, written by the team behind 60,000+ scripts sold.",
};

export const PILLARS: PillarPage[] = [
  {
    slug: "how-to-start-a-fivem-server",
    cluster: "setup",
    stage: "Day 0 · idea to first boot",
    title: "How to Start a FiveM Server in 2026",
    metaTitle: "How to Start and Build a FiveM Server (2026)",
    metaDescription:
      "How to start, build, or make a FiveM server: txAdmin, hosting choice, framework decision, database, first resources, and the launch checklist owners need.",
    dek: "From empty VPS to a bootable city: hosting, txAdmin, framework, database, and the order to do it in.",
    quickAnswer:
      "Start with txAdmin on a VPS (4+ cores, 8GB+ RAM, NVMe), pick your framework before buying a single script, set up MariaDB with oxmysql, and launch with fewer than 80 resources. The order matters more than the tools: framework first, core systems second, content last. How long it takes to build a FiveM server depends on scope: a one-click managed host boots in about 15 minutes, a self-hosted txAdmin base takes 2 to 4 hours, and a full custom roleplay city is a 2 to 6 month build.",
    sections: [
      {
        title: "What a FiveM server needs before launch",
        body: "Five things, in this order: a **Cfx.re license key** (free from the Cfx.re Portal at portal.cfx.re, which replaced the old Keymaster in late 2025; required even for a local test server), somewhere to run (local for testing, VPS for real players), **txAdmin** as your control panel (ships bundled inside the FXServer artifact since 2020 and launches automatically on first boot), a **framework decision** (ESX, QBCore, or Qbox), and a **database** (MariaDB + oxmysql is the 2026 standard).\n\nWhat you do *not* need before launch: a custom MLO pack, 40 paid scripts, or a full custom UI. Every week spent on content before the core loop works is a week your launch slips.",
      },
      {
        title: "Local test vs VPS vs managed hosting",
        body: "Run **locally** while you learn, it costs nothing and restarts are instant. Move to a **VPS** when friends start joining: you want 4+ dedicated cores (FiveM's main thread is single-core sensitive, so clock speed beats core count), 8–16GB RAM, and NVMe storage. **Managed game hosting** trades control for convenience; it is fine for a first server but you will outgrow the file-manager workflow once you debug seriously.\n\nLocation matters: put the box near your players. 40ms vs 120ms is the difference between clean driving and rubber-banding complaints on day one.",
      },
      {
        title: "txAdmin basics",
        body: "txAdmin is the panel that runs your server process: start/stop, live console, player list, bans, scheduled restarts, and recipe deployments. Three settings to get right immediately:\n\n- **Scheduled restarts** twice a day. FiveM servers accumulate memory; restarts are hygiene, not failure.\n- **Server profile + backups** before you touch anything.\n- **The recipe deployer** can bootstrap an ESX or QBCore base in one click, use it for your first build instead of hand-assembling resources.",
      },
      {
        title: "The framework decision",
        body: "Your framework decides your script market, your hiring pool, and 80% of your future debugging. **QBCore** has the biggest beginner ecosystem, **ESX** the longest history and deepest catalog, **Qbox** the most modern engineering on a QBCore-compatible API. Decide *before* buying scripts, cross-framework migrations are weekend-eating work.\n\nWe keep a full decision guide with migration notes in the [framework comparison](/compatibility).",
      },
      {
        title: "Database and resources",
        body: "Use **MariaDB** (not MySQL 5.7, not SQLite) and connect through **oxmysql**. Two rules save you from the classic day-30 meltdown: index every column you look up players by (`identifier`, `citizenid`, `license`), and never run queries inside a per-frame loop.\n\nResource discipline from day one: keep your `resources/` folder organized by bracket (`[core]`, `[jobs]`, `[vehicles]`), start resources explicitly in `server.cfg` in dependency order, and keep the count under ~80 at launch. Every resource is tick budget and another thing that can break.",
      },
      {
        title: "Common beginner mistakes",
        body: "The five we see in nearly every audit: buying scripts before picking a framework, copying a 200-resource 'starter pack' and never reading what is in it, skipping `ensure` order so dependencies race on boot, leaving default passwords on the database while port 3306 is open to the world, and launching with streamed asset packs so heavy that new players time out on join. When you are within two weeks of opening, run the free [14-day launch checklist](/launch-checklist) to catch these before players do.",
      },
    ],
    checklistMd:
      "- Cfx.re key created and stored somewhere safe\n- VPS provisioned (4+ cores, 8GB+ RAM, NVMe) near your player base\n- txAdmin running with scheduled restarts + backups\n- Framework chosen and base deployed (recipe is fine)\n- MariaDB + oxmysql connected, identifier columns indexed\n- Resource count under 80, organized by bracket, explicit ensure order\n- Test joins from a clean machine: under 2 minutes to spawn\n- Discord set up with join instructions and a bug-report channel",
    tableMd:
      "| Path | Cost | Control | Best for |\n| --- | --- | --- | --- |\n| Local machine | Free | Total | Learning, solo dev |\n| VPS (self-managed) | $15–60/mo | Total | Serious launches |\n| Managed game host | $20–80/mo | Limited | First server, no Linux skills |",
    mistakesMd:
      "Buying content before the framework decision. Launching a 200-resource template city you cannot debug. No scheduled restarts. Unindexed player lookups that stall joins at 20 CCU. Open database ports with default credentials.",
    recommendationMd:
      "Start smaller than feels comfortable. A 60-resource city that runs clean beats a 250-resource city that hitches, players forgive missing features, they do not forgive lag and broken jobs. Get the loop working: join, work a job, earn, buy, log off, come back. Everything else is iteration. And if you would rather skip the build entirely, the [done-for-you server packages](/services#packages) hand you a working city instead.",
    faq: [
      {
        q: "How much does it cost to run a FiveM server?",
        a: "A serious starter setup runs $15–60/month for the VPS. Scripts are where budgets explode, a curated starter stack lands around $100–300 one-time, while uncurated buying easily passes $1,000 with worse results.",
      },
      {
        q: "Do I need to know Lua to start?",
        a: "No, txAdmin recipes and framework defaults get you to a bootable city without code. You will want basic Lua reading skills within the first month to configure scripts and read errors.",
      },
      {
        q: "Windows or Linux for hosting?",
        a: "Both work; Linux is the de-facto standard for production FiveM and what most guides, panels, and developers assume. If you rent a VPS, take Ubuntu or Debian.",
      },
      {
        q: "Can I run a private FiveM server just for friends?",
        a: "Yes. Run it locally or on a small VPS, keep it unlisted from the public server browser, and have friends join by IP or direct connect. A free Cfx.re license key is still required, even for a local test server.",
      },
    ],
    primaryCta: { label: "Get My Server Plan", href: "/#get-plan" },
    secondaryCta: { label: "Run the free Server Checkup", href: "/checkup" },
    related: [
      { label: "Framework comparison hub", href: "/compatibility" },
      { label: "Server optimization pillar", href: "/learn/fivem-server-optimization" },
      { label: "Best script stack pillar", href: "/learn/best-fivem-scripts-stack" },
    ],
    howTo: true,
  },
  {
    slug: "qbcore-vs-qbox-vs-esx",
    cluster: "frameworks",
    stage: "Day 0 · the stack decision",
    title: "QBCore vs Qbox vs ESX: Which FiveM Framework Fits Your Server?",
    metaTitle: "QBCore vs Qbox vs ESX: Best FiveM Framework",
    metaDescription:
      "QBCore vs Qbox vs ESX compared for 2026: ecosystem size, code quality, performance, migration cost, and which framework fits beginners and serious RP.",
    dek: "The decision that locks in your script market, your hiring pool, and most of your future bugs.",
    quickAnswer:
      "Beginners building their first city: QBCore, the biggest tutorial and script ecosystem. Teams that value engineering quality on a QBCore-compatible API: Qbox. Servers already running ESX with a deep script investment: stay and modernize with ox libraries rather than migrating. There is no universally best framework, only a best fit per server.",
    sections: [
      {
        title: "The quick recommendation",
        body: "Pick by constraint, not by hype. If your constraint is **learning curve**, QBCore's ecosystem of tutorials and cheap scripts is unmatched. If it is **code quality and maintenance**, Qbox's stewardship and ox-first approach win. If it is **an existing ESX city and budget**, the migration usually is not worth it, ESX remains fully viable in 2026 and the ox ecosystem (ox_lib, ox_inventory, oxmysql) modernizes it from the inside.",
      },
      {
        title: "Best for beginners",
        body: "**QBCore.** Not because the code is the cleanest, because when you get stuck at 1 a.m., the answer to your exact error already exists in a YouTube video, a Discord pin, or a forum thread. Beginner velocity is mostly about how fast you get unstuck, and QBCore's community density is the unfair advantage. The catalog of cheap-to-free scripts also lets you prototype a full city loop before spending real money.",
      },
      {
        title: "Best for serious RP teams",
        body: "**Qbox.** It forked from QBCore with an explicit engineering agenda: fewer footguns, ox_lib conventions, saner state management, and active maintainers reviewing what ships. Most QBCore scripts run with little or no modification, so you keep the big script market while standing on a cleaner base. The trade-off is a smaller (though sharper) support community and occasional compatibility edges on heavily QBCore-coupled paid scripts.",
      },
      {
        title: "Best for existing ESX servers",
        body: "**Staying put.** ESX Legacy is maintained, performant, and its script catalog is the deepest in FiveM history. The winning 2026 move for an established ESX city is modernization-in-place: oxmysql for the database layer, ox_inventory for items, ox_lib for UI and utils. You get most of the modern-stack benefit at a tenth of the migration cost.",
      },
      {
        title: "Migration notes (read before you commit)",
        body: "A framework migration is a **data + scripts + muscle-memory** project: player data must be transformed (identifiers, inventories, owned vehicles, housing), every framework-coupled script must be replaced or ported, and your staff re-learns admin workflows. Budget a real week of dev time for a small city, several for a mature one, and run it on a staging server first. QBCore→Qbox is the mildest path (shared API ancestry); ESX→anything is the steepest.",
      },
    ],
    checklistMd:
      "- List your 10 most load-bearing scripts and check each one's framework support\n- Count your team's experience: which framework do your devs already know?\n- Check your shortlisted scripts' update cadence (last commit / last store update)\n- Prototype the core loop on a recipe deploy before committing\n- If migrating: export + transform player data on staging first, never live",
    tableMd:
      "| | QBCore | Qbox | ESX Legacy |\n| --- | --- | --- | --- |\n| Ecosystem size | Largest (modern) | Growing | Largest (all-time) |\n| Code quality | Mixed | Strongest | Solid, mature |\n| Beginner resources | Best | Good | Good |\n| Paid-script support | Near-universal | Most QBCore works | Near-universal |\n| Performance ceiling | Good | Best | Good (with ox stack) |\n| Best fit | First city | Engineering-minded teams | Established ESX cities |",
    mistakesMd:
      "Choosing a framework after buying scripts. Migrating a healthy ESX city for fashion, not function. Assuming every QBCore script runs untouched on Qbox. Hiring a dev who only knows one framework to run a migration into another. Skipping the staging rehearsal for the data transform.",
    recommendationMd:
      "We coach all three, and the pattern is consistent: servers fail from stack *churn*, not stack *choice*. Pick once, with your constraints on paper, and spend the saved energy on content cadence and player experience. If you genuinely cannot decide, QBCore for a first server and Qbox for a second is the path we see succeed most.",
    faq: [
      {
        q: "Can I run ESX scripts on QBCore (or vice versa)?",
        a: "Not directly, they expose different APIs. Bridge layers exist and many ox-based scripts support both natively, but assume framework-coupled scripts need their matching framework.",
      },
      {
        q: "Is Qbox just QBCore with a new name?",
        a: "No. It is a hard fork with its own maintainers, conventions (ox_lib-first), and quality bar. The API ancestry keeps most QBCore scripts compatible, but the projects have diverged deliberately.",
      },
      {
        q: "Which framework performs best?",
        a: "A well-built city on any of the three outperforms a badly-built city on the 'fastest' one. That said, Qbox's stricter patterns make it harder to write the slow code that usually causes lag.",
      },
      {
        q: "Is it worth switching from ESX to QBCore?",
        a: "Usually only if your script roadmap demands it. Servers fail from stack churn more than stack choice, so switch when the scripts you actually need are QBCore-first, not for fashion. Budget a real migration window, transform player data on staging first, and never migrate live.",
      },
    ],
    primaryCta: { label: "Get my stack reviewed", href: "/checkup" },
    secondaryCta: { label: "Full framework comparison", href: "/compatibility" },
    related: [
      { label: "Pairwise comparisons (ESX vs QBCore, ...)", href: "/compatibility" },
      { label: "Starting a server pillar", href: "/learn/how-to-start-a-fivem-server" },
      { label: "Script stack pillar", href: "/learn/best-fivem-scripts-stack" },
    ],
  },
  {
    slug: "fivem-server-optimization",
    cluster: "optimization",
    stage: "Live server · lag and stability",
    title: "FiveM Server Optimization: Fix Lag, Hitches, and Slow Joins",
    metaTitle: "FiveM Server Optimization Guide: Fix Lag",
    metaDescription:
      "Fix FiveM server lag with resmon triage, SQL hotspot fixes, streamed asset audits, and the script patterns that burn tick budget, in a practical order.",
    dek: "Lag is almost never your host. The triage order that finds the real offenders in an afternoon.",
    quickAnswer:
      "Profile before you spend: open resmon (F8 → resmon true), sort by CPU msec, and fix the top three offenders, they are usually a script doing work every tick, an unindexed SQL query on a hot path, or an oversized streamed asset pack. Most servers recover more headroom from one resmon session than from a hosting upgrade.",
    sections: [
      {
        title: "Why FiveM servers lag",
        body: "The server simulates the world in ticks; your scripts share that tick budget. Lag appears when something **blocks the budget** (heavy loops, synchronous queries), **floods the network** (event spam, oversized payloads), or **overloads the client** (streamed asset bloat, runaway NUI). Hosting is only the cause when the box is genuinely undersized, which an hour of profiling will tell you definitively. Two free tools shortcut the triage: the [Server Checkup](/checkup) scores your stack and flags conflicts in minutes, and the [server cost calculator](/fivem-server-cost) shows whether your hosting spend matches what your server actually needs.",
      },
      {
        title: "Resource timing and resmon",
        body: "`resmon true` in the F8 console is your first tool. Read the **CPU msec** column at idle and under load: above **0.5ms idle** deserves a look, above **2ms** is a problem, and anything spiking during specific actions (opening inventory, entering a zone) names its own suspect. Screenshot idle and loaded states, the diff is your work list.\n\nThe classic offender pattern: a `CreateThread` loop with `Wait(0)` doing distance checks against every player, every frame. Raise sleeps adaptively (5–10ms near, 500–1000ms far) and event-drive what you can.",
      },
      {
        title: "SQL and database hotspots",
        body: "Database stalls feel like server lag because joins, job actions, and saves block on them. Three checks: enable oxmysql's slow-query warnings and treat anything **over 50ms** as a bug; ensure indexes on every player-lookup column (`identifier`, `citizenid`, `license`, vehicle `plate`); and find queries inside loops, a save loop that fires one query per item per player will melt a 200k-row table.\n\nBatch writes, cache reads that cannot change mid-session, and never query in a tick handler.",
      },
      {
        title: "Streamed asset bloat",
        body: "Every MLO, vehicle, and clothing pack you stream is download time on join and memory on the client. Audit your `stream/` folders: a single 60MB MLO for a building nobody visits is pure cost. Compress textures (most packs ship 4K where 1K reads identically in game), remove duplicate vehicle audio, and delete the packs your city stopped using. Target: a fresh client joins in under two minutes.",
      },
      {
        title: "Bad script patterns to hunt",
        body: "The repeat offenders we find in audits: per-frame distance loops without adaptive waits; event handlers registered multiple times (each reconnect adds another); `TriggerClientEvent` to **-1** (everyone) for things only nearby players need; NUI pages running full React apps that re-render on a timer; and 'standalone' scripts that each open their own database pool until the server holds 30 connections.",
      },
    ],
    checklistMd:
      "- resmon screenshots: idle and under load, sorted by CPU msec\n- Everything above 0.5ms idle listed with an owner and a fix date\n- oxmysql slow-query log enabled; zero queries over 50ms on hot paths\n- Indexes verified on identifier / citizenid / license / plate columns\n- stream/ folders audited; total fresh-join download under target\n- Scheduled restarts twice daily; memory graphed between them\n- Event audit: nothing broadcasting to -1 that only nearby players need",
    tableMd:
      "| Symptom | Likely cause | First check |\n| --- | --- | --- |\n| Rhythmic hitch every few seconds | Tick-loop script | resmon CPU column |\n| Slow or stalling joins | Unindexed SQL / asset bloat | slow-query log, stream size |\n| Lag only near certain places | Heavy MLO or zone script | enter zone, watch resmon |\n| Degrades until restart | Memory leak / handler stacking | memory graph between restarts |\n| Everyone lags when one player acts | Event broadcast to -1 | grep TriggerClientEvent -1 |",
    mistakesMd:
      "Upgrading hosting before profiling. Blaming the framework for the five scripts added last week. Deleting random resources in panic instead of measuring. Running 30 standalone scripts with 30 database pools. Streaming 4K textures players cannot tell from 1K.",
    recommendationMd:
      "Optimization is a habit, not an event: profile after every content drop, keep a budget (no script ships above 0.3ms idle), and let data, not vibes, choose what gets fixed. Roughly 80% of the lag tickets we audit are script-side and fixable in a weekend. If your top offenders are paid scripts, ask the authors for patched builds before replacing them. And when the fix needs a senior developer rather than another lost weekend, [scoped performance work](/services) or [hiring a vetted FiveM developer](/hire-fivem-developer) is cheaper than guessing.",
    faq: [
      {
        q: "Is OneSync the cause of my lag?",
        a: "Rarely. OneSync changes entity ownership behavior, but tick time is dominated by scripts and SQL in almost every audit we run. Profile first.",
      },
      {
        q: "What is a healthy player capacity for one box?",
        a: "A clean build holds 64–128 slots comfortably on a modern 4–8 core VPS. Capacity falls to 30–40 on the same hardware when the script stack is unprofiled, which is exactly why profiling beats upgrading.",
      },
      {
        q: "Do server-side mods like 'anti-lag' scripts help?",
        a: "Mostly no, many add their own tick cost. Fix causes (loops, queries, assets) rather than installing another resource that promises to fix symptoms.",
      },
    ],
    primaryCta: { label: "Book a performance audit", href: "/checkup" },
    secondaryCta: { label: "Join Elite for weekly reviews", href: "/#pricing" },
    related: [
      { label: "Lag quick wins (blog)", href: "/blog/fivem-server-lag-quick-wins" },
      { label: "Script stack pillar", href: "/learn/best-fivem-scripts-stack" },
      { label: "Starting a server pillar", href: "/learn/how-to-start-a-fivem-server" },
    ],
  },
  {
    slug: "fivem-tebex-monetization",
    cluster: "monetization",
    stage: "Live server · revenue",
    title: "FiveM Tebex Monetization: Build a Store That Funds Your City",
    metaTitle: "FiveM Tebex Monetization: Packages & Pricing",
    metaDescription:
      "Structure a FiveM Tebex store that earns without killing your community: what to sell, what to avoid, pricing anchors, and trust signals.",
    dek: "What to sell, what to skip, and the package structure that funds hosting without pay-to-win blowback.",
    quickAnswer:
      "Monetize cosmetics, convenience, and recognition, never raw gameplay power. A working structure is three rungs: a small impulse buy ($5–10), a monthly supporter tier ($10–20), and one premium anchor pack ($50–100). Keep purchases inside Tebex, write the perks honestly, and read the platform rules before you publish a single package.",
    sections: [
      {
        title: "What you can and cannot sell: the rules as of July 2026",
        body: "Answer first, as of July 2026: you may sell perks tied to your own community, through **Tebex only**, and you may not sell chance, cash-out, in-game currency, Rockstar's own content, or anyone else's IP. The binding texts are the **Creator Platform License Agreement** (served from fivem.net/terms, last updated January 12, 2026), the **Tebex Acceptable Use Policy**, and Rockstar's Roleplay Server Policy, which the PLA incorporates. What follows is our reading, not legal advice; the texts are short, read the current versions before you publish a package.\n\n**Prohibited by the PLA (section 3.1):** real-money gambling and any cash-out mechanic; loot boxes, gacha, and other chance-based purchases, *even when bought with in-game currency*; selling in-game virtual currency for real money; selling Rockstar-created content (built-in vehicles, weapons, and other Virtual Items); operating for or with a third-party brand, including in-game ads and sponsorships; crypto and NFTs; and aggregating or reselling other creators' content.\n\n**Prohibited by Tebex (AUP and Tebex's IP documentation):** anything convertible to real money, cash-prize and play-to-earn setups, real-world brand content including logo-stripped lookalike vehicles and weapons, and packages that deliver nothing (packages that do deliver perks 'should not be described as donations').\n\n**Allowed in practice:** custom cosmetics and vehicles you hold rights to, convenience such as queue priority (Tebex's own policy calls 'on-server perks or ranks' acceptable), recognition, and memberships. Two requirements almost every store misses: the storefront must identify the operator with a valid contact email, and it must carry a conspicuous disclaimer that the server is not approved, sponsored, or endorsed by Rockstar Games (PLA 2.3).\n\nThe full sourced breakdown, including what enforcement looks like when stores guess wrong, is in [FiveM monetization rules: what you can and cannot sell](/blog/fivem-monetization-rules). Page-by-page store checks live in the [Tebex store review checklist](/blog/tebex-store-review-checklist-fivem), and creator-side pricing in [how to price FiveM scripts on Tebex](/blog/how-to-price-fivem-scripts-on-tebex).",
      },
      {
        title: "What to monetize (and what to avoid)",
        body: "**Safe and effective:** cosmetics (vehicle skins, clothing, housing decor), convenience (extra garage slots, queue priority within reason), recognition (supporter tags, credits, Discord roles), and access to *cosmetic* content drops.\n\n**Avoid:** weapons or stats for money, exclusive moneymaking jobs, pay-to-skip progression, and anything you would not print on the join screen. Pay-to-win revenue spikes once, then bleeds your population, retention data is unambiguous about this.",
      },
      {
        title: "Where to sell: Tebex and the Cfx Marketplace",
        body: "**Tebex is the official payment platform for Cfx.re and FiveM.** It handles hosted checkout, payment methods, and creator payouts, and it is the standard for both server supporter stores and creators selling scripts.\n\nThe **Cfx Marketplace** is not a separate payment system or a Tebex alternative. It is a discovery layer inside the FiveM client that showcases creators and their assets, and checkout still runs through Tebex underneath. So you do not choose one over the other: you sell through Tebex, and the Marketplace gives creators native in-client visibility on top of it. For a server monetizing its own community, set up a clean Tebex store; if you also create and sell scripts, getting listed in the Cfx Marketplace adds discovery without changing how you get paid. Keep monetization to cosmetics and convenience either way, since Rockstar and Cfx.re enforce commercial-use rules.",
      },
      {
        title: "The three-rung package structure",
        body: "Stores fail from clutter more than from pricing. Three rungs cover every buyer type: an **impulse rung** ($5–10, one cosmetic, zero deliberation), a **supporter rung** ($10–20/month, a bundle of conveniences + recognition that reads as 'I fund this city'), and an **anchor rung** ($50–100 one-time, a founders-style pack whose job is partly to make the middle rung feel cheap). Resist a fourth rung until the first three convert.",
      },
      {
        title: "Pricing and anchoring",
        body: "Name packages like products ('Midnight Collector Pack'), not like tiers ('VIP 2'). Price-anchor deliberately: the $79 pack exists so the $19 looks reasonable. Bundle at a visible 25–40% discount versus buying items separately, and say so on the package page. Run sales at most three or four windows a year, perpetual discounts train players to never pay full price.",
      },
      {
        title: "Store trust and support expectations",
        body: "Conversion is a trust problem: show exactly what each package contains (screenshots beat prose), state delivery time ('instant via Tebex'), publish a refund stance you can honor, and answer store tickets within a day. A pinned #store channel in Discord with real answers outsells any banner. Chargebacks drop when buyers can find you.",
      },
      {
        title: "Measure the right numbers",
        body: "Total store revenue is a vanity metric. Watch **average order value**, **repeat purchase rate**, **revenue per active player**, and **attach rate on new drops** (what share of online players buy within a week of a cosmetic release). Repeat purchase rate is the single best health indicator: it tells you whether you built a store or a tip jar.",
      },
    ],
    checklistMd:
      "- Every package describes exactly what the buyer gets, with screenshots\n- No gameplay power anywhere in the store\n- Three rungs live: impulse, supporter (recurring), anchor\n- Bundles priced 25–40% under component total, stated on the page\n- Refund policy written and honored; #store channel answered daily\n- Platform/Tebex policies reviewed this quarter\n- AOV, repeat purchase rate, and attach rate tracked monthly",
    tableMd:
      "| Rung | Price | Contents | Job in the store |\n| --- | --- | --- | --- |\n| Impulse | $5–10 one-time | One cosmetic | Zero-deliberation entry |\n| Supporter | $10–20 / month | Convenience + recognition bundle | Recurring floor |\n| Anchor | $50–100 one-time | Founders-style premium pack | Anchors mid-rung value |",
    mistakesMd:
      "Selling power and calling it 'donations'. Fifteen overlapping packages nobody can compare. Permanent sales. Hiding package contents behind vague perk names. Ignoring store tickets until the chargeback arrives. Copying a big server's store without their content cadence.",
    recommendationMd:
      // Income-claims lock (DECISIONS: ZERO income claims anywhere): a revenue
      // range lived here until 2026-07-12 — never reintroduce numbers on this
      // line; the structural claim carries the point without them.
      "Build the store like you respect both the player and the platform: honest packages, cosmetic-side monetization, and a cadence of drops tied to your content calendar. Across the servers we work with, store discipline and drop cadence separate the stores that fund their city from the ones that stall, far more than raw player count does.",
    faq: [
      {
        q: "Is monetizing a FiveM server allowed?",
        a: "Monetization through Tebex, the platform's exclusive payment partner, is standard practice, with platform rules about what may be sold. Read the current Cfx.re and Tebex policies yourself before publishing packages, they are short, and they change.",
      },
      {
        q: "Subscriptions or one-time packs?",
        a: "Both: subscriptions smooth your revenue floor, limited packs create spikes around drops. Mature stores often settle near a 40/60 recurring-to-one-time split.",
      },
      {
        q: "What converts better, store links in-game or in Discord?",
        a: "Discord drives deliberate purchases; in-game moments (someone shows off a cosmetic in voice) drive impulse ones. You want both paths frictionless: short /store command, pinned channel, mobile-friendly checkout.",
      },
    ],
    primaryCta: { label: "Get your store reviewed", href: "/checkup" },
    secondaryCta: { label: "Join Elite", href: "/#pricing" },
    related: [
      { label: "FiveM monetization rules: what you can and cannot sell", href: "/blog/fivem-monetization-rules" },
      { label: "Tebex store review checklist", href: "/blog/tebex-store-review-checklist-fivem" },
      { label: "How to price FiveM scripts on Tebex", href: "/blog/how-to-price-fivem-scripts-on-tebex" },
      { label: "Player growth pillar", href: "/learn/how-to-get-players-fivem-server" },
      { label: "Pricing", href: "/#pricing" },
    ],
    disclaimer:
      "Not legal advice. Platform and Tebex policies are the buyer-facing truth, review the current Cfx.re and Tebex terms before publishing packages. Quasar helps structure stores; policy approval is never guaranteed.",
  },
  {
    slug: "how-to-get-players-fivem-server",
    cluster: "growth",
    stage: "Launch + live · growth",
    title: "How to Get Players on a FiveM Server (and Keep Them)",
    metaTitle: "How to Get More Players on a FiveM Server",
    metaDescription:
      "How to get more players on a FiveM server: differentiation, Discord onboarding, clip loops, launch events, creator outreach, and retention systems.",
    dek: "Empty launch nights are a system failure, not bad luck. The growth loop that compounds.",
    quickAnswer:
      "Players come from content and friend groups, not server lists. The loop that works in 2026: a concept players can describe in one sentence, a Discord that onboards in under two minutes, short-form clips (TikTok, YouTube Shorts, Reels) cut from real moments in your city, launch events with a day-two reason to return, and several small creators instead of one big streamer. Paid visibility, from listing sites to the Recurring and Burst Upvotes sold through the Cfx.re Portal, amplifies that loop but never replaces it. Retention multiplies acquisition, so fix the leaky bucket before pouring harder.",
    sections: [
      {
        title: "Why most new servers stay empty",
        body: "Because they are indistinguishable. 'Serious RP, friendly staff, custom scripts' describes ten thousand cities. Players pick servers the way people pick restaurants, on a recommendation or a moment they saw, and nobody recommends a server they cannot describe. Differentiation is not a logo; it is a sentence: *the city where X happens*. Write that sentence before spending a single hour on promotion.",
      },
      {
        title: "Discord onboarding that converts",
        body: "Your Discord is the funnel, and most funnels leak at the top: a wall of rules, twelve role menus, and no obvious 'how do I play'. The two-minute standard: a #start-here that says what the city is, how to join (with the F8 connect line), and one button for help. Measure it, invite a stranger and watch them. Every extra click before first join costs you a percentage of every batch of arrivals, forever. The full channel-by-channel build, roles, tickets, and staff escalation included, is in the [Discord setup checklist for FiveM communities](/blog/discord-setup-checklist-fivem-communities).",
      },
      {
        title: "Short-form content loops",
        body: "TikTok, Shorts, and Reels are where FiveM discovery happens now. You do not need production value, you need **moments**: the chase that ended in the river, the courtroom verdict, the absurd taxi conversation. Build the loop: clip channel in Discord where players drop moments → you (or a volunteer editor) cut 2–3 clips a week → every clip ends with the city name. Players who appear in clips share them; that is the multiplier.",
      },
      {
        title: "Launch events and creator outreach",
        body: "A launch is a date with a reason: opening weekend storyline, a city-wide event, double-everything days, something that gives night one a memory and night two a reason. Invite small creators (500–5k followers in your language/region): they actually play, their audiences actually join, and five of them beat one big streamer who leaves after a night. Give them early slots and a contact person, not a script.",
      },
      {
        title: "Advertising: compound first, rent second",
        body: "Advertising works in proportion to what it points at. Channels that compound (short-form clips, small creators, a maintained Cfx.re forum thread, Discord partnerships) keep pulling players long after the work is done. Rented visibility (listing sites, plus the official Recurring and Burst Upvotes sold through the Cfx.re Portal) stops the moment you stop paying, so layer it around moments that convert, a launch weekend or a major update, instead of running it as a substitute for the loop. The channel-by-channel breakdown is in our [guide to advertising a FiveM server](/blog/how-to-advertise-fivem-server); the mechanics behind upvotes and list position are in [how the Cfx.re server list ranks you](/blog/cfx-server-list-ranking-explained).",
      },
      {
        title: "Retention: the multiplier",
        body: "Acquisition fills the bucket; retention decides the water line. The mechanics that keep day-7 players: a first-session experience that hands them a job and a goal in 15 minutes, civic structures that need *people* (businesses to staff, gangs with ranks, city council), an event cadence (weekly, predictable), and staff who handle drama before it becomes a forum post. Track day-1/day-7 return rates; they predict your population three weeks out. If the population is already sliding, run the [revival sequence for a dying server](/blog/fivem-server-dying-how-to-revive) before spending anything on visibility.",
      },
    ],
    checklistMd:
      "- One-sentence concept written and used everywhere\n- Discord onboarding: stranger-tested at under two minutes to 'how I join'\n- Clip channel live; 2–3 short-form posts a week with the city name\n- Launch event has a day-two reason to return\n- 3–5 small creators invited with early access and a contact\n- Day-1 and day-7 return rates tracked weekly\n- Weekly event cadence published in Discord",
    tableMd:
      "| Channel | Cost | Speed | Compounds? |\n| --- | --- | --- | --- |\n| Short-form clips | Time | Medium | Yes, clips persist and stack |\n| Small creators | Free–low | Fast | Yes, their VODs keep pulling |\n| Server lists / upvotes | $$ | Fast | No, stops when paying stops |\n| Discord partnerships | Free | Medium | Sometimes |\n| Paid ads | $$$ | Fast | No, and converts poorly for RP |",
    mistakesMd:
      "Promoting before differentiating. Buying upvotes instead of making moments. A 14-step Discord onboarding. Launching without an event. One big streamer instead of five small creators. Ignoring day-7 retention while celebrating day-1 joins.",
    recommendationMd:
      "Growth is a loop, not a launch: moments → clips → joins → more moments. Spend 80% of growth energy on the parts that compound (content loops, creators, retention systems) and treat server lists as a top-up, not a strategy. A server that retains 40% at day-7 grows on word of mouth alone; below 15%, no amount of promotion fills it. And if the city itself is the blocker, a broken core loop or a stack you cannot debug, fix that before promoting or [have us build the server for you](/services#packages): growth work multiplies a working server and exposes a broken one.",
    faq: [
      {
        q: "Do paid upvotes on server lists work?",
        a: "They buy visibility, not retention, and the traffic quality is poor for RP servers. As a small top-up during launch week they are defensible; as a strategy they are a treadmill.",
      },
      {
        q: "How many players do I need for the city to feel alive?",
        a: "Around 20–30 concurrent with good civic structure feels busier than 60 without it. Design density (active zones, jobs that interact) matters more than the raw count.",
      },
      {
        q: "Should I wipe the server to fix low population?",
        a: "A wipe is a content event, not a growth strategy. It spikes returns for a week; without new reasons to stay, the curve resumes. Fix retention first, then use a wipe to headline a relaunch.",
      },
      {
        // Kept to one deferring sentence on purpose (critic 2026-07-12): the
        // full channel ranking lives in the advertising spoke, and two pages
        // emitting near-identical FAQPage text would bid on the same query.
        q: "Where should I advertise a FiveM server?",
        a: "Lead with channels that compound (short-form clips, small creators, Cfx.re forum presence, Discord partnerships) and rent visibility only around launches; the full channel-by-channel ranking is in our guide on how to advertise a FiveM server.",
      },
      {
        q: "How do I populate a new FiveM server with players?",
        a: "Seed a Discord community before you launch, so there are real people to invite on night one. Run a launch event with a day-two reason to return, then hand off to the retention loops (onboarding, content cadence, civic structures) that keep them past week one. A launch with no pre-built Discord and no event is the most common reason a new server opens empty.",
      },
    ],
    primaryCta: { label: "Get a server growth plan", href: "/#get-plan" },
    secondaryCta: { label: "Join Elite", href: "/#pricing" },
    related: [
      { label: "How to advertise a FiveM server", href: "/blog/how-to-advertise-fivem-server" },
      { label: "How the Cfx.re server list ranks you", href: "/blog/cfx-server-list-ranking-explained" },
      { label: "Revive a dying FiveM server", href: "/blog/fivem-server-dying-how-to-revive" },
      { label: "Discord setup checklist", href: "/blog/discord-setup-checklist-fivem-communities" },
      { label: "Starting a server pillar", href: "/learn/how-to-start-a-fivem-server" },
      { label: "Done-for-you server build", href: "/services#packages" },
      { label: "Monetization pillar", href: "/learn/fivem-tebex-monetization" },
    ],
  },
  {
    slug: "best-fivem-scripts-stack",
    cluster: "scripts",
    stage: "Build phase · buying decisions",
    title: "The Best FiveM Script Stack: What to Buy, Delay, and Skip",
    metaTitle: "Best FiveM Scripts Stack 2026: Buy Order",
    metaDescription:
      "Plan a FiveM script stack that fits together: the core systems to buy first, dependency order, compatibility risks, and the purchases most owners regret.",
    dek: "Most script budgets die on impulse buys. The buy order and compatibility rules that prevent it.",
    quickAnswer:
      "Buy in dependency order, not excitement order: framework core → inventory → phone → garage/vehicles → jobs (police/EMS first) → economy fillers → housing. One system per slot (one inventory, one phone), every purchase checked against your framework version, and a hard rule: no new script until the last one is configured and live.",
    sections: [
      {
        title: "What to buy first",
        body: "The spine of every city, in order: **inventory** (everything touches it, items, trunks, crafting), **phone** (the social layer), **garage/keys** (vehicle ownership loop), **police + EMS job packs** (RP gravity), then **one or two civilian jobs** people do between scenes. These six decisions constrain every later purchase, which is why they come first and get the research time.",
      },
      {
        title: "What to delay",
        body: "Housing (rent systems carry edge cases; let the city stabilize first), crafting trees (balance nightmares before you know your economy), advanced gangs/turf systems (need population to matter), and custom HUDs (cosmetic; defaults are fine for launch). All good month-two purchases, terrible day-one ones.",
      },
      {
        title: "What to skip",
        body: "'All-in-one' mega-bundles from no-name stores (you inherit fifty scripts of unknown quality and one license risk), leaked/cracked scripts (malware vectors and ban risk, auditing a 'free' leak costs more than the license), duplicate systems ('we have two inventories for compatibility' is how item dupes are born), and anything whose store page cannot say which framework versions it supports.",
      },
      {
        title: "Dependency order and conflicts",
        body: "Scripts assume an environment: framework version, ox_lib presence, inventory API, target system (ox_target vs qb-target). The classic breakage is not 'script is bad' but 'script expected a different neighbor'. Before buying, check: does it support **your** inventory? Which **target** does it bind? Does it bundle its own outdated copy of a shared library? In `server.cfg`, ensure shared libraries first, framework second, systems third, content last.",
      },
      {
        title: "A sane budget shape",
        body: "A focused starter stack lands around **$150–350**: inventory ($30–60), phone ($30–50), garage ($15–30), police MDT + job pack ($40–80), a civilian job or two ($20–40), plus the framework's free core. The uncurated path, impulse buys, replacements for impulse buys, 'just one more MLO', routinely passes $1,000 with a worse city. The difference is a list and the discipline to follow it.",
      },
    ],
    checklistMd:
      "- Stack list written before any purchase, in dependency order\n- Every candidate checked: framework + version, inventory API, target system\n- One system per slot, no duplicate inventories/phones/garages\n- Store pages verified for update cadence and support channel\n- server.cfg ensure order: libraries → framework → systems → content\n- Each script configured and live before the next is bought\n- Licenses + invoices stored (you will need them for support)",
    tableMd:
      "| Slot | Buy when | Typical spend | Notes |\n| --- | --- | --- | --- |\n| Inventory | First | $30–60 | Everything depends on it |\n| Phone | First week | $30–50 | Social spine |\n| Garage/keys | First week | $15–30 | Ownership loop |\n| Police/EMS pack | Week 1–2 | $40–80 | RP gravity |\n| Civilian jobs | Week 2+ | $20–40 | Between-scene loops |\n| Housing | Month 2 | $25–50 | After stability |\n| Custom HUD | Whenever | $0–30 | Cosmetic, optional |",
    mistakesMd:
      "Buying scripts before the framework decision. Two inventories 'for compatibility'. Leaked scripts as a trial. MLO shopping sprees before the core loop works. Ignoring the target-system question until nothing is interactable. No record of licenses when support is needed.",
    recommendationMd:
      "Treat the stack like architecture, not shopping: the boring spine (inventory, phone, garage, jobs) earns the money first, and every later purchase must name the slot it fills. We maintain compatibility notes across the major stores, when in doubt, ask before you buy, not after it breaks. For the one custom system that defines your city, our guide on [hiring a vetted FiveM developer](/hire-fivem-developer) covers scoping it without getting burned.",
    faq: [
      {
        q: "Are free scripts good enough to launch with?",
        a: "For several slots, yes, the ox ecosystem and framework defaults are genuinely production-grade. Spend money where free options are weakest: phone, MDT, and polished job content.",
      },
      {
        q: "How many resources is too many?",
        a: "There is no magic number, but under ~80 at launch is a healthy discipline. Past ~150, boot order, conflicts, and tick budget all get meaningfully harder to manage.",
      },
      {
        q: "Should I commission custom scripts instead of buying?",
        a: "Custom work shines for your differentiator, the one system that makes your city yours. For commodity slots (inventory, phone), buying maintained scripts beats paying a freelancer to reinvent them.",
      },
    ],
    primaryCta: { label: "Get my stack reviewed", href: "/checkup" },
    secondaryCta: { label: "Framework comparison", href: "/compatibility" },
    related: [
      { label: "Optimization pillar", href: "/learn/fivem-server-optimization" },
      { label: "Framework pillar", href: "/learn/qbcore-vs-qbox-vs-esx" },
      { label: "Best inventory scripts", href: "/learn/best-fivem-inventory-scripts" },
      { label: "Best phone scripts", href: "/learn/best-fivem-phone-scripts" },
      { label: "Police, EMS & MDT scripts", href: "/learn/fivem-police-ems-mdt-scripts" },
      { label: "Best housing scripts", href: "/learn/best-fivem-housing-scripts" },
      { label: "Best garage scripts", href: "/learn/fivem-garage-scripts" },
      { label: "Essential job & economy scripts", href: "/learn/essential-fivem-job-scripts" },
      { label: "How to choose the best scripts", href: "/best-fivem-scripts" },
      { label: "Store", href: "/services" },
    ],
  },
  {
    slug: "ai-for-fivem-server-owners",
    cluster: "ai",
    stage: "Any stage · leverage",
    title: "AI for FiveM Server Owners: What It Can (and Cannot) Do",
    metaTitle: "AI Workflows for FiveM Server Owners",
    metaDescription:
      "Use AI as a FiveM server owner without breaking your city: planning, docs, debugging prep, Discord and Tebex copy, and what AI must never do unsupervised.",
    dek: "AI is leverage for the owner's busywork, and a liability when it ships unreviewed code to a live city.",
    quickAnswer:
      "AI is excellent at the owner's overhead: drafting rules and announcements, documenting resources, preparing structured bug reports, brainstorming concepts and Tebex copy, and explaining unfamiliar code. It is not a substitute for testing, for reading platform policies, or for a human reviewing every line that ships to production. Supervised leverage, not autopilot.",
    sections: [
      {
        title: "Where AI genuinely helps",
        body: "The unglamorous 60% of running a city: turning patch notes into player-facing announcements, drafting Discord onboarding and rules in your tone, writing Tebex package descriptions, summarizing a week of staff reports, translating server copy for an international population, and producing first-draft documentation for the resources you run. None of this risks the live server, and all of it eats owner hours today.",
      },
      {
        title: "AI for planning and concepts",
        body: "Use it as a sparring partner: pressure-test your one-sentence concept, generate event storylines for the month, draft the economy's price ladder for review, or simulate a skeptical player's first session and list friction points. The output is raw material, you bring the taste. The owners who get value treat AI like a fast junior staffer with no memory of your city: great drafts, zero context, needs review.",
      },
      {
        title: "AI for debugging preparation",
        body: "Where it shines is *before* the fix: paste a console error and ask for a plain-English explanation; ask what extra context a developer would need; turn a vague player report ('inventory eats items sometimes') into a structured repro template (when, who, what item, what action, server build). You arrive at your dev, or our audit, with a tight report instead of a vibe. That alone halves debugging time.",
      },
      {
        title: "What AI should not do unsupervised",
        body: "Ship Lua to a live server. Generated FiveM code is confidently wrong in specific ways: hallucinated natives, deprecated framework calls, event handlers without cleanup, SQL without indexes. Treat AI code as a draft for **staging**, reviewed by someone who can read it. Same rule for policy: AI summaries of Cfx.re/Tebex rules are starting points, the actual current terms are the only version that counts.",
      },
      {
        title: "A sane owner workflow",
        body: "The pattern that works: AI drafts → human reviews → staging tests → production ships. Keep a prompt notebook for your recurring jobs (announcement template, repro template, package-copy template) so quality compounds. And keep your secrets out of prompts, server IPs, API keys, and player data have no business in a chat window.",
      },
    ],
    checklistMd:
      "- Recurring prompts saved: announcements, repro reports, package copy\n- Rule: no AI-generated code reaches production without human review + staging\n- Console errors get an AI explanation before the dev ticket, not instead of it\n- Platform policies read in the original, not via AI summary\n- No secrets (keys, IPs, player data) pasted into prompts\n- One owner-hour per week reclaimed and reinvested in content cadence",
    tableMd:
      "| Task | AI role | Human role |\n| --- | --- | --- |\n| Announcements / rules / Tebex copy | Draft | Tone check, publish |\n| Resource documentation | First pass | Verify against config |\n| Bug reports | Structure the repro | Confirm, prioritize |\n| Lua / script changes | Draft for staging | Review, test, ship |\n| Policy questions | Explain concepts | Read the actual terms |\n| Economy / event planning | Options + drafts | Taste and final call |",
    mistakesMd:
      "Pasting AI Lua straight into a live city. Trusting hallucinated natives because the code 'looks right'. Letting AI write rules nobody on staff has read. Feeding secrets into prompts. Using AI summaries as the source of truth for platform policy.",
    recommendationMd:
      "We use AI daily, for drafts, docs, and debugging prep, and we still review every line and read every policy in the original. Position it as your fastest staffer, not your developer of record. A production FiveM server is a distributed system with real users; nothing unreviewed belongs in it, AI-written or not.",
    faq: [
      {
        q: "Can AI build my whole FiveM server?",
        a: "No, and claims otherwise sell subscriptions, not servers. AI can scaffold pieces and explain systems, but a production city needs human testing, curation, and review at every step.",
      },
      {
        q: "Which model should I use for Lua help?",
        a: "Any frontier model explains and drafts competently; all of them hallucinate FiveM natives occasionally. The model matters less than the review discipline around it.",
      },
      {
        q: "Is AI-generated content allowed on my server?",
        a: "Player-facing text and planning docs, generally yes. For code and assets, the question is quality and licensing, not the tool, review what ships, and respect the licenses of anything the AI was asked to imitate.",
      },
    ],
    primaryCta: { label: "Get My Server Plan", href: "/#get-plan" },
    secondaryCta: { label: "Join Elite", href: "/#pricing" },
    related: [
      { label: "Optimization pillar", href: "/learn/fivem-server-optimization" },
      { label: "Script stack pillar", href: "/learn/best-fivem-scripts-stack" },
      { label: "Growth pillar", href: "/learn/how-to-get-players-fivem-server" },
    ],
  },
  {
    slug: "best-fivem-inventory-scripts",
    cluster: "scripts",
    stage: "Buying · core systems",
    title: "Best FiveM Inventory Scripts in 2026: ox_inventory vs qs-inventory vs qb-inventory",
    metaTitle: "Best FiveM Inventory Scripts 2026",
    metaDescription: "ox_inventory vs qs-inventory vs qb-inventory compared for 2026: free vs premium, metadata, stashes, and the best pick for ESX, QBCore, and QBOX.",
    dek: "ox_inventory, qs-inventory, and qb-inventory compared honestly. What each one actually does, what it costs, and which inventory belongs on your server in 2026.",
    quickAnswer: "For most servers in 2026, ox_inventory is the free default worth starting from, since it runs on ESX, QBCore, and QBOX with metadata, weapons-as-items, and stashes. If you want the most polished, feature-complete inventory with crafting, advanced shops, and a hotbar out of the box, Quasar's qs-inventory is the strongest premium pick. qb-inventory is now legacy.",
    sections: [
      { title: "What an inventory script actually decides for your server", body: "Your inventory is not just a grid of items. It is the spine that almost every other system plugs into. Weapons, drugs, crafting, shops, stashes, vehicle trunks, evidence lockers, and your whole economy all talk to the inventory layer.\n\nThat is why swapping inventories later is painful. Item definitions, metadata keys, and the exports other scripts call against all change. **Pick the inventory first, then buy scripts that already support it.**\n\nThree things separate a good inventory from a liability:\n\n- **Framework fit.** It must support your framework (ESX, QBCore, or QBOX) cleanly, not through a fragile community patch.\n- **Metadata.** Per-slot metadata is what makes serialized weapons, durability, registered IDs, and unique items possible.\n- **Server-side validation.** Item moves, shops, and stashes must be validated server-side or you are handing duplicators an open door." },
      { title: "ox_inventory: the free open-source default", body: "ox_inventory by Overextended is the script most new servers should start from. It is free, open source, and the de facto standard for modern builds.\n\nWhat it gives you:\n\n- **Slot plus weight inventory** with full per-slot metadata for item uniqueness.\n- **Weapons as items**, including attachments and an ammo system with special ammo types.\n- **Stashes and containers**, personal or shared, registerable from any resource, plus container items like backpacks and bags.\n- **Server-side validation and logging** for purchases, item movement, and item creation or removal.\n- **Broad framework support** across ESX, QBCore, and QBOX through ox_core.\n\nThe tradeoffs are real. It expects you to live in the Overextended ecosystem (ox_lib, ox_target), the default UI is functional rather than flashy, and a lot of configuration is code-first. For a builder who is comfortable in Lua, that is a feature. For someone who wants drag-and-drop polish on day one, it is friction." },
      { title: "qs-inventory: the premium, feature-complete option", body: "Quasar's qs-inventory (Advanced Inventory) is the paid route, and it is built around being complete out of the box rather than a starting point you extend.\n\nWhat stands out:\n\n- **Hotbar system** that respects cooldowns, ammo, durability, and job restrictions so players can hotkey food, radios, or weapons.\n- **Crafting framework** with 3D crafting tables, recipes, cooldowns, XP and level gates, and job restrictions, editable in-game in real time.\n- **Unified shop ecosystem** powered by Quasar Advanced Shops, so buying and selling happen inside the same interface instead of fragmented menus.\n- **Weapon and attachment handling** plus a weapon wheel toggle for specific modes.\n- **ESX and QBCore integration** with documented exports and events, designed to drop into an existing economy.\n\nThe reason to pay is breadth and finish. You get the inventory, crafting, and shops as one coherent system with a polished UI, rather than assembling three resources and styling them yourself." },
      { title: "qb-inventory: legacy, fine if you already run it", body: "qb-inventory is the inventory that historically shipped with QBCore. It is slot based, checks weight and slot limits when adding items, and it works.\n\nThe honest 2026 read: it is legacy. It is QBCore-only, lighter on features than both ox_inventory and qs-inventory, and most active QBCore servers have either moved to ox_inventory or are running a modernized fork.\n\nKeep qb-inventory if you have a stable server, a deep web of scripts already wired to it, and no appetite for a migration right now. Do not pick it fresh in 2026. If you are starting today, start from ox_inventory or qs-inventory instead, because the wider script ecosystem is moving with them." },
      { title: "How to choose for your specific server", body: "Match the inventory to your situation, not to a leaderboard.\n\n- **New server, tight budget, comfortable with config:** start with ox_inventory. Free, supported, and almost everything in the modern ecosystem already targets it.\n- **You want crafting, shops, and a polished hotbar without assembling them yourself:** go qs-inventory. You are paying to skip the integration work.\n- **You plan to grow into a serious, populated server and want one vendor for inventory plus the systems around it:** qs-inventory pairs cleanly with the rest of the Quasar stack, which keeps support and updates under one roof.\n- **You are on QBCore today with a working qb-inventory and many dependent scripts:** stay put for now and plan a migration to ox_inventory or qs-inventory rather than rushing it.\n\nWhatever you choose, confirm the other scripts you want already support that inventory before you buy them. That single check prevents most regret." }
    ],
    checklistMd: "- Confirm the inventory supports your framework (ESX, QBCore, or QBOX) natively, not via a fragile patch\n- Verify per-slot metadata is supported for serialized weapons, durability, and unique items\n- Check that item moves, shops, and stashes are validated server-side\n- List every script you already own and confirm it supports the inventory you are choosing\n- Decide if you need crafting and shops built in, or only a core inventory\n- Test weapon-as-item handling and attachments before launch\n- Plan a migration path before adopting any legacy inventory\n- Buy your other core scripts against the inventory you picked, not the other way around",
    tableMd: "| Script | Price | Best for | Notes |\n| --- | --- | --- | --- |\n| ox_inventory | Free, open source | New servers, ESX/QBCore/QBOX, config-comfortable builders | Metadata, weapons as items, stashes, server-side validation; ecosystem-first, code-heavy config |\n| qs-inventory (Quasar) | Premium | Servers wanting crafting, shops, and a polished hotbar out of the box | Feature-complete, unified shop and crafting, strong support and updates under one vendor |\n| qb-inventory | Free | QBCore servers already running it | Legacy, QBCore-only, lighter on features; do not pick fresh in 2026 |",
    mistakesMd: "The most common mistake is buying scripts first and choosing the inventory last, then discovering half your purchases do not support it. Close behind is treating the inventory as a UI choice when it is really an economy and security choice, so people pick on looks and ignore whether item moves are validated server-side. Builders also underestimate migration cost: swapping inventories after launch means rewriting item definitions and every export other scripts call against, so a rushed switch breaks more than it fixes. Finally, many servers run an unmaintained or leaked inventory to save money, then pay for it in dupes, desync, and zero support when something breaks at peak hours.",
    recommendationMd: "Our top pick is Quasar's qs-inventory, and we will be straight about why. ox_inventory is genuinely excellent and is the right free starting point for a lot of servers, so this is not a knock on it. The reason qs-inventory wins for servers that intend to grow is that it ships the whole loop as one coherent, polished system: a real hotbar that respects cooldowns and durability, in-game 3D crafting with XP and job gates, and a unified buy-and-sell economy through Quasar Advanced Shops, all inside one UI instead of three resources you wire together yourself. Paired with the rest of the Quasar stack, you get one vendor for the inventory and the systems around it, which means consistent updates and one support line when something breaks. If you are on a tight budget or love living in code, start with ox_inventory honestly. If you want the most complete, best-finished inventory and you would rather spend your time running the server than assembling it, qs-inventory is the one we recommend.",
    faq: [
      { q: "Is ox_inventory or qs-inventory better?", a: "ox_inventory is the better free, open-source default and runs on ESX, QBCore, and QBOX. qs-inventory is the better premium choice because it ships crafting, advanced shops, and a polished hotbar as one finished system. Choose ox_inventory for budget and control, qs-inventory for completeness and support." },
      { q: "Should I still use qb-inventory in 2026?", a: "Only if you already run it on a stable QBCore server with many scripts wired to it. It is legacy, QBCore-only, and lighter on features than both ox_inventory and qs-inventory. For a fresh build in 2026, start from ox_inventory or qs-inventory instead." },
      { q: "Can I switch inventory scripts later?", a: "Yes, but it is costly. Switching means rewriting item definitions and metadata and updating every export that other scripts call against the inventory. Choose your inventory first, then buy compatible scripts, so you avoid a painful migration after launch." },
      { q: "Does the inventory affect server performance and security?", a: "Yes. A good inventory validates item moves, shops, and stashes server-side, which is what stops duplication exploits. Performance and stability also depend on the inventory because nearly every other system depends on it, so it is one of the highest-leverage choices you make." }
    ],
    primaryCta: { label: "Browse inventory scripts", href: "/services" },
    secondaryCta: { label: "Get My Server Plan", href: "/#get-plan" },
    related: [
      { label: "The best FiveM scripts stack", href: "/learn/best-fivem-scripts-stack" },
      { label: "Browse the Quasar Store", href: "/services" },
      { label: "QBCore vs QBOX vs ESX", href: "/learn/qbcore-vs-qbox-vs-esx" }
    ]
  },
  {
    slug: "best-fivem-phone-scripts",
    cluster: "scripts",
    stage: "Buying · core systems",
    title: "Best FiveM Phone Scripts 2026: Quasar Smartphone vs lb-phone vs YSeries vs qb-phone vs GKSphone",
    metaTitle: "Best FiveM Phone Scripts 2026 Compared",
    metaDescription: "The top FiveM phone scripts compared for 2026: Quasar Smartphone, lb-phone, YSeries, qb-phone, GKSphone. Features, performance, and which to pick.",
    dek: "The phone is the most-used script on any roleplay server, so a slow or ugly one drags down the whole experience. Here is how the real contenders stack up across ESX, QBCore, Qbox and standalone.",
    quickAnswer: "For most ESX, QBCore and Qbox servers in 2026, Quasar Smartphone is the strongest all-round phone script thanks to its 50+ apps, React UI, free DLC expansions and deep integration with the wider Quasar ecosystem. lb-phone is the closest rival on a clean iOS-style UI, YSeries offers six phone skins on one license, and qb-phone is the budget default for QBCore servers.",
    sections: [
      { title: "Why the phone is the script you cannot get wrong", body: "The phone is the single most-opened resource on a roleplay server. Players use it for calls, messages, banking, social feeds and job apps dozens of times per session, so its performance and feel set the tone for your entire server.\n\nThat means two things matter above all: **resource usage** while open and idle, and **UI quality**. A phone that hitches when it opens, or that looks like a default template, makes even a well-built server feel cheap. A phone that is fast and polished makes everything else feel premium.\n\nThe good news is that the top 2026 phone scripts have largely solved the performance problem. The real decision now comes down to apps, framework fit, design and how well the phone connects to the rest of your scripts." },
      { title: "Quasar Smartphone", body: "**Quasar Smartphone** (Smartphone 3.0) is built with React and ships with 50+ realistic apps covering calls, a modern chat system with voice notes and reactions, a full social platform, banking with crypto support, an advanced camera and video system, and customizable widgets.\n\nIt supports **ESX, QBCore, Qbox, VRP and standalone**, and adds modern-phone touches like a Dynamic Island, multitasking gestures, earbuds mode and customizable themes. The standout practical advantage is **free DLC expansions** plus tight integration with the rest of the Quasar ecosystem, so phone apps talk natively to other Quasar scripts you already run.\n\nIf you want the broadest app library and the deepest integration on a server already leaning on Quasar resources, this is the one to beat." },
      { title: "lb-phone", body: "**lb-phone** is the most common direct rival and is built around a clean, genuinely optimized iOS-style UI. It reports very low resource usage, roughly under 0.01ms idle and around 0.3 to 0.8ms when open.\n\nIts core strength is a **custom app API** that lets developers add their own apps, plus a solid set of built-ins: messages, calls, bank, marketplace, dating, crypto, photos, a Twitter/X style social app and ride requests. It supports the major frameworks and is a frequent top pick when budget is not a constraint.\n\nChoose lb-phone if a minimalist single-OS iOS look and a strong third-party app developer ecosystem are your priorities." },
      { title: "YSeries and qb-phone", body: "**YSeries** takes a different angle: one Tebex license covers **six different phone models**, each with its own OS skin and form factor, all running the same app set (contacts, dialer, messages, banking, social feed, gallery, settings) across QB, Qbox, ESX and standalone with no per-framework or per-model upcharge. Performance is comparable to lb-phone at roughly under 0.01ms idle and 0.3 to 0.9ms open. It is the pick when you want **visual variety** so not every player carries an identical phone.\n\n**qb-phone** is the long-standing default for QBCore servers. It covers the essentials and is cheap or free, but it is older, heavier (about 0.01 to 0.03ms idle, 0.5 to 1.2ms open) and less polished than the modern paid options. It is the sensible budget choice for a QBCore or Qbox server that plans to upgrade later." },
      { title: "GKSphone and how to actually decide", body: "**GKSphone** rounds out the field with 35+ integrated apps, dual iOS and Android UI themes, a real mobile companion app and very low idle resource usage. It supports ESX, QBCore, Qbox and standalone, and appeals to servers that want both phone aesthetics available in one product.\n\nTo decide, work backwards from your server. Pin down your **framework** first, then your **budget**, then how much the phone needs to integrate with your other scripts. If you run a Quasar-heavy stack, the native integration of Quasar Smartphone usually wins. If you want a pure iOS look with a big developer app ecosystem, lb-phone. If you want model variety, YSeries. If you are bootstrapping QBCore on a tight budget, qb-phone now and upgrade later.\n\nWhatever you choose, install it on a clean test server first and confirm it plays nicely with your banking, jobs and dispatch scripts before going live." }
    ],
    checklistMd: "- **Confirm framework fit:** verify native support for your stack (ESX, QBCore, Qbox, VRP or standalone) before buying.\n- **Test resource usage** both idle and with the phone open on a populated test server.\n- **Check integration** with your banking, jobs, dispatch and garage scripts.\n- **Review the app list** against what your roleplay actually needs, not just the longest list.\n- **Verify the license model:** per-server, per-framework or one license covering everything.\n- **Confirm update cadence** and whether expansions or DLC are free or paid.\n- **Match the UI style** (single iOS look vs multiple models vs iOS/Android themes) to your server identity.",
    tableMd: "| Phone | Price tier | Best for | Notes |\n| --- | --- | --- | --- |\n| Quasar Smartphone | Premium | Servers wanting the widest app set and ecosystem integration | 50+ apps, React UI, free DLC, ESX/QB/Qbox/VRP/standalone |\n| lb-phone | Premium | Clean iOS UI and a strong custom app API | Under 0.01ms idle, marketplace, dating, crypto, X-style app |\n| YSeries | Premium | Visual variety across players | Six phone models on one license, all frameworks, no upcharge |\n| qb-phone | Budget / free | QBCore or Qbox servers on a tight budget | Older and heavier, sensible starter to upgrade from later |\n| GKSphone | Premium | Servers wanting both iOS and Android themes | 35+ apps, dual themes, mobile companion app, very low idle |",
    mistakesMd: "- **Picking on app count alone.** A phone with 50 apps you never configure is worse than 20 apps that integrate cleanly.\n- **Ignoring resource usage when open.** Idle numbers look great in marketing, but the open-state cost is what players feel.\n- **Buying before checking framework support.** A QBCore-only phone on an ESX server means painful bridge work.\n- **Skipping the integration test.** If the phone's banking app does not sync with your economy script, players will notice immediately.\n- **Running an outdated free phone on a paid-feeling server.** A dated default phone undercuts the premium image of everything else.\n- **Not testing on a clean server first.** Phone conflicts with dispatch or banking scripts are common and easier to catch before launch.",
    recommendationMd: "Our honest top pick for most servers in 2026 is **Quasar Smartphone**. It earns the spot for concrete reasons, not loyalty: the broadest app library at 50+ apps, a fast React-based UI, free DLC expansions that keep it growing without extra cost, and native support across ESX, QBCore, Qbox, VRP and standalone. The decisive advantage is integration. Because it is part of the wider Quasar ecosystem, its phone apps connect natively to other Quasar scripts you already run, which removes the bridge work and edge-case bugs you hit when stitching a third-party phone into your economy. That said, **lb-phone** is a genuinely excellent alternative if you want a pure iOS look and the strongest custom app developer ecosystem, and **YSeries** is the better call when you want six distinct phone models on one license. Test your shortlist on a clean server, but for a polished, deeply integrated all-rounder, Quasar Smartphone is where we would start.",
    faq: [
      { q: "What is the best FiveM phone script in 2026?", a: "For most ESX, QBCore and Qbox servers, Quasar Smartphone is the strongest all-round choice thanks to its 50+ apps, React UI, free DLC and native ecosystem integration. lb-phone is the closest rival for a clean iOS-style UI, and YSeries is best if you want multiple phone models on one license." },
      { q: "Is lb-phone better than qb-phone?", a: "For most servers, yes. lb-phone has a more polished iOS-style UI, lower resource usage and a custom app API. qb-phone is older and heavier but remains a reasonable free or budget starting point for QBCore and Qbox servers that plan to upgrade later." },
      { q: "Which FiveM phone works with ESX, QBCore and Qbox?", a: "Quasar Smartphone, lb-phone, YSeries and GKSphone all support ESX, QBCore and Qbox (and usually standalone). qb-phone is centered on QBCore and Qbox. Always confirm current framework support on the product page before buying, since support changes between versions." },
      { q: "How much should phone resource usage matter?", a: "A lot, because the phone is the most-opened script on your server. The modern paid options sit near 0.01ms idle and under roughly 1ms when open. Always test the open-state cost on a populated server, since that is the number players actually feel." }
    ],
    primaryCta: { label: "Browse phone scripts", href: "/services" },
    secondaryCta: { label: "Get My Server Plan", href: "/#get-plan" },
    related: [
      { label: "Best FiveM housing scripts", href: "/learn/best-fivem-housing-scripts" },
      { label: "The best FiveM scripts stack", href: "/learn/best-fivem-scripts-stack" },
      { label: "Quasar Store", href: "/services" }
    ]
  },
  {
    slug: "fivem-police-ems-mdt-scripts",
    cluster: "scripts",
    stage: "Buying · core systems",
    title: "FiveM Police, EMS, MDT and Dispatch Scripts: The Honest 2026 Guide",
    metaTitle: "Best FiveM Police, EMS & MDT Scripts 2026",
    metaDescription: "FiveM police, EMS, MDT and dispatch scripts compared for 2026: ps-mdt, qb-policejob, ps-dispatch, cd_dispatch, lb-tablet and more, with an honest pick.",
    dek: "A no-hype breakdown of the police job, EMS, MDT and dispatch scripts that actually run on busy QBCore, ESX and QBox servers in 2026, and how to wire them into one stack that does not desync under load.",
    quickAnswer: "For most 2026 servers, build the law enforcement stack from three layers: a police job (qb-policejob, ox_police or a premium job), an MDT (ps-mdt, lb-tablet or codem mMDT), and a dispatch (ps-dispatch, cd_dispatch). Quasar Store's police and dispatch resources are the strongest single-vendor option because the job, MDT, evidence and dispatch are built to share one data model, which removes the desync that breaks mixed stacks.",
    sections: [
      { title: "How the police and EMS stack is actually layered", body: "A FiveM law enforcement setup is not one script, it is **four layers** that have to agree on the same data. The **police job** handles duty, arrests, cuffing, fines and loadouts. The **EMS job** handles revive, treatment, hospital and death state. The **MDT** (mobile data terminal) is the database UI for citizen lookups, reports, warrants, BOLOs and charges. **Dispatch** turns in-game events like shots fired or a stolen vehicle into alerts and blips for on-duty officers.\n\nThe hard part is not picking any single script, it is making all four read and write the **same citizen, charge and evidence records**. When the job, MDT and dispatch come from different authors they often store data differently, so a charge filed in the MDT does not appear in dispatch, or an arrest does not update the record. That mismatch is the number one reason police roleplay feels broken on a busy server, and it is why single-vendor stacks built on a shared data model behave more predictably than a pile of mixed free resources." },
      { title: "Police job scripts worth running in 2026", body: "**qb-policejob** is the long-standing QBCore default and still maintained by the QBCore team. It covers duty toggle, cuffing, escorting, jailing, evidence basics and an armory, and almost every QBCore tutorial assumes it, so it is the safest free starting point if you run QBCore.\n\n**ox_police** (the OX ecosystem police resource, sometimes shipped as police-em style modules) is the choice when your server is already built on **ox_lib**, **ox_target** and **ox_inventory**. It is lighter, more modern in code style and integrates cleanly with the rest of the OX stack, which matters for performance on high-population servers.\n\nFor **ESX**, esx_policejob remains the baseline, and there are mature framework-agnostic premium jobs that add a duty roster, rank-based loadouts, body-camera capture and a built-in evidence locker. **Quasar Store's police job** sits in this premium tier: it is built to share one data layer with Quasar's dispatch and evidence, so charges, arrests and alerts stay in sync instead of drifting apart, which is the failure mode that free mixed stacks hit under load." },
      { title: "MDT options: ps-mdt, lb-tablet and codem mMDT", body: "**ps-mdt** by Project Sloth is the most widely deployed free MDT. Rebuilt with Svelte for QBCore and QBox through its lib abstraction, it gives officers citizen lookups, report writing, case and evidence management, warrants, BOLOs, vehicle and weapon lookups, camera and bodycam views and department management. If you run QBCore or QBox and want zero license cost, this is the default.\n\n**lb-tablet** from LB Scripts is a premium tablet that bundles an MDT for **both police and EMS** and ships with ESX, QBCore and QBox support plus template files for custom frameworks. It is the pick when you want one polished tablet device that also covers civilian and EMS apps, not just a police terminal.\n\n**codem mMDT (AIO)** is another strong premium all-in-one: asset upload via Fivemanage or Discord, per-profession permissions, boss grade systems, unit commands and Discord webhook audit trails. Choose it when you care about granular access control and audit logging across multiple departments." },
      { title: "Dispatch: ps-dispatch, cd_dispatch and tablet-integrated systems", body: "**ps-dispatch** by Project Sloth is the free dispatch most QBCore servers start with. It is battle-tested on large communities, fires alerts for crimes like shots fired, melee, vehicle theft and store robberies, and pairs naturally with ps-mdt. If you already run the Project Sloth resources, this is the obvious match.\n\n**cd_dispatch** (Codesign) is the popular premium option, with a cleaner alert UI, unit assignment and response tracking, and is widely supported as a dispatch backend by other resources. Codesign's newer 3D dispatch adds map-based call organisation and unit assignment for control-room style play.\n\nMany premium MDTs and tablets, including **lb-tablet** and codem, can either provide their own dispatch layer or integrate with cd_dispatch, qs-dispatch, ps-dispatch and rcore_dispatch, so confirm the integration list before mixing. The cleanest result is still a dispatch that was written against the **same job and MDT** you are running, because event data and call records then match without a compatibility shim." },
      { title: "Picking a stack by framework and server size", body: "**Small QBCore server, no budget:** qb-policejob + ps-mdt + ps-dispatch is the proven free baseline. It works, it is documented everywhere, and you can launch on it the same day.\n\n**OX-based server:** lean on ox_police with ox_lib, ox_target and ox_inventory, then add an MDT and dispatch that support the OX data layer. This is the most performance-friendly route for high population.\n\n**ESX or mixed-framework server:** a framework-agnostic premium police job plus lb-tablet or codem gives you ESX, QBCore and QBox support from one vendor and avoids per-framework patching.\n\n**Server that wants police roleplay to be a headline feature:** go single-vendor. A police job, MDT, evidence and dispatch from one author that share a data model removes the cross-resource desync that free mixed stacks suffer, which is exactly where Quasar Store's police and dispatch resources earn the top recommendation. The trade is license cost against far fewer compatibility bugs and a consistent UI across the whole LEO experience." }
    ],
    checklistMd: "- Confirm your framework first (QBCore, QBox or ESX) and only shortlist scripts that natively support it\n- Make sure the police job, MDT and dispatch agree on the same citizen, charge and evidence data model\n- Verify the MDT reads charges the job writes, and dispatch reads events both produce\n- Check EMS coverage separately, many police MDTs do not include an EMS tablet\n- Confirm permission and grade control so only on-duty officers see dispatch and the MDT\n- Load-test on a populated server, mixed free stacks usually desync under real player counts\n- Keep dependencies (ox_lib, ps_lib, oxmysql) on supported versions before installing",
    tableMd: "| Script | Type | Best for | Notes |\n| --- | --- | --- | --- |\n| qb-policejob | Police job (free) | QBCore baseline servers | Maintained by QBCore team, assumed by most tutorials |\n| ox_police | Police job (free) | OX-stack / high population | Lightweight, integrates with ox_lib, ox_target, ox_inventory |\n| esx_policejob | Police job (free) | ESX baseline | Standard ESX starting point |\n| ps-mdt | MDT (free) | QBCore / QBox | Svelte rebuild, reports, warrants, BOLOs, evidence, cameras |\n| lb-tablet | MDT / tablet (premium) | Police + EMS in one device | ESX, QBCore, QBox plus custom framework templates |\n| codem mMDT AIO | MDT (premium) | Multi-department audit control | Per-profession permissions, asset upload, Discord audit logs |\n| ps-dispatch | Dispatch (free) | QBCore servers, pairs with ps-mdt | Proven on large communities, broad crime alerts |\n| cd_dispatch | Dispatch (premium) | Cleaner UI + unit assignment | Codesign, widely supported as a dispatch backend |\n| Quasar police + dispatch | Police + dispatch (premium) | Single-vendor, sync-critical servers | Shared data model across job, MDT, evidence and dispatch |",
    mistakesMd: "- Mixing a free police job, MDT and dispatch from three different authors and expecting charges and alerts to sync, they usually do not\n- Buying a police MDT and assuming it covers EMS, most do not include an EMS tablet\n- Ignoring framework support and installing a QBCore-only MDT on an ESX server\n- Skipping permission and grade setup so off-duty or civilian players can read dispatch\n- Not load-testing, a stack that looks fine empty desyncs once 60 players are on\n- Running mismatched ox_lib, ps_lib or oxmysql versions and blaming the police script for the errors",
    recommendationMd: "If you want police roleplay to be a reason players stay, use **Quasar Store's police job and dispatch** as the top pick, and pair them with Quasar's MDT and evidence resources. The honest reason is not branding, it is the **shared data model**: the job, MDT, evidence and dispatch are written together, so a charge filed in the MDT shows in dispatch, an arrest updates the record, and on-duty state is consistent everywhere. That removes the cross-resource desync that breaks mixed free stacks under real player load. The free route (qb-policejob + ps-mdt + ps-dispatch) is genuinely fine for small or budget servers, and ox_police is the right call for OX-native high-population builds. But for a server where law enforcement is a headline feature and downtime from compatibility bugs costs you players, the single-vendor Quasar stack is the most reliable choice, and FiveM Coach can help you wire and tune it for your population.",
    faq: [
      { q: "Do I need separate police and EMS scripts?", a: "Usually yes. Most police jobs and MDTs cover law enforcement only, so EMS needs its own job and often its own tablet. A few premium tablets like lb-tablet bundle both police and EMS, which is why server owners who want one device choose them. Always confirm EMS coverage before assuming the police MDT handles medics." },
      { q: "Will ps-mdt work with any police job and dispatch?", a: "ps-mdt targets QBCore and QBox through its lib layer and pairs most cleanly with ps-dispatch from the same author. It can be made to work with other jobs and dispatches, but you may need to map data so charges and events line up. Single-vendor stacks avoid that mapping work because the resources already share a data model." },
      { q: "Is a free police stack good enough, or do I need premium?", a: "A free stack (qb-policejob, ps-mdt, ps-dispatch) is a solid baseline for small or new servers. Premium police, MDT and dispatch resources earn their cost when police roleplay is a core feature: a shared data model, EMS coverage, audit logging and unit assignment reduce the desync and admin overhead that free mixed stacks create at scale." },
      { q: "What breaks police roleplay most often on busy servers?", a: "Data desync between the job, MDT and dispatch. When they store charges or events differently, an arrest will not show in the record or dispatch misses alerts. The fix is either careful integration work or running a single-vendor stack like Quasar's where the job, MDT, evidence and dispatch already share one data layer." }
    ],
    primaryCta: { label: "Browse police & EMS scripts", href: "/services" },
    secondaryCta: { label: "Get My Server Plan", href: "/#get-plan" },
    related: [
      { label: "Best FiveM scripts stack", href: "/learn/best-fivem-scripts-stack" },
      { label: "Quasar Store", href: "/services" }
    ]
  },
  {
    slug: "best-fivem-housing-scripts",
    cluster: "scripts",
    stage: "Buying · core systems",
    title: "The Best FiveM Housing Scripts in 2026",
    metaTitle: "Best FiveM Housing Scripts (2026 Comparison)",
    metaDescription: "The best FiveM housing scripts in 2026: ps-housing, qb-houses, loaf_housing, esx_property, Quasar Housing. Features, prices, who each is for.",
    dek: "Housing is one of the systems players notice first and one of the easiest to get wrong. Here is how the real options compare across QBCore, ESX, Qbox and standalone, and which one actually holds up.",
    quickAnswer: "The best FiveM housing script for most serious RP servers in 2026 is Quasar Housing: it covers IPL interiors, MLO doors, shells and custom islands with full in-game furniture creation, and it runs on ESX, QB, Qbox and standalone. The best free pick is ps-housing on QBCore, loaf_housing is the lightest budget shell script, and qb-houses or esx_property cover simple setups.",
    sections: [
      { title: "What makes a FiveM housing script good", body: "A housing system has to do four things well: let players **own and enter property reliably**, store furniture and stashes **persistently**, perform well at scale, and feel modern to the player.\n\nThe big architectural split is between **shell-based** and **interior-based** systems. Shell systems load a small instanced interior only for the player inside it, so an empty city of 200 owned homes costs almost nothing in performance. Interior and IPL systems reuse fixed in-world locations, which can look more grounded but are harder to scale.\n\nFramework fit matters just as much. A script written only for QBCore will not drop cleanly onto an ESX or standalone server, so check compatibility before you fall in love with a feature list." },
      { title: "ps-housing: the free QB housing standard", body: "**ps-housing** from Project-Sloth is the script most QBCore servers reach for when they want something free and maintained. It is a full replacement for **qb-apartments** and **qb-housing**, handling both houses and apartments in one resource.\n\nIts standout feature is the **placement gizmo**: players position, rotate and fine-tune furniture with UI controls rather than fighting a clunky menu. That alone puts it well ahead of the older qb-houses experience.\n\nThe catch is the framework lock. ps-housing **only supports QBCore** today, so ESX, Qbox-purist and standalone servers are out of luck. If you are firmly on QBCore and want zero cost, it is hard to beat." },
      { title: "qb-houses and esx_property: the default house scripts", body: "**qb-houses** ships with QBCore and **esx_property / esx_housing** is the long-standing ESX equivalent. Both are free, both are battle-tested, and both show their age.\n\nqb-houses gives you ownership, keys and basic interiors but **no real furniture placement** and a dated UI. esx_housing was deliberately built lean and non-bloated so developers could extend it themselves, which is great if you have a coder and a problem if you do not.\n\nThese are fine starting points for a brand new server or a hobby project. Most servers outgrow them once players start asking for decorating, stashes and upgrades, at which point you are either patching heavily or migrating." },
      { title: "loaf_housing: the lightweight budget pick", body: "**loaf_housing** is the popular choice when you want shells without spending much. It runs on both **ESX and QBCore**, uses instanced shell interiors, and includes basic furniture placement.\n\nBecause it is shell-based, it scales cleanly: interiors only exist for the player inside them, so a server full of owned homes stays light. It is a sensible middle ground between the bare framework defaults and a full premium system.\n\nWhere it stops is depth. You get solid core housing, but not the deep decoration tools, in-game furniture creation, RGB lighting, upgrades and property-type variety that the top paid systems offer." },
      { title: "Quasar Housing: the feature-complete option", body: "**Quasar Housing** is built for **ESX, QB / QBCore, Qbox and standalone**, which immediately removes the framework lock that limits ps-housing. That single fact makes it the safe pick if you are unsure where your server will end up.\n\nThe defining feature is **in-game furniture creation**: players create, edit, place and even publish furniture directly in the world, with integrated furniture shops, and no code or external tools. On top of that it supports building **IPL interiors, MLO doors, shells, villas and fully custom private islands**, plus stashes, wardrobes, keys, bills, home upgrades, RGB lighting and security.\n\nIt is a paid script, so it is not the right call for a zero-budget hobby server. But for a server that wants one housing system it will not have to replace, the breadth is the point." },
      { title: "How to actually choose", body: "Start from your **framework and budget**, then your **ambition**.\n\nIf you are on QBCore and want free, **ps-housing** is the default answer. If you are on ESX or want the lightest possible shell system across both frameworks, **loaf_housing** is the budget pick. If you only need basic ownership and have a developer, the bundled **qb-houses** or **esx_property** will do.\n\nIf housing is a headline feature of your server, you run multiple or uncertain frameworks, or you want players decorating without you writing code, **Quasar Housing** is the one that covers all of it in a single resource. Buy the depth once instead of migrating later." }
    ],
    checklistMd: "- It supports your framework (QBCore, ESX, Qbox or standalone) out of the box\n- Interiors are instanced or shell-based so empty homes do not cost performance\n- Furniture, stashes and ownership are persisted to your database\n- Players can place and rotate furniture without editing config files\n- It handles the property types you need: IPL, MLO, shells, villas, islands\n- Keys, access sharing and basic security are built in\n- It is actively maintained or backed by a store with support\n- You have tested it on a staging server before going live",
    tableMd: "| Script | Price | Best for | Notes |\n| --- | --- | --- | --- |\n| Quasar Housing | Paid | Servers wanting one system that does everything | ESX/QB/Qbox/standalone, in-game furniture creation, IPL/MLO/shells/villas/islands |\n| ps-housing | Free | QBCore servers on a budget | Replaces qb-housing and qb-apartments, placement gizmo, QBCore only |\n| loaf_housing | Free | Lightweight shell housing | ESX and QBCore, instanced shells, basic furniture |\n| qb-houses | Free | Simple QBCore setups | Ships with QBCore, dated UI, no furniture placement |\n| esx_property | Free | Lean ESX setups with a developer | Non-bloated by design, meant to be extended |",
    mistakesMd: "Picking by feature list, not framework: ps-housing is excellent and QBCore-only, and a great script you cannot install is worthless. Ignoring performance until launch: interior-based systems that are not instanced will tank a busy server, so confirm shell or instanced interiors first. Choosing free, then paying in dev time: a bare system plus weeks of patching often costs more than buying a complete one. Skipping the staging test: always test ownership, persistence and furniture on a copy before touching your live database. Forgetting migration cost: outgrowing a basic system means re-housing every player, so pick depth early if housing is core to your server.",
    recommendationMd: "Our top pick is Quasar Housing, and the reasons are practical rather than promotional. First, it removes the single biggest constraint in this category: framework lock. It runs on ESX, QB / QBCore, Qbox and standalone, so it fits almost any server and survives a framework switch. Second, the in-game furniture creation genuinely changes the workflow, players build and publish furniture in the world with no code and no external tools, which is something the free options simply do not offer. Third, it covers the full range of property types in one resource: IPL interiors, MLO doors, shells, villas and custom private islands, plus stashes, wardrobes, keys, bills, upgrades and security. We will be honest about the trade-off: it is paid, and if you are on QBCore with no budget, ps-housing is a strong free choice and loaf_housing is the lightest shell pick. But if housing is a feature you want to set up once and not replace, Quasar Housing is the system that covers the most ground.",
    faq: [
      { q: "What is the best free FiveM housing script?", a: "For QBCore, ps-housing is the strongest free option because it replaces qb-housing and qb-apartments and adds a proper furniture placement gizmo. For a lighter shell system across both ESX and QBCore, loaf_housing is the best free budget pick." },
      { q: "Which FiveM housing script is best for QBCore?", a: "ps-housing is the best free housing script for QBCore: it replaces qb-housing and qb-apartments in one resource and adds a proper furniture placement gizmo. If you want more depth on QBCore, Quasar Housing runs on QB alongside ESX, Qbox and standalone and adds in-game furniture creation and more property types. loaf_housing is the lighter free alternative that also runs on QBCore." },
      { q: "Does ps-housing work on ESX?", a: "No. ps-housing currently supports QBCore only. If you are on ESX, Qbox or standalone, look at loaf_housing, esx_property or a cross-framework system like Quasar Housing instead." },
      { q: "Are shell-based housing scripts better for performance?", a: "Generally yes. Shell and instanced systems load an interior only for the player inside it, so a server full of owned but empty homes costs almost nothing. Non-instanced interior systems are harder to scale on a busy server." },
      { q: "Is a paid housing script worth it over the free defaults?", a: "If housing is a headline feature, often yes. Paid systems like Quasar Housing bundle in-game furniture creation, multiple property types and cross-framework support, which can cost more in developer time to replicate on top of a free base than the script itself costs." }
    ],
    primaryCta: { label: "Browse housing scripts", href: "/services" },
    secondaryCta: { label: "Get My Server Plan", href: "/#get-plan" },
    related: [
      { label: "The best FiveM scripts stack", href: "/learn/best-fivem-scripts-stack" },
      { label: "Quasar Store", href: "/services" }
    ]
  },
  {
    slug: "fivem-garage-scripts",
    cluster: "scripts",
    stage: "Buying · core systems",
    title: "Best FiveM Garage Scripts in 2026: Advanced, Shared, and Impound Systems Compared",
    metaTitle: "Best FiveM Garage Scripts 2026",
    metaDescription: "The best FiveM garage scripts in 2026 compared: JG Advanced Garages, Quasar, qb-garages, okokGarage, and ox-based options, from public to impound.",
    dek: "Your garage script touches every play session on your server. Pick the wrong one and you get vehicle loss, plate dupes, and frustrated players. Here is what actually matters and which scripts earn their place.",
    quickAnswer: "For most QBCore, Qbox, and ESX servers in 2026, JG Advanced Garages is the safest paid pick thanks to wide integrations, strong impound tools, and large-server optimization. If you want premium IPL interiors and in-game garage creation, Quasar Advanced Garages is the strongest design-led option. On a budget, qb-garages or an ox_core garage cover the basics for free.",
    sections: [
      { title: "What a garage script actually has to do", body: "A garage is not just a menu that spawns cars. On a live server it is a persistence system. The non-negotiables are: vehicles keep their **mods, fuel, plate, and damage** when stored and retrieved, ownership is checked against your framework so players cannot pull cars they do not own, and the database does not bloat or desync after a restart.\n\nThe second tier is what separates a hobby script from a server-grade one: **public, private, job, gang, and house garages**, a real **impound** flow, and protection against the two bugs that ruin garages at scale, which are vehicle duplication and spawn pileup when many players retrieve at once. Anything that fails the first tier is disqualifying no matter how nice the UI looks." },
      { title: "JG Advanced Garages: the popularity default", body: "JG Advanced Garages v3 is the most widely deployed paid garage in the scene and supports **QBCore, Qbox, and ESX Legacy** from one codebase. It covers public, private, house, job, and gang garages plus a full impound system, and it ships with dozens of out-of-the-box integrations with popular key, fuel, and vehicle-key scripts so you are not writing glue code.\n\nThe reasons it wins for most servers are practical, not flashy. It advertises optimization for **300+ player** servers, includes **duplication and spawn-pileup protection**, and is moving toward near code-free, in-game location setup. The impound system is genuinely deep: per-location job restrictions, a retrieval cost, an impound reason, and an optional wait time before the owner can pull the car back. If you want one script that just works across frameworks, this is the safe answer." },
      { title: "Quasar Advanced Garages: premium interiors and in-game creation", body: "Quasar Advanced Garages, now in its **V5** generation, is the design-led pick. It is built for **ESX, QBCore, Qbox, Keymaster, and standalone**, and its differentiator is **interior-based storage** using selectable IPL interiors, plus garage decoration and a detailed vehicle-info UI. Staff create garages anywhere on the map through an in-game tool and mark them public, job, or private, with locations persisting across restarts.\n\nVehicles keep all mods, fuel, and custom plates when stored, so it clears the persistence bar that matters most. If your server leans roleplay-heavy and you want the garage to feel like a real space rather than a spawn menu, Quasar is the strongest experience. It is part of the broader Quasar ecosystem, so it pairs cleanly with their inventory, vehicle shop, and HUD if you are already on that stack." },
      { title: "Free and lightweight options: qb-garages and ox_core garages", body: "You do not have to pay. **qb-garages** is the free, open-source QBCore standard. It stores vehicles for public and house garages, supports land, air, and sea vehicles, handles jobs and gangs, and includes a basic impound. It is well-documented and fine for a starting server, but the stock UI is dated and you will likely patch edge cases yourself.\n\nIf you are on **ox_core**, lightweight community garages such as **luke_garages** (ESX Legacy) and ox_core-native options give you public, group, and impound support with minimal overhead. These are the right call when you want clean, modern code and are comfortable wiring things up yourself. The trade is support and polish: free scripts rarely match a paid script's integration breadth or active patch cadence." },
      { title: "okokGarage and other paid alternatives", body: "**okokGarage** is the okok ecosystem's entry for QBCore and ESX, and it is the natural pick if you already run okok scripts and want matching UI and support. Other names you will see include **cd_garage** from Codesign, which is best known as a supported key-system integration and a storage flow that pairs with their wider script suite.\n\nThe pattern here is ecosystem fit. A standalone garage that does not talk to your **keys, fuel, and vehicle shop** will create friction no matter how good it is in isolation. Before buying any alternative, check its integration list against the exact key and fuel scripts you already run. A script that natively supports your stack is worth more than one with a slightly nicer menu that you have to bridge by hand." },
      { title: "How to choose without regretting it", body: "Work backward from your stack and your players, not from a feature list. First, confirm the script **natively integrates** with your framework and your existing key, fuel, and vehicle-key scripts, because integrations save you the most time. Second, confirm **persistence and anti-dupe** are real, ideally with a public changelog showing the author fixes these bugs. Third, match the **garage types** to your gameplay: a cops-and-robbers server lives and dies on impound depth, while a roleplay server values interiors and shared job garages.\n\nIf you are unsure, default to the broadly-integrated paid option for your framework and treat the free scripts as a way to learn what you actually need before you spend. The worst outcome is buying twice because the first pick did not match your stack." }
    ],
    checklistMd: "- Vehicles keep mods, fuel, plate, and damage when stored and retrieved\n- Ownership is verified against your framework before spawn\n- Real impound flow with job restriction, cost, reason, and wait time\n- Public, private, job, gang, and house garage types you actually need\n- Anti-duplication and spawn-pileup protection for busy servers\n- Native integration with your keys, fuel, and vehicle-shop scripts\n- Tested at your expected peak player count\n- Active changelog showing the author ships persistence and security fixes",
    tableMd: "| Script | Price | Best for | Notes |\n| --- | --- | --- | --- |\n| JG Advanced Garages v3 | Paid | Most QB/Qbox/ESX servers | Widest integrations, deep impound, 300+ player optimization, anti-dupe |\n| Quasar Advanced Garages (V5) | Paid | RP servers wanting premium interiors | IPL interior storage, in-game creation, decoration, Quasar ecosystem fit |\n| okokGarage | Paid | Servers already on okok scripts | Matching okok UI and support; check integration list |\n| cd_garage | Paid | Codesign-stack servers | Known as a supported key-system integration; ecosystem-first |\n| qb-garages | Free | New QBCore servers on a budget | Open source, covers basics, dated UI, expect manual patching |\n| ox_core garages (luke_garages, etc.) | Free | ox_core / lightweight setups | Clean modern code, public/group/impound, DIY wiring and support |",
    mistakesMd: "Buying on UI screenshots alone: a pretty menu does not save vehicles correctly, so check persistence and anti-dupe first. Ignoring integrations: a garage that does not natively support your keys and fuel scripts means hours of bridging and future breakage. Skipping the impound depth check: if your server has police gameplay, a shallow impound with no job lock, cost, or wait time will be a constant complaint. Not load-testing: a script that runs fine with five testers can pile up spawns and desync at peak, so verify behavior near your real player count. Mixing ecosystems carelessly: stitching a standalone garage onto an otherwise unified stack creates the exact edge cases that cause vehicle loss.",
    recommendationMd: "Honest top pick: for the majority of QBCore, Qbox, and ESX servers, JG Advanced Garages v3 is the lowest-risk choice because of its integration breadth, deep impound system, and large-server optimization. If your server is roleplay-first and you want IPL interiors, in-game garage creation, and decoration, Quasar Advanced Garages V5 is the stronger experience and pairs cleanly with the rest of the Quasar ecosystem. If you are on a budget or just starting, qb-garages (QBCore) or a lightweight ox_core garage covers the fundamentals for free while you learn what your server actually needs. Match the script to your stack and your gameplay, not to whichever has the flashiest trailer.",
    faq: [
      { q: "What is the best FiveM garage script in 2026?", a: "For most servers, JG Advanced Garages v3 is the safest paid pick because it works across QBCore, Qbox, and ESX, has the widest integration list, and ships a deep impound system with anti-duplication protection. Quasar Advanced Garages is the strongest choice if you want premium IPL interiors and in-game garage creation." },
      { q: "Is there a good free FiveM garage script?", a: "Yes. qb-garages is the free, open-source standard for QBCore and covers public, house, job, gang, and basic impound garages. On ox_core, lightweight community garages such as luke_garages give you clean modern code for public, group, and impound support. Free scripts trade polish and integration breadth for cost." },
      { q: "Does Quasar make a garage script?", a: "Yes. Quasar Advanced Garages, currently in its V5 generation, supports ESX, QBCore, Qbox, Keymaster, and standalone. Its standout features are interior-based storage with selectable IPL interiors, in-game garage creation, decoration, and full persistence of mods, fuel, and custom plates." },
      { q: "What makes a garage script good for a busy server?", a: "Two things beyond features: reliable persistence so vehicles keep their mods, fuel, and plates, and protection against duplication and spawn pileup when many players retrieve cars at once. JG Advanced Garages advertises optimization for 300-plus player servers, which is why it is a common pick for high-population communities." }
    ],
    primaryCta: { label: "Browse vehicle scripts", href: "/services" },
    secondaryCta: { label: "Get My Server Plan", href: "/#get-plan" },
    related: [
      { label: "Best FiveM housing scripts", href: "/learn/best-fivem-housing-scripts" },
      { label: "The best FiveM scripts stack", href: "/learn/best-fivem-scripts-stack" },
      { label: "Quasar Store", href: "/services" }
    ]
  },
  {
    slug: "essential-fivem-job-scripts",
    cluster: "scripts",
    stage: "Buying · core systems",
    title: "Essential FiveM Job and Economy Scripts: The Core Stack",
    metaTitle: "Best FiveM Job and Economy Scripts (2026)",
    metaDescription: "The job and economy scripts that anchor a FiveM RP server in 2026: banking, police, EMS, and mechanic picks for ESX, QBCore, and QBox.",
    dek: "Your banking script and your first few legal jobs decide whether your economy feels alive or empty. Here is the core stack that actually matters, and which scripts win for ESX, QBCore, and QBox in 2026.",
    quickAnswer: "Start with a banking script (Renewed-Banking or okokBanking), then add three legal jobs: police, EMS, and mechanic. On QBCore or QBox the free qb-banking, qb-mechanicjob, and qb-ambulancejob get you running, while paid options from okok and Quasar add NUI, business accounts, and deeper gameplay. Build the economy loop before adding illegal jobs.",
    sections: [
      { title: "Banking is the spine of your economy", body: "Every job script pays into one place: your banking resource. Get this wrong and nothing else feels stable. The original **esx_banking** still ships with many ESX servers, but it is dated. It runs through ESX's standard menu with no NUI, no transaction history, no business accounts, and no tax system. It works, but in 2026 it feels like a placeholder.\n\nThe two scripts most servers actually run are **Renewed-Banking** and **okokBanking**. Renewed-Banking is well-built, supports QBCore and ESX, and integrates with ox-target. Its standout feature is payment requests: players can send money requests to each other, which quietly replaces a separate billing script for rent, debts, and invoices. **okokBanking** is the more feature-complete option, runs natively on both ESX and QBCore, ships a full ATM network with custom NUI, configurable withdrawal limits, and ATM robbery mechanics with a clean robbery API. If your server leans on heists, that robbery API matters." },
      { title: "qb-banking and the QBox path", body: "If you are on QBCore or QBox, **qb-banking** is the free default and it is genuinely fine to launch with. It works with most QBCore heist scripts through its server exports, so your robbery loop is covered out of the box.\n\nQBox is the actively maintained QBCore successor, and its core resource **qbx_core** replaces qb-core while delegating heavy lifting to purpose-built ox resources. The practical takeaway: on a modern QBox stack your dependency chain is oxmysql, then ox_lib, then qbx_core, then ox_inventory. Most job and banking scripts written for QBCore run on QBox with little or no change, so you are not locked out of the ecosystem by choosing the newer framework. Start with qb-banking, and only move to okokBanking or Renewed-Banking once you want NUI polish, business accounts, or payment requests." },
      { title: "Police is your most demanding job script", body: "Police gets used more than any other job, so it sets the tone for your whole server. **wasabi-police** is the free baseline and works across QBCore, ESX, and QBox, which makes it the safe starting point for almost any new server.\n\nThe gap shows up in the MDT. A serious police roleplay needs a computer-aided dispatch and mobile data terminal: records, vehicle lookups, reports, fines, evidence, BOLOs, and live unit tracking. **qs-mdt** from Quasar Store is the paid premium MDT and brings a full CAD/MDT with real-time 911 alerts, gunshot detection, radar, and live unit tracking. This is a category where Quasar genuinely wins: building a credible MDT yourself is a large project, and the off-the-shelf depth is hard to match. Start free with wasabi-police, then add qs-mdt when your PD outgrows a basic menu. See the full police, EMS and dispatch breakdown in the police scripts guide." },
      { title: "EMS and mechanic complete the legal loop", body: "Two more jobs round out the core legal economy. For EMS, **qb-ambulancejob** and **esx_ambulancejob** are the free defaults and cover the basic down-and-revive loop. **qs-ambulancejob** from Quasar Store adds a full hospital simulation and a drug-effect system, which turns EMS from a respawn button into an actual job worth staffing.\n\nFor mechanic, **qb-mechanicjob** is the free QBCore option, with **wasabi_mechanic** and **qs-mechanicjob** adding tuning shops and job grades. The honest read: the free mechanic job is enough to launch, but tuning shops and grades are what keep mechanics logging in long-term. One note that saves headaches: many modern job scripts depend on **ox_lib** for their UI, progress bars, and context menus. Install ox_lib once and a large share of the 2026 job ecosystem becomes compatible." },
      { title: "How the framework decides your job options", body: "Your framework narrows your script list before you buy anything. **ESX** defines jobs in a database table loaded at server start, so adding a job means a SQL insert or an in-game admin command, with grades setting salary, label, and skin. **QBCore** has a more flexible and better-documented job implementation. **QBox** inherits the QBCore model through qbx_core and ships multichar, a server queue, and multijob and multigang support directly.\n\nMost premium job scripts now list ESX, QBCore, and QBox support together, so framework lock-in is less severe than it used to be. Still, check the product page for your exact framework before buying, and confirm whether it expects ox_lib, ox_target, and ox_inventory. A script built for the ox stack on a pure legacy ESX server is the most common cause of a job that installs but never quite works." },
      { title: "How many jobs to launch with", body: "More job scripts is not better. A common, balanced setup is three to five legal jobs at launch plus one or two illegal ones, so the legal economy has something to push against without overwhelming a small player base.\n\nThat means your day-one shopping list is short: one banking script, plus police, EMS, and mechanic. Get money flowing through banking, give players a reason to clock in, and make sure paydays actually land in accounts before you spend on heists, drugs, or robbery scripts. An empty server with twenty jobs feels worse than a busy server with four. Build the loop first, then layer." }
    ],
    checklistMd: "- Banking first: pick one of Renewed-Banking, okokBanking, or qb-banking and confirm it matches your framework\n- Confirm robbery support if you plan heists (qb-banking and okokBanking both expose robbery hooks)\n- Install ox_lib once before buying job scripts; most 2026 jobs depend on it\n- Launch three legal jobs: police, EMS, mechanic; add illegal jobs after\n- Match the framework exactly: check ESX vs QBCore vs QBox on every product page\n- Verify dependencies: ox_lib, ox_target, ox_inventory where required\n- Test paydays end to end before opening: clock in, get paid, see it in the bank",
    tableMd: "| Script | Type | Best for | Notes |\n|---|---|---|---|\n| Renewed-Banking | Banking | ESX/QBCore servers wanting payment requests | Player-to-player money requests replace a billing script; ox-target integration |\n| okokBanking | Banking | Heist-heavy servers wanting NUI and ATMs | Native ESX and QBCore, ATM network, configurable robbery API |\n| qb-banking | Banking | QBCore/QBox launch on a budget | Free default, works with most QBCore heist scripts via exports |\n| wasabi-police | Police | Any new server (free baseline) | Runs on QBCore, ESX, and QBox |\n| qs-mdt | Police MDT | Servers needing real CAD/MDT depth | Quasar Store; 911 alerts, radar, live unit tracking |\n| qb-ambulancejob | EMS | Free QBCore EMS loop | Basic down-and-revive |\n| qs-ambulancejob | EMS | Servers wanting hospital depth | Quasar Store; hospital simulation, drug effects |\n| qb-mechanicjob | Mechanic | Free QBCore mechanic loop | Solid launch option |\n| qs-mechanicjob | Mechanic | Tuning shops and job grades | Quasar Store |",
    mistakesMd: "Shipping esx_banking on a new server: it still installs, but no NUI or business accounts makes the whole economy feel flat, so use Renewed-Banking or okokBanking instead. Buying job scripts before installing ox_lib: many modern jobs silently depend on it and appear broken without it. Mixing frameworks: an ox-stack script dropped onto legacy ESX is the top cause of a job that installs but never works. Launching with twenty jobs: an overstuffed server with a thin player base feels worse than a tight four-job loop. Skipping the payday test: if money does not actually reach the bank account, every job is broken at once, so test the full clock-in-to-paid loop before opening.",
    recommendationMd: "Honest picks. For banking, okokBanking is the strongest all-rounder if you want NUI, ATMs, and a robbery API, while Renewed-Banking wins specifically when player-to-player payment requests matter to your roleplay. On a budget QBCore or QBox launch, qb-banking is genuinely good enough to open with. For jobs, start free with wasabi-police, qb-ambulancejob, and qb-mechanicjob to prove the loop, then upgrade where depth pays off. qs-mdt is where Quasar Store clearly earns the spend: a credible CAD/MDT is a huge build, and the off-the-shelf depth is hard to beat. qs-ambulancejob and qs-mechanicjob are worth it once EMS and mechanic are core to your server's identity rather than filler. The rule: launch lean and free, then buy the one or two systems your players actually live in.",
    faq: [
      { q: "What is the most important script for a FiveM economy?", a: "The banking script. Every job pays into it, so if banking is unstable or feels dated, nothing else holds together. Pick Renewed-Banking, okokBanking, or qb-banking before you buy any jobs, and confirm it matches your framework." },
      { q: "How many job scripts should I launch with?", a: "Three to five legal jobs plus one or two illegal ones is a common balanced setup. For most servers that means police, EMS, and mechanic at launch. Build the legal loop first, then add heists and illegal jobs once players are active." },
      { q: "Do these job scripts work on ESX, QBCore, and QBox?", a: "Most premium 2026 job scripts list ESX, QBCore, and QBox support together, and QBox runs most QBCore scripts with little change through qbx_core. Always check the exact framework on the product page and confirm whether it needs ox_lib, ox_target, or ox_inventory." },
      { q: "Are paid job scripts worth it over the free ones?", a: "Launch with the free defaults to prove your loop, then pay where depth changes the experience. A real CAD/MDT like qs-mdt, a hospital simulation like qs-ambulancejob, or tuning shops like qs-mechanicjob are the upgrades players notice most." }
    ],
    primaryCta: { label: "Browse job & economy scripts", href: "/services" },
    secondaryCta: { label: "Get My Server Plan", href: "/#get-plan" },
    related: [
      { label: "The best FiveM scripts stack", href: "/learn/best-fivem-scripts-stack" },
      { label: "Police, EMS & MDT scripts", href: "/learn/fivem-police-ems-mdt-scripts" },
      { label: "Quasar Store", href: "/services" }
    ]
  },
  {
    slug: "how-to-choose-fivem-hosting",
    cluster: "setup",
    stage: "Day 0 · where your server lives",
    title: "How to Choose FiveM Server Hosting in 2026",
    metaTitle: "FiveM Server Hosting: How to Choose in 2026",
    metaDescription:
      "FiveM server hosting explained: shared vs VPS vs dedicated, the specs that matter (single-thread clock, NVMe, DDoS), real monthly costs, and what free gets you.",
    dek: "The specs that actually matter, and the honest truth: a bigger hosting bill does not rank or fill your server. Retention and setup do.",
    quickAnswer:
      "FiveM server hosting comes in three real forms: shared game hosting (a managed panel slot, right for a first server or a small community with no Linux skills), a VPS (the standard for a serious launch, comfortably running a 32 to 64 player city on a high-clock plan), and a dedicated server (the whole physical machine, only worth it for large, established communities that have genuinely maxed a VPS). Whichever form you pick, judge the plan on the specs that decide performance: high single-thread clock speed (FiveM's main thread is single-core sensitive, so per-core speed beats a big core count), NVMe storage, RAM headroom for your stack plus MariaDB, real DDoS protection, and a location within about 40ms of your players. Paying a host more does not rank or fill your server; retention and a clean setup do that.",
    sections: [
      {
        title: "What hosting actually controls (and what it does not)",
        body: "Hosting decides one thing: whether the box can run your simulation without hitching. It controls your **tick headroom**, your **join speed**, and your **latency floor**. It does not control your ranking on any server list, your player count, or whether your city feels alive. Those come from your concept, your setup discipline, and your retention loop.\n\nThis matters because the most common hosting mistake is emotional: a server hitches, the owner blames the host, upgrades to a bigger plan, and the hitch stays, because it was a tick-loop script or an unindexed query all along. Profile before you pay. Most servers recover more headroom from one resmon session than from any hosting upgrade. See the [optimization pillar](/learn/fivem-server-optimization) for that triage.",
      },
      {
        title: "Single-thread clock speed beats core count",
        body: "The single most misunderstood FiveM spec: the main server thread is **single-core sensitive**, so a fast per-core clock does more for you than a high core count. A 6-core box at a high clock speed will out-perform a 16-core box at a low one for a typical roleplay city.\n\nWhen a host advertises 'dedicated cores', ask the question they hope you will not: **what is the per-core clock speed, and on what CPU?** A modern high-frequency consumer or datacenter CPU is what you want under a FiveM server. Cheap hosting often runs older server CPUs with many slow cores, which reads impressive on paper and hitches under load. Cores help you run more resources and background work in parallel; clock speed keeps the world simulating smoothly. You want both, but if you can only optimize one, optimize clock speed.",
      },
      {
        title: "NVMe, RAM headroom, and network location",
        body: "Three specs after the CPU:\n\n- **NVMe storage, not SATA SSD or HDD.** Streamed assets, database reads, and resource loading all touch disk. NVMe keeps join times and query latency low. Treat spinning disks as disqualifying.\n- **RAM headroom.** Budget for your resource stack plus MariaDB plus the OS, then leave room to grow. 8GB is a floor for a small launch, 16GB is comfortable for a populated city. Running at the RAM ceiling causes swap and stutter.\n- **Location and latency.** Put the box near your players. The difference between 40ms and 120ms is the difference between clean driving and rubber-banding complaints on night one. Pick the region your community actually lives in, not the cheapest datacenter. If your players are split across regions, host near the largest group and accept that the distant minority will have higher ping.\n\nDDoS protection belongs on this list too: FiveM servers get attacked, so confirm the host includes real mitigation rather than an upsell you discover during your first attack.",
      },
      {
        title: "Best FiveM server hosting: how to actually judge providers",
        body: "Every 'best FiveM server hosting' list you find is ordered by someone else's priorities, and none of them know your region, your stack, or your player count. So we will not hand you a fake top 10. Judge any provider yourself on five criteria:\n\n- **Single-thread CPU performance.** Ask for the exact CPU model and per-core clock speed. A host that advertises core counts but will not name the CPU is answering a question you did not ask.\n- **NVMe storage.** Joins, streamed assets, and database queries all touch disk. SATA or spinning disks are disqualifying.\n- **DDoS mitigation included.** FiveM servers get attacked. Mitigation must be part of the plan, not an add-on you discover mid-attack.\n- **Location and ping.** The datacenter should sit within about 40ms of your main player base. A perfect spec sheet in the wrong region still rubber-bands.\n- **Support you have tested.** Send a presales ticket with a real technical question, for example which CPU your FiveM plan runs on. The speed and quality of that answer is the support you will get during an outage.\n\nA provider that passes all five for your region and stack is the best FiveM server hosting for you. That answer changes per community, which is exactly why ranked lists age so badly.",
      },
      {
        title: "Cheap FiveM hosting: what you give up",
        body: "Cheap FiveM hosting exists because the discount has to come from somewhere. Below the roughly EUR 15 per month where serious VPS plans start, you are usually giving up at least one of: **per-core clock speed** (older many-core server CPUs that look impressive on paper and hitch under load), **NVMe** (SATA or spinning disks that stall joins and queries), **included DDoS protection** (resold as an add-on when the first attack lands), or **headroom** (more customers packed on the same physical machine, so a neighbor's peak becomes your stutter).\n\nThat trade can still be right. A friends-only city or a test box does not need premium hardware, and a cheap slot beats paying for capacity you never use. What cheap hosting cannot do is hold a busy public city stable at peak, because peak is exactly when single-thread speed and RAM headroom decide the experience.\n\nIf you start cheap, keep the setup portable (documented server.cfg, scripted deploy, database backups) so outgrowing the plan costs you an afternoon, not a rebuild.",
      },
      {
        title: "Self-host vs VPS vs managed: when each makes sense",
        body: "There is no universally best hosting path, only a best fit for where you are.\n\n**Self-hosting on your own PC** is for learning and local testing only. It costs nothing and restarts are instant, but a home connection is not built for public players: your upload is limited, your IP is exposed, and the server dies when you close your laptop or lose power. Never run a real community off a home machine.\n\n**A VPS** (self-managed) is the standard for a serious launch. You rent a slice of a datacenter machine, get full root control, and pick your own specs. The trade-off is that you manage the Linux box yourself: updates, firewall, backups, and the FXServer setup. This is the path most growing servers land on because control and price scale with you.\n\n**Managed game hosting** trades control for convenience. You get a panel, one-click FXServer installs, and support, with no Linux to learn. It is the right first step for an owner with zero server-admin skills who wants to be live today. You will likely outgrow the file-manager workflow once you debug seriously, but it is a legitimate place to start and a fine place to stay for a small, stable server.",
      },
      {
        title: "VPS vs dedicated server for FiveM",
        body: "**A VPS wins for most servers.** You rent a slice of a datacenter machine, pick a high-clock plan, and resize as the city grows. A well-specced VPS with a fast modern CPU comfortably carries most roleplay cities, and moving up a plan is a support ticket, not a migration.\n\n**A dedicated server wins when you genuinely need the whole machine.** You rent the entire physical box: every core, all the RAM, no neighbors. Because nothing is shared, it costs more than a VPS slice of comparable hardware, and it earns that cost in two cases: a large, established community whose resmon-clean stack still maxes a good high-clock VPS, or an owner consolidating the game server, MariaDB, a staging server, and the community site onto one box.\n\nThe trap is identical in both worlds: **core count**. A 32-core dedicated box with a slow per-core clock is the core-count trap at a bigger price, and a typical roleplay city will run worse on it than on a modest VPS with a fast CPU. FiveM's main thread is single-core sensitive, so whether the badge says VPS or dedicated, ask for the CPU model and per-core clock first and treat the core count as a tiebreaker.\n\nUpgrade on evidence: profile with resmon, fix the stack, and move to dedicated only when a clean stack still maxes the VPS.",
      },
      {
        title: "Free FiveM hosting: what free actually gets you",
        body: "Free FiveM hosting is real, but read what the plans actually include. There are three genuinely free paths:\n\n- **Your own PC.** Completely free, instant restarts, ideal for learning. The Cfx.re license key is also free, so a solo test server costs exactly nothing. Its limits are the ones covered above: home upload, exposed IP, and uptime tied to your machine.\n- **Free tiers at game hosts.** Typical free plans give you a single shared CPU core, about 2GB of RAM, a small storage allocation, timed sessions instead of 24/7 uptime, and limited support. A shared core is the exact opposite of the single-thread performance FiveM needs, so expect hitching with even a handful of players.\n- **Free trials of paid plans.** Useful for testing a host's panel, ping, and support before paying, as long as you note the renewal price first.\n\nThe honest verdict: free hosting answers one question, does my resource stack boot and run, and it answers it well. It is not a place to run a community. The moment real players join, the shared core, small RAM, and session limits become the experience. Test free, launch paid.",
      },
      {
        title: "The pay-to-rank myth, told honestly",
        body: "Here is the reframe that saves owners money: **paying your host more does not rank your server or fill it.** Server-list position and player retention are not things you buy from a hosting provider. A premium plan gives you tick headroom and low latency, which are necessary for a good experience, but they are not sufficient for a full city.\n\nWhat actually fills a server: a concept players can describe in one sentence, a setup clean enough that new players spawn in under two minutes, and a retention loop that gives day-7 players a reason to return. A server that retains its players grows on word of mouth on modest hosting. A server that leaks players will stay empty on the most expensive box money can buy. Buy the hosting your player count and specs genuinely need, then spend the rest of your energy on setup and retention. That is where the growth is. The [player growth pillar](/learn/how-to-get-players-fivem-server) covers the loop that compounds.",
      },
      {
        title: "How to size and buy without overspending",
        body: "Match the plan to your stage, and upgrade on evidence, not anxiety.\n\nStart with a plan sized for your **launch reality**, not your dream population: a small, clean city holds 32 to 64 players comfortably on a modest high-clock VPS. Do not buy a 128-slot plan for a launch that will see 15 players in its first month. Graph your CPU and memory between scheduled restarts, and let the data tell you when you are genuinely constrained.\n\nBefore any upgrade, run a resmon pass. If your top offenders are scripts and queries, an upgrade wastes money and hides the real problem. If the box is genuinely maxed on a clean, profiled stack, then upgrade, and upgrade toward clock speed and NVMe first. Keep your setup portable (documented server.cfg, scripted deploys, database backups) so you can move hosts without a rebuild when a better-value provider appears.",
      },
    ],
    checklistMd:
      "- Confirmed the plan's per-core clock speed and CPU model, not just the core count\n- NVMe storage verified (no SATA SSD or spinning disk)\n- RAM headroom for resources + MariaDB + OS, with room to grow (16GB comfortable)\n- Datacenter location within about 40ms of your main player base\n- Real DDoS mitigation included, not sold as an add-on you need mid-attack\n- Hosting path matched to your skills: managed if no Linux, VPS for control\n- Plan sized to launch reality, not dream population; upgrade on profiled evidence\n- Setup kept portable (documented server.cfg, deploy script, DB backups) so you can switch hosts",
    tableMd:
      "| Path | Typical cost | Control | Best for |\n| --- | --- | --- | --- |\n| Self-host (home PC) | Free | Total | Learning and local testing only |\n| Free hosted tier | Free | Minimal | Testing a stack, never a community |\n| Managed game host | EUR 20–80/mo | Limited | First server, no server-admin skills |\n| VPS (self-managed) | EUR 15–60/mo | Total | Serious launches, owners comfortable with Linux |\n| Dedicated server | Highest (whole machine) | Total | Large communities that maxed a VPS |",
    mistakesMd:
      "Upgrading the hosting plan to fix lag that a resmon pass would have traced to a script. Buying on core count while ignoring per-core clock speed. Accepting SATA or HDD storage and wondering why joins stall. Hosting in the cheapest region instead of near your players. Running a real community off a home PC. Trying to run a public city on a free tier's shared core. Renting a many-core dedicated box with a slow per-core clock because bigger sounded better. Buying a 128-slot plan for a 15-player launch. Believing a bigger hosting bill will rank or fill the server.",
    recommendationMd:
      "Buy the hosting your specs and player count actually need, and not a slot more. For most owners that means a high-clock VPS with NVMe, sized near your players, with real DDoS protection, on a plan that fits your launch reality rather than your ambitions. If you have no server-admin skills yet, start managed and move to a VPS once you are debugging seriously. Then stop thinking about hosting, because it is not what fills your city. Spend the saved money and energy on a sharp concept, a clean sub-two-minute setup, and a retention loop. We help owners right-size hosting and, more importantly, fix the setup and retention problems that hosting can never solve.",
    faq: [
      {
        q: "What is the best hosting for a FiveM server?",
        a: "There is no single best host, because the right answer depends on your players' region and your stack. The best hosting for a FiveM server is whichever plan gives you a high per-core clock speed on a modern CPU, NVMe storage, real DDoS mitigation, and a datacenter within about 40ms of your players. For most owners that is a high-clock VPS; managed game hosting fits a first server, and a dedicated server only pays off for large communities that have maxed a VPS.",
      },
      {
        q: "How much does FiveM server hosting cost per month?",
        a: "A self-managed VPS typically runs EUR 15 to 60 per month and managed game hosting EUR 20 to 80 per month. Budget roughly EUR 20 to 90 per month for the full recurring bill once the FiveM Element Club subscription is included. Scripts are mostly one-time purchases, so they add little to the monthly number.",
      },
      {
        q: "Does more expensive FiveM hosting rank my server higher or get more players?",
        a: "No. Hosting gives you tick headroom and low latency, which are necessary for a good experience, but server-list position and player count come from your concept, your setup, and your retention loop, not from your hosting bill. A retained community grows on modest hosting; a leaky one stays empty on the most expensive box.",
      },
      {
        q: "Is clock speed or core count more important for FiveM?",
        a: "Clock speed. FiveM's main server thread is single-core sensitive, so a high per-core clock does more for smoothness than a large core count. Cores help you run more resources in parallel, but if you can only optimize one spec, optimize clock speed and pick a modern high-frequency CPU.",
      },
      {
        q: "Should I host FiveM on my own PC?",
        a: "Only for learning and local testing. A home connection has limited upload, exposes your IP, and the server dies when the machine sleeps or loses power. Move to a VPS or managed host before you invite real players.",
      },
      {
        q: "Can I host a FiveM server for free?",
        a: "Yes, for testing. Running the server on your own PC is completely free and the Cfx.re license key costs nothing. Free hosted tiers exist too, but they typically mean a single shared CPU core, about 2GB of RAM, and timed sessions instead of 24/7 uptime, which is enough to test your resource stack and learn txAdmin but not to run a community. Once real players join, move to a paid VPS or managed plan.",
      },
      {
        q: "Do I need a VPS or dedicated server for FiveM?",
        a: "A VPS is enough for most servers: pick a high-clock plan with NVMe and resize as you grow. A dedicated server, where you rent the whole physical machine, only earns its higher cost once a profiled, resmon-clean stack still maxes a good VPS, or when you want to consolidate the game server, database, and staging onto one box. In both cases judge the CPU by per-core clock speed, not core count.",
      },
      {
        q: "How much RAM and what storage does a FiveM server need?",
        a: "Budget for your resource stack plus MariaDB plus the OS, with room to grow: 8GB is a floor for a small launch and 16GB is comfortable for a populated city. Use NVMe storage, since streamed assets, database reads, and resource loading all touch disk, and NVMe keeps join times and query latency low.",
      },
      {
        q: "VPS or managed hosting for my first FiveM server?",
        a: "Managed if you have no Linux or server-admin skills and want to be live today; you trade control for a panel and support. A self-managed VPS is the standard for a serious launch and gives you full control and better scaling, at the cost of managing the box yourself. Many owners start managed and move to a VPS once they debug seriously.",
      },
    ],
    primaryCta: { label: "Get My Server Plan", href: "/#get-plan" },
    secondaryCta: { label: "Run the free Server Checkup", href: "/checkup" },
    related: [
      { label: "Starting a server pillar", href: "/learn/how-to-start-a-fivem-server" },
      { label: "Server optimization pillar", href: "/learn/fivem-server-optimization" },
      { label: "Player growth pillar", href: "/learn/how-to-get-players-fivem-server" },
    ],
    // 2026-07-23: hosting-cluster expansion turned this into a decision guide
    // (judging providers, cheap/free/VPS-vs-dedicated) — HowTo steps no longer
    // mirror the content, so the HowTo JSON-LD is off for this pillar.
    howTo: false,
  },
];

export function pillarBySlug(slug: string): PillarPage | undefined {
  return PILLARS.find((p) => p.slug === slug);
}
