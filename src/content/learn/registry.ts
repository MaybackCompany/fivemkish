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
        body: "Every MLO, vehicle, and clothing pack you stream is download time on join and memory on the client. Audit your `stream/` folders: a single 60MB MLO for a building nobody visits is pure cost. Compress textures (most packs ship 4K where 1K reads identically…25500 tokens truncated…  {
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

