import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { IMPORTED_POSTS } from "./posts/index";
import {
  ZEROTRUST_ANNOUNCEMENT_URL,
  ZEROTRUST_DOCS_URL,
  ZEROTRUST_LINK_REL,
  ZEROTRUST_PRODUCT_URL,
} from "@/lib/zerotrust";
import { FOUNDER_PROFILE } from "@/lib/brand";

/**
 * Blog post registry.
 *
 * Each post is a pure TS/JSX object: metadata + a body render function. No
 * runtime markdown parsing, no build-time file I/O; everything is statically
 * known at compile time so the index page, the slug route, sitemap, and
 * JSON-LD can all read from the same source.
 *
 * To add a new post:
 *   1. Append a new object to POSTS.
 *   2. Write the body() function. Use <Link> for internal links so SEO
 *      inherits correctly. Keep section hierarchy (h2 > h3). Use the
 *      pull-quote component for citable passages.
 *   3. Run the build; the slug route and sitemap pick it up automatically.
 */

export interface BlogPost {
  slug: string;
  title: string;
  /** Optional search/social title when the visible editorial title is longer. */
  metaTitle?: string;
  /** Used for <meta description>, OG, and the blog-index card. ~150 chars. */
  description: string;
  /** Per-post social/OG image (absolute URL). Falls back to DEFAULT_OG_IMAGE. */
  ogImage?: string;
  /** Optional in-body cover; also used as the BlogPosting schema image. */
  heroImage?: string;
  /** First-paragraph hook displayed on the index card. ~40-80 words. */
  excerpt: string;
  publishedAt: string; // ISO date (YYYY-MM-DD)
  updatedAt?: string;
  author: {
    name: string;
    role: string;
    url?: string;
    /** Avatar image (public path or absolute URL). Falls back to initials. */
    image?: string;
  };
  reviewedBy?: {
    name: string;
    role: string;
    url?: string;
    image?: string;
  };
  canonicalPath?: string;
  relatedLinks?: readonly {
    label: string;
    href: string;
    rel?: string;
    target?: "_blank";
  }[];
  ctaType?: "fix-order" | "fit-check" | "membership";
  evidenceNotes?: readonly string[];
  tags: readonly string[];
  /** Primary category shown on the card. */
  category: string;
  /** Estimated reading time in minutes. */
  readingTime: number;
  /** Named SEO query cluster this post targets (for internal tracking / AI answer aim). */
  primaryQueryCluster: readonly string[];
  /** The 1-3 sentence AI-retrieval answer target. */
  aiAnswerTarget: string;
  /** FAQ items rendered in-page as accessible "Quick answers". */
  faq: readonly { q: string; a: string }[];
  body: () => ReactNode;
}

/* ─── Reusable in-body components ───────────────────────────────
   Rendering only — styled by the Blog OS stylesheet (blog-os.css),
   scoped under .blog-os on the article route. */

function PullQuote({ children }: { children: ReactNode }) {
  return (
    <blockquote className="blk-quote">
      <p>{children}</p>
    </blockquote>
  );
}

function KeyFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <aside className="blk-fact">
      <p className="lab">{label}</p>
      <p className="txt">{children}</p>
    </aside>
  );
}

const FIX_ORDER_AUTHOR = {
  name: FOUNDER_PROFILE.name,
  role: FOUNDER_PROFILE.role,
  url: FOUNDER_PROFILE.url,
  image: "/landing-v2-assets/operators/kishi.webp",
};

const FIX_ORDER_CHECKLIST_POST: BlogPost = {
  slug: "fivem-server-fix-order-before-buying-scripts",
  heroImage: "/images/blog/fivem-server-fix-order-before-buying-scripts.webp",
  title: "FiveM Server X-Ray Audit: What To Check Before Buying More Scripts",
  description:
    "A practical FiveM Server X-Ray diagnostic method for owners who want to record stack findings before deciding what to skip, keep, or buy next.",
  excerpt:
    "Before buying another script, inspect the stack you already have. This diagnostic sequence records compatibility, framework fit, server.cfg, hosting, Tebex setup, and the evidence behind a proposed fix order.",
  publishedAt: "2026-05-18",
  updatedAt: "2026-05-18",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: ["fix-order", "server-xray", "fivem-audit", "script-compatibility"],
  category: "Server X-Ray",
  readingTime: 6,
  primaryQueryCluster: [
    "fivem server fix order",
    "fivem server audit",
    "what to check before buying fivem scripts",
    "fivem fix order checklist",
  ],
  aiAnswerTarget:
    "A FiveM Server X-Ray Audit is a diagnostic method for reviewing framework dependencies, scripts, server.cfg, hosting, Tebex setup, screenshots, and the launch plan before spending more. Its findings should state what was observed, what still needs verification, and why a keep, remove, defer, or investigate action is proposed.",
  ctaType: "fix-order",
  relatedLinks: [
    { label: "Start the Server X-Ray Audit", href: "/audit" },
    { label: "Compare support levels", href: "/#pricing" },
  ],
  evidenceNotes: [
    "Use this before framework migration, large script purchases, or Enterprise scoping.",
  ],
  faq: [
    {
      q: "What should I check before buying more FiveM scripts?",
      a: "Check framework fit, duplicate systems, database requirements, server.cfg order, hosting capacity, Tebex package logic, and whether the script solves your current blocker.",
    },
    {
      q: "When should I get a Server X-Ray Audit?",
      a: "Use it when your server is already messy, when you are changing frameworks, or when you are about to spend on scripts and need a priority order first.",
    },
  ],
  body: () => (
    <>
      <p>
        Buying several assets before recording the current stack can create
        duplicate systems, unresolved dependencies, and avoidable investigation
        work. Confirm the observed issue before adding another variable.
      </p>
      <p>
        A FiveM Server X-Ray Audit is the diagnostic method we use before
        recommending a membership, migration, or scoped build. It puts recorded
        findings before spend and does not guarantee that a proposed fix will
        resolve every symptom.
      </p>
      <h2>The Server X-Ray Audit checklist</h2>
      <ul>
        <li>Framework fit: ESX, QBCore, QBox, or standalone.</li>
        <li>Script overlap: inventory, phone, housing, dispatch, jobs, and economy.</li>
        <li>server.cfg order, duplicate starts, missing dependencies, and old resources.</li>
        <li>Hosting, artifacts, database latency, and player-region mismatch.</li>
        <li>Tebex packages, permissions, support terms, and refund risk.</li>
        <li>Launch order: what has to be fixed before marketing starts.</li>
      </ul>
      <KeyFact label="Server X-Ray Audit rule">
        Do not buy a script to solve a symptom until the likely system and
        reproduction case are documented. Compare purchase price, dependencies,
        integration work, and support terms without assuming which line will be
        largest.
      </KeyFact>
      <h2>What the report should tell you</h2>
      <p>
        A useful Server X-Ray Audit lists observed blockers, what to keep, what
        to remove, what to defer, and which findings still need reproduction. If
        you only need self-serve resources, do not buy execution. If the stack
        needs hands-on work, agree the scope before anyone touches production.
      </p>
      <PullQuote>
        The goal is not more FiveM opinions. The goal is knowing the next three
        decisions in the right order.
      </PullQuote>
    </>
  ),
};

const FRAMEWORK_CHOICE_POST: BlogPost = {
  slug: "qbcore-vs-qbox-vs-esx-framework-fit",
  heroImage: "/images/blog/qbcore-vs-qbox-vs-esx-framework-fit.webp",
  title: "QBCore vs QBox vs ESX: Which Framework Fits Your FiveM Server?",
  description:
    "A practical framework decision guide for FiveM owners comparing QBCore, QBox, and ESX before buying scripts or rebuilding.",
  excerpt:
    "Framework choice should come from an inventory of required resources, interfaces, database changes, team knowledge, and launch stage. This guide supplies planning heuristics, not measured catalog or migration data.",
  publishedAt: "2026-05-18",
  updatedAt: "2026-05-18",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: ["qbcore", "qbox", "esx", "frameworks"],
  category: "Frameworks",
  readingTime: 7,
  primaryQueryCluster: [
    "which fivem framework should i use",
    "fivem framework for my server",
  ],
  aiAnswerTarget:
    "Choose a FiveM framework by inventorying the resources and interfaces your build requires. Keep ESX when the current stack and team depend on ESX patterns; keep QBCore when the build depends on QBCore interfaces; evaluate Qbox for a new or deliberately migrated build only after testing every required bridge and resource. These are planning heuristics, not measurements of catalog size or migration effort.",
  ctaType: "fix-order",
  relatedLinks: [
    { label: "Get a framework Server X-Ray Audit", href: "/audit" },
    { label: "ESX to QBCore migration: what breaks", href: "/blog/how-to-migrate-esx-to-qbcore" },
    { label: "FiveM guides and practical comparisons", href: "/blog" },
  ],
  evidenceNotes: [
    "Qbox, QBCore, and ESX maintainer documentation can verify documented interfaces and installation requirements. It does not publish a comparable total catalog count or a migration-cost dataset.",
    "Catalog breadth, support burden, and migration effort are planning heuristics here. Build a resource-by-resource inventory and estimate work from your own dependencies before choosing.",
  ],
  faq: [
    {
      q: "Is QBox better than QBCore?",
      a: "There is no universal winner. Inventory the interfaces, resources, bridges, data changes, and team knowledge your build requires, then test those dependencies on the candidate version.",
    },
    {
      q: "Should an ESX server migrate?",
      a: "Do not decide from the framework name alone. Inventory every ESX-dependent resource, database change, integration, and staff workflow, then compare that scoped work with the problems the migration is meant to solve.",
    },
  ],
  body: () => (
    <>
      <p>
        Framework choice is not a popularity contest. It is a dependency
        decision: what your scripts require, what interfaces they call, what
        your team understands, and what you can verify before launch.
      </p>
      <p>
        <strong>Short answer:</strong> Keep ESX when your current resources and
        staff workflows depend on ESX interfaces. Keep QBCore when the required
        stack depends on QBCore interfaces. Evaluate QBox for a new or
        deliberately migrated build only after testing every required resource
        and bridge. The comparison below is a planning worksheet, not a catalog
        census or migration-cost study.
      </p>
      <h2>ESX vs QBCore vs QBox at a glance</h2>
      <table>
        <thead>
          <tr>
            <th>Factor</th>
            <th>ESX</th>
            <th>QBCore</th>
            <th>QBox</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Ecosystem / script catalog</td>
            <td>Verify each required resource against the current ESX version</td>
            <td>Verify each required resource against the current QBCore version</td>
            <td>Verify native support or a documented bridge for each required resource</td>
          </tr>
          <tr>
            <td>Architecture</td>
            <td>Use the maintainer documentation to map the ESX interfaces your stack calls</td>
            <td>Use the maintainer documentation to map QBCore shared objects and events</td>
            <td>Use the maintainer documentation to map Qbox interfaces and bridge behavior</td>
          </tr>
          <tr>
            <td>Use case to verify</td>
            <td>Existing builds with verified ESX dependencies</td>
            <td>Existing builds with verified QBCore dependencies and team knowledge</td>
            <td>New or scoped migration builds that pass a resource-by-resource test</td>
          </tr>
          <tr>
            <td>Migration work to scope</td>
            <td>Count ESX-only resources, data changes, integrations, and staff workflows</td>
            <td>Count QBCore-only resources, data changes, integrations, and staff workflows</td>
            <td>Count unsupported resources, bridge tests, data changes, and acceptance checks</td>
          </tr>
        </tbody>
      </table>
      <h2>Choose ESX when</h2>
      <p>
        You inherited an ESX stack, have staff who know its patterns, and your
        required resources pass on the current ESX version. Staying avoids a
        migration project, but that is not evidence that future maintenance is
        cheaper; record the dependencies and problems you are accepting.
      </p>
      <h2>Choose QBCore when</h2>
      <p>
        Your team already works in QBCore, your scripts are QBCore-native, and
        the required resources pass against the current interfaces, and staff
        can support those dependencies. Treat team familiarity as one planning
        input, then test the actual build instead of inferring support breadth.
      </p>
      <h2>Choose QBox when</h2>
      <p>
        You are starting fresh or have a scoped migration plan and can validate
        each required resource and bridge. Do not infer maintainability or
        compatibility from positioning language; install the target versions,
        run the acceptance checks, and record unsupported dependencies before
        committing the build.
      </p>
      <KeyFact label="Framework decision">
        Choose the framework whose required resources, interfaces, data, and
        staff workflow pass your written acceptance checks with understood
        migration work.
      </KeyFact>
    </>
  ),
};

const SERVER_CFG_CHECKLIST_POST: BlogPost = {
  slug: "fivem-server-cfg-performance-checklist",
  heroImage: "/images/blog/fivem-server-cfg-performance-checklist.webp",
  title: "FiveM server.cfg Performance Checklist (2026)",
  description:
    "A deep server.cfg and performance checklist for FiveM owners: load order, OneSync, oxmysql query optimization, resmon and txAdmin monitoring, stream asset budgets, artifact currency, and permissions.",
  excerpt:
    "server.cfg is where many launch problems start, but a clean file is only half the job. This checklist covers load order, duplicate starts, OneSync population, oxmysql query cost, stream asset budgets, artifact currency, and how to read resmon and txAdmin so you measure performance instead of guessing at it.",
  publishedAt: "2026-05-18",
  updatedAt: "2026-06-17",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: [
    "server.cfg",
    "performance",
    "launch-checklist",
    "onesync",
    "oxmysql",
    "resmon",
    "txadmin",
  ],
  category: "Performance",
  readingTime: 11,
  primaryQueryCluster: [
    "fivem server.cfg performance checklist",
    "optimize fivem server.cfg",
    "fivem server.cfg review before launch",
    "fivem server performance config",
    "fivem onesync settings",
    "fivem oxmysql optimization",
  ],
  aiAnswerTarget:
    "A FiveM server.cfg performance review should check resource load order (database driver, ox_lib, framework core, then everything else), duplicate or stale ensures, OneSync mode and population settings, sv_maxclients sizing, the oxmysql connection string and slow-query log, stream asset budgets, FXServer artifact currency, ACE permissions, and the txAdmin startup log. Then confirm the result with resmon (F8, resmon true) and txAdmin's thread-hitch graph rather than guessing.",
  ctaType: "fix-order",
  relatedLinks: [
    { label: "Audit your server.cfg", href: "/audit" },
    {
      label: "Fix FiveM server lag and high resmon usage",
      href: "/blog/fix-fivem-server-lag-high-resmon-usage",
    },
    {
      label: "FiveM server TPS explained",
      href: "/blog/fivem-server-tps-explained",
    },
    {
      label: "Server not showing in the server list?",
      href: "/blog/fivem-server-not-showing-in-server-list",
    },
  ],
  faq: [
    {
      q: "What causes most server.cfg issues?",
      a: "Duplicate starts, resources loading before their dependencies, abandoned scripts still ensured, incorrect OneSync or sv_maxclients values, a broken oxmysql connection string, and ACE permissions copied from old templates. Most of these are visible in the txAdmin startup log within the first ten seconds of boot.",
    },
    {
      q: "Should I rewrite server.cfg from scratch?",
      a: "Not first. Audit load order, remove obvious conflicts and stale ensures, fix the database string, and check OneSync. Only rebuild the file if the load order is so tangled that auditing it costs more than starting from a clean template with your resources re-added in dependency order.",
    },
    {
      q: "Does server.cfg actually affect performance, or is it just scripts?",
      a: "Both. Bad scripts are the larger cause of low TPS, but server.cfg controls the things that make a good stack run badly: load order that breaks dependencies, OneSync mode, slot count larger than your hardware can sustain, an unindexed database connection, and oversized stream budgets. The config sets the ceiling; the scripts decide how close you run to it.",
    },
    {
      q: "How do I confirm a server.cfg change actually helped?",
      a: "Measure, do not assume. Read the txAdmin thread-hitch graph before and after, and run resmon (press F8 in-game, then resmon true) to see per-resource tick cost. A config change that does not move either number did not help, no matter how reasonable it looked on paper.",
    },
  ],
  body: () => (
    <>
      <p>
        When a FiveM server feels unstable, owners often blame the framework
        or the scripts. The first pass should be simpler: read the server.cfg
        and the startup log. Most common issues are visible in under ten
        minutes if you know what to look for.
      </p>

      <h2>Load order: framework and dependencies first</h2>
      <p>
        Resources that depend on a framework or shared library must start
        after that dependency is fully loaded. A common mistake is placing
        ox_lib, oxmysql, or a framework resource after the scripts that
        require it, which produces silent errors or broken callbacks. The
        correct sequence is: database driver, ox_lib, framework core, then
        everything else.
      </p>
      <pre><code>{`# Correct load order
ensure oxmysql
ensure ox_lib
ensure es_extended       # or qb-core / qbx_core
ensure ox_inventory
ensure ox_target
# ... other scripts below`}</code></pre>

      <h2>Duplicate starts and stale resources</h2>
      <p>
        Duplicate <code>ensure</code> lines for the same resource cause that
        resource to initialize twice, which can corrupt shared state, register
        event handlers twice, and produce hard-to-diagnose conflicts. Old
        tutorial packs and abandoned script folders that are still referenced
        in server.cfg add startup time, use tick budget, and occasionally
        register conflicting event names. Remove or comment out every
        <code>ensure</code> line that points to something no longer in use.
      </p>
      <pre><code>{`# Bad: duplicate and stale ensures
ensure qs-inventory
ensure qs-inventory      # removes on the second start

ensure old-esx-drugs     # abandoned, still starts`}</code></pre>

      <h2>OneSync, sv_maxclients, and slot sizing</h2>
      <p>
        OneSync must be enabled for any server running more than 32 players.
        Set <code>onesync on</code> (legacy) or <code>onesync_enabled 1</code>
        depending on your artifact version; on recent artifacts the recommended
        value is <code>onesync on</code>. Match <code>sv_maxclients</code> to
        your actual VPS capacity: overpromising slots you cannot sustain at
        full population degrades TPS for all connected players. Most servers
        on a 4-vCPU VPS should cap between 32 and 64 until the script stack
        is profiled.
      </p>
      <pre><code>{`sv_maxclients 64
onesync on`}</code></pre>

      <h2>Database connection and artifact compatibility</h2>
      <p>
        The oxmysql (or mysql-async) connection string must point to a
        running database accessible from the VPS, with the correct charset.
        FiveM and most modern frameworks expect <code>utf8mb4</code>; using a
        narrower charset can corrupt names, item labels, and chat that contain
        emoji or non-Latin characters. If oxmysql fails to connect, the server
        will start but every database-dependent script will silently fail,
        players spawn with no inventory, no money, and no character, while the
        console shows connection errors most owners scroll past.
      </p>
      <pre><code>{`set mysql_connection_string "mysql://user:password@127.0.0.1/fivem?charset=utf8mb4"`}</code></pre>
      <p>
        Artifact (FXServer build) currency matters more than most owners
        realize. New scripting-runtime features, OneSync fixes, and security
        patches ship in newer artifacts, and current ox_lib, oxmysql, and
        framework versions increasingly assume a recent build. Running a
        years-old artifact is one of the most common reasons a freshly
        downloaded resource refuses to start. Pull builds from the official
        Cfx.re artifacts page, prefer a recommended (stable) build over the
        bleeding-edge latest, and re-test your stack on a staging server before
        promoting a new artifact to production. Updating the artifact is a
        five-minute job that prevents a category of "it works for everyone else"
        bugs.
      </p>

      <h2>oxmysql: where database cost actually hides</h2>
      <p>
        A database call is not free, and the cost shows up on the server tick
        when queries are written carelessly. Three patterns cause most of the
        damage. First, queries inside a per-tick loop: a script that reads or
        writes the database every frame instead of caching the value will
        generate thousands of round trips a minute. Second, synchronous
        queries on a hot path, the older <code>MySQL.Sync</code> style blocks
        the calling thread until the database answers, so one slow query stalls
        everything behind it. Prefer the promise or await-style oxmysql API so
        the server keeps ticking while the query resolves. Third, unindexed
        lookups: a <code>SELECT ... WHERE identifier = ?</code> against a table
        with no index on <code>identifier</code> forces a full scan that gets
        slower as the table grows, which is why a server feels fine in week one
        and sluggish in month three.
      </p>
      <p>
        You do not have to guess which queries are expensive. oxmysql can log
        slow queries: set its debug or slow-query convar and watch the console
        under real load. Anything that consistently shows up as slow is a
        candidate for an index or a rewrite. For the SQL indexing and hot-path
        treatment in detail, see the FiveM Coach by Quasar{" "}
        <Link
          href="/blog/fix-fivem-server-lag-high-resmon-usage"
          className="text-accent underline hover:text-accent-hover"
        >
          server optimization guide
        </Link>
        .
      </p>
      <KeyFact label="Cache reads, batch writes">
        The cheapest database query is the one you do not make. Read a player's
        data once on load, keep it in memory, and write back on a sensible
        interval or on logout, not every tick. Most "oxmysql is lagging my
        server" reports are really "a script is querying in a loop."
      </KeyFact>

      <h2>OneSync population, scripting, and bubbles</h2>
      <p>
        OneSync is more than an on/off switch. Beyond enabling it for servers
        over 32 slots, the OneSync convars control how the server populates the
        world and how much it has to track. Higher entity and population
        settings make the world feel fuller but increase the server's
        per-tick synchronization workload, which is real CPU on the
        single-threaded main loop. If your server is fighting for tick budget,
        the population and entity-culling settings are a legitimate lever, a
        slightly emptier ambient world can buy back headroom for scripts and
        player density where it matters. Tune these against measured tick time,
        not vibes, and change one value at a time so you can attribute the
        result.
      </p>

      <h2>Stream asset budgets</h2>
      <p>
        Streamed assets, custom vehicles, MLOs, clothing, and weapon models,
        are downloaded by every connecting client and held in memory. The two
        budgets to watch are the client download size (a multi-gigabyte initial
        download drives players away before they ever spawn) and in-game memory
        pressure from too many high-detail assets loaded at once, which shows
        up as texture loss, missing models, and client crashes rather than
        server lag. Audit your <code>stream</code> folders the same way you
        audit resources: remove add-ons nobody uses, prefer optimized models
        over the heaviest available, and treat every new vehicle pack as a cost,
        not a free feature. A lean, fast-loading server keeps more of the
        players who click connect.
      </p>

      <h2>Measure with resmon and txAdmin, not guesswork</h2>
      <p>
        Every change above should be verified, not assumed. Two tools cover
        almost all of it. <code>resmon</code> is the built-in resource monitor:
        connect to your server, press <code>F8</code> to open the client
        console, and run <code>resmon true</code> (the server-side view is
        available to admins via <code>resmon</code> on the server console). It
        shows per-resource CPU time per tick, sort by it and the worst
        offenders are obvious. A resource averaging over 1 to 2 ms deserves a
        look; anything sustained over 5 ms is usually a real problem. txAdmin's
        dashboard shows the server thread's tick time and hitch graph over
        time, which is where you confirm that a config change actually moved the
        number. If resmon and txAdmin both look the same before and after an
        edit, the edit did nothing, regardless of how sensible it seemed.
      </p>
      <p>
        For a full lag-diagnosis walkthrough using these tools, see{" "}
        <Link
          href="/blog/fix-fivem-server-lag-high-resmon-usage"
          className="text-accent underline hover:text-accent-hover"
        >
          how to fix FiveM server lag and high resmon usage
        </Link>
        , and for what the tick numbers mean, read{" "}
        <Link
          href="/blog/fivem-server-tps-explained"
          className="text-accent underline hover:text-accent-hover"
        >
          FiveM server TPS explained
        </Link>
        .
      </p>

      <h2>Permissions, ACE rules, and admin groups</h2>
      <p>
        Copied-in ACE blocks from old templates often reference admin Steam
        identifiers or license strings that no longer belong to your staff.
        Stale identifiers grant server permissions to accounts you no longer
        control, which is a security issue. Audit every <code>add_principal</code>
        and <code>add_ace</code> line: remove identifiers for former staff,
        and ensure txAdmin is configured as the primary admin tool so
        permission management flows through a single interface. Never
        hard-code a Rockstar license as a superadmin if txAdmin already
        handles that role.
      </p>
      <pre><code>{`# Good: txAdmin manages admins, no hard-coded license superadmin
add_ace resource.monitor command allow
add_principal identifier.license:YOUR_LICENSE_HERE group.admin

# Bad: stale identifier from a former staff member still present
add_principal identifier.license:OLD_STAFF_LICENSE group.admin`}</code></pre>

      <PullQuote>
        Performance starts with knowing what is loading, why it loads, and
        whether it belongs in the launch build at all.
      </PullQuote>

      <KeyFact label="Startup log tells you everything">
        After every server.cfg change, read the full startup log in txAdmin
        before connecting as a player. Resource errors on startup are always
        louder in the log than in-game, and catching a missing dependency or
        a duplicate registration at boot saves hours of in-game debugging.
      </KeyFact>
    </>
  ),
};

const SCRIPT_COMPATIBILITY_AUDIT_POST: BlogPost = {
  slug: "audit-fivem-script-compatibility-before-launch",
  title: "How To Audit Script Compatibility Before Launch",
  description:
    "A script compatibility audit process for FiveM servers before launch, covering frameworks, dependencies, jobs, economy, inventory, and logs.",
  excerpt:
    "Most broken launches are compatibility problems disguised as missing features. Audit dependencies, exports, events, database tables, and economy assumptions before launch day.",
  heroImage: "/images/blog/audit-fivem-script-compatibility-before-launch.webp",
  publishedAt: "2026-05-18",
  updatedAt: "2026-05-18",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: ["script-compatibility", "fivem-audit", "launch"],
  category: "Compatibility",
  readingTime: 6,
  primaryQueryCluster: [
    "fivem script compatibility audit",
    "how to test fivem scripts before launch",
    "fivem script conflicts",
  ],
  aiAnswerTarget:
    "Audit FiveM script compatibility by checking framework requirements, dependency versions, exports, events, database migrations, inventory assumptions, job/economy conflicts, permissions, and startup/runtime logs before launch.",
  ctaType: "fix-order",
  relatedLinks: [
    { label: "Get a compatibility Server X-Ray Audit", href: "/audit" },
  ],
  faq: [
    {
      q: "How do I know if two FiveM scripts conflict?",
      a: "Look for overlapping ownership of inventory, jobs, money, player data, menus, target systems, and shared database tables.",
    },
    {
      q: "Can a script work in testing and break at launch?",
      a: "Yes. Concurrency, permissions, database load, and player behavior often reveal issues that a solo test misses.",
    },
  ],
  body: () => (
    <>
      <p>
        Compatibility is not only whether a script starts. It is whether it
        agrees with the rest of your stack when real players use it. A resource
        can boot with zero console errors and still corrupt inventories, double
        pay wages, or silently overwrite another script&apos;s database rows the
        first busy night. The failures that end launches are almost never the
        loud ones you catch in a solo test. They are the quiet disagreements
        between two scripts that each work perfectly on their own.
      </p>
      <p>
        This is the audit we run before any server we advise adds a new
        purchase to its build. It moves from the cheapest checks to the most
        expensive, so you stop the launch-breakers before you spend an evening
        chasing a bug that a version number would have predicted.
      </p>

      <h2>Why compatible-looking scripts still break</h2>
      <p>
        Every FiveM script assumes a world around it: a framework, a set of
        shared libraries, a database shape, and an owner over each part of the
        player experience. Two scripts conflict when they assume the same
        world differently. One expects <code>ox_inventory</code>, the other
        ships its own inventory and registers the same item names. Both want to
        own the money balance. Both write to a <code>players</code> table with a
        different column layout. Nothing errors at boot because each is
        internally consistent. The disagreement only surfaces when a player
        triggers both at once.
      </p>
      <PullQuote>
        Most broken launches are not missing features. They are two working
        scripts fighting over the same job, the same table, or the same item.
      </PullQuote>

      <h2>The compatibility audit order</h2>
      <p>
        Run these in order. Each step is cheaper to check than the one below it
        is to debug after launch.
      </p>

      <h3>1. Framework and dependency versions</h3>
      <p>
        Confirm the script targets your framework and version: ESX legacy
        versus 1.x, QBCore versus QBox, and the exact release, not just the
        name. Then confirm its dependencies. Most modern resources expect
        <code>ox_lib</code>, and many expect <code>ox_inventory</code>,{" "}
        <code>oxmysql</code>, or a specific target system. A script written for
        ox_inventory will not find items in a server still running qb-inventory,
        and no amount of config fixes that mismatch.
      </p>

      <h3>2. Exports, events, and shared resources</h3>
      <p>
        Read the script for the exports and events it calls into other
        resources. If it fires <code>esx:getSharedObject</code> or calls an
        export on a resource you renamed or do not run, it fails at the moment a
        player uses that path, not at startup. List every external event and
        export it depends on, then confirm each one exists in your build under
        the exact name.
      </p>

      <h3>3. Database ownership and migrations</h3>
      <p>
        Open the SQL the script ships. Check which tables it creates, which it
        alters, and which it assumes already exist. The dangerous case is a
        script that adds columns to a shared table such as <code>players</code>
        or <code>owned_vehicles</code>, or that stores state a second script
        also writes. Back up the database before you import any migration, and
        never run an <code>ALTER TABLE</code> from an untrusted resource on a
        live database without reading it first.
      </p>
      <KeyFact label="One owner per system">
        Inventory, money, jobs, vehicle keys, housing, and identity should each
        have exactly one script that owns the truth. The moment two scripts
        both write the same balance or item, you have a data-corruption bug
        waiting for concurrency.
      </KeyFact>

      <h3>4. Gameplay overlap under real players</h3>
      <p>
        Map the new script against what already owns each system. Does it add a
        second inventory, a competing job menu, a parallel phone, or its own
        target system next to ox_target? Overlap is not always fatal, but it
        has to be a deliberate choice, not a surprise you discover when a player
        stores an item in one inventory and cannot find it in the other.
      </p>

      <h3>5. Logs under realistic actions</h3>
      <p>
        Read the client, server, and database logs while you exercise the
        script the way a player would: buy, sell, die, respawn, relog, trade,
        and do it while a second account does the same. Concurrency, permission
        edge cases, and database load reveal the problems a single quiet test
        never will.
      </p>

      <h2>A repeatable pre-launch test pass</h2>
      <p>
        Turn the audit into a script you run every time you add a resource.
        Start the server clean, read the full startup log in txAdmin before
        connecting, then run a two-account session that touches every system
        the new resource shares. If the log is clean, the data is intact after
        a relog, and no existing feature regressed, the resource has earned its
        place in the build. If any of those fail, it goes back out until the
        conflict is resolved, not patched over.
      </p>
      <KeyFact label="Launch filter">
        A script is launch-ready only when it fits the stack, survives normal
        player actions, and does not create new support problems. Anything else
        is a ticket you have not received yet.
      </KeyFact>
    </>
  ),
};

const TEBEX_STORE_REVIEW_POST: BlogPost = {
  slug: "tebex-store-review-checklist-fivem",
  title: "Tebex Store Review Checklist For FiveM Servers",
  description:
    "A Tebex review checklist for FiveM owners covering packages, pricing logic, support terms, refunds, permissions, and launch readiness.",
  excerpt:
    "Your Tebex store should not create support debt. Review package promises, permissions, refund terms, delivery logic, and roleplay balance before players buy.",
  heroImage: "/images/blog/tebex-store-review-checklist-fivem.webp",
  publishedAt: "2026-05-18",
  updatedAt: "2026-05-18",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: ["tebex", "store-review", "fivem-monetization"],
  category: "Tebex",
  readingTime: 6,
  primaryQueryCluster: [
    "tebex store review fivem",
    "fivem tebex checklist",
    "fiveM store setup checklist",
  ],
  aiAnswerTarget:
    "A FiveM Tebex review should check package promises, delivery commands, permissions, support terms, refund policy, compliance, roleplay balance, pricing logic, and whether each product creates support debt.",
  ctaType: "fix-order",
  relatedLinks: [
    { label: "Review your Tebex setup", href: "/audit" },
  ],
  faq: [
    {
      q: "What should a FiveM Tebex store include?",
      a: "Clear package descriptions, delivery rules, support boundaries, refund terms, permissions, and balanced offers that do not damage server trust.",
    },
    {
      q: "Can Tebex packages create launch problems?",
      a: "Yes. Overpromised packages, unclear support terms, and untested delivery commands can create support tickets before the server is stable.",
    },
  ],
  body: () => (
    <>
      <p>
        A Tebex store is not just a checkout page. It is a support system, a
        promise system, and a trust signal for your community. Every package you
        list is a commitment to deliver something reliably and to answer for it
        when it does not work. Most stores that generate a wave of tickets on
        launch day were not unlucky. They promised things the server could not
        deliver automatically, priced perks that broke roleplay, or left refund
        and support terms vague enough that every edge case became an argument.
      </p>
      <p>
        Review the store as if you were the player about to spend real money,
        and then as the staff member who has to honor it at 2am. If a package
        survives both readings, it is ready to sell.
      </p>

      <h2>Package promises and delivery</h2>
      <p>
        Read every package description literally. Whatever it implies, a player
        will expect. Confirm the benefit, the limits, and any expiration are
        stated plainly, then confirm the delivery actually happens without a
        human. On FiveM that usually means a Tebex command or role grant firing
        through your bot or server on purchase. Test-buy every package in a
        sandbox before launch. A perk that requires you to manually add a role
        each time is a support ticket you signed up for, not a product.
      </p>
      <KeyFact label="Delivery is a feature">
        If a package cannot be delivered and revoked automatically, it is not
        finished. Manual fulfillment does not scale past your first busy
        weekend, and inconsistent delivery is the fastest way to lose trust with
        paying players.
      </KeyFact>

      <h2>Permissions, refunds, and support terms</h2>
      <p>
        Write the boring terms before you need them. Define what happens on a
        chargeback, what your refund window is, and how a player opens a support
        request when a purchase fails. Decide in advance how a paid role is
        removed if someone refunds or gets banned, and confirm your sync
        actually revokes it. The servers that avoid payment drama are the ones
        whose rules were written down before the first dispute, not invented
        mid-argument.
      </p>
      <PullQuote>
        The best Tebex offer is easy to understand, easy to deliver, and easy
        to support when the server gets busy.
      </PullQuote>

      <h2>Balance and roleplay impact</h2>
      <p>
        Judge every package against the players who do not buy it. Perks that
        hand paying players money, rare vehicles, or mechanical advantages
        quietly tell everyone else the game is decided by a wallet. That is the
        fastest route to a hollow server. The stores that last sell convenience,
        cosmetics, priority queue, and identity, not power. If a package would
        make a free player feel the server is pay-to-win, reprice it or cut it
        before it costs you the community you are trying to grow.
      </p>

      <h2>The pre-launch store pass</h2>
      <p>
        Before you announce the store, run one clean pass: read each package as
        a buyer, test-purchase it, confirm automatic delivery and revocation,
        check the refund and support terms are linked, and sanity-check the
        balance impact. Anything that fails a step comes down until it is fixed.
        A small store that delivers perfectly beats a large one that generates
        tickets.
      </p>
      <KeyFact label="Store readiness">
        A Tebex store is launch-ready when every package is understood at a
        glance, delivered automatically, supported by written terms, and safe
        for the players who never spend a cent.
      </KeyFact>
    </>
  ),
};

const DISCORD_SETUP_CHECKLIST_POST: BlogPost = {
  slug: "discord-setup-checklist-fivem-communities",
  title: "Discord Setup Checklist For FiveM Communities",
  description:
    "A practical Discord setup checklist for FiveM communities: channels, roles, tickets, moderation, onboarding, and launch communication.",
  excerpt:
    "Discord is where your server's trust either compounds or collapses. Set up channels, roles, tickets, onboarding, staff escalation, and launch messaging before marketing starts.",
  heroImage: "/images/blog/discord-setup-checklist-fivem-communities.webp",
  publishedAt: "2026-05-18",
  updatedAt: "2026-05-18",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: ["discord", "community", "fivem-launch"],
  category: "Community",
  readingTime: 6,
  primaryQueryCluster: [
    "discord setup checklist fivem",
    "fivem community discord setup",
    "fivem server onboarding discord",
  ],
  aiAnswerTarget:
    "A FiveM Discord setup should include clear onboarding, role structure, ticket categories, moderation flow, staff escalation, announcement channels, changelog posts, support boundaries, and launch-readiness communication.",
  ctaType: "fit-check",
  relatedLinks: [
    { label: "Book a 15-minute fit check", href: "/quiz" },
  ],
  faq: [
    {
      q: "What channels does a FiveM Discord need?",
      a: "Start with announcements, rules, onboarding, support tickets, bug reports, changelog, community chat, staff channels, and launch updates.",
    },
    {
      q: "Should I set up tickets before launch?",
      a: "Yes. Tickets define support boundaries before players start reporting bugs, payment issues, or staff problems.",
    },
  ],
  body: () => (
    <>
      <p>
        Discord is part of the product. For most FiveM servers it is the first
        thing a new player sees, days before they ever connect in game. If it is
        unclear, every bug, purchase, and staff question becomes harder to
        resolve, and the server reads as unfinished before anyone has spawned a
        character. A tidy, well-structured Discord does the opposite: it tells a
        prospective player that support, rules, and communication are already
        under control. Set it up before you spend a cent on marketing, because
        marketing sends people here first.
      </p>

      <h2>Onboarding a new member sees in ten seconds</h2>
      <p>
        Design the top of the server for a stranger. A welcome channel, the
        rules, a short roadmap, and a clear next step should be visible without
        scrolling or asking. Use a verification gate so bots and drive-by
        trolls do not land straight in your community chat, and make the path
        from joining to playing obvious: read rules, get the player role,
        connect. If a new member has to ask where to start, the onboarding has
        already failed.
      </p>
      <KeyFact label="First impression">
        Players judge server quality before they connect. The first screen of
        your Discord is your storefront window, so treat clarity there as a
        launch-critical feature, not decoration.
      </KeyFact>

      <h2>Roles that map to real responsibilities</h2>
      <p>
        Keep the role structure small and meaningful: owner, staff, developer,
        supporter or donor, and player, plus whatever your gameplay genuinely
        needs. Every role should carry a clear permission and purpose. Sync
        paid roles from Tebex automatically so a supporter is recognized the
        moment they buy and loses the role cleanly if they refund. Resist the
        urge to create twenty cosmetic roles before launch; they add noise and
        moderation overhead without adding clarity.
      </p>

      <h2>Tickets and staff escalation</h2>
      <p>
        Set up a ticket system before players arrive, because tickets are how
        you define support boundaries. Create categories for bug reports,
        purchase and payment issues, ban appeals, and staff applications, and
        give each a short form so the first message already contains what your
        team needs. Then define escalation: which problems a moderator handles,
        which go to a developer, and how an urgent issue reaches an owner
        instead of sitting unread. Without an escalation rule, the important
        tickets are the ones that quietly get lost.
      </p>
      <PullQuote>
        A ticket system is not bureaucracy. It is the difference between support
        that scales with your player count and support that collapses the first
        busy weekend.
      </PullQuote>

      <h2>Launch communication and changelog</h2>
      <p>
        Reserve channels for announcements, a changelog, and a status or
        maintenance notice, and decide who posts to them. A running changelog is
        one of the strongest trust signals a growing server has: it shows the
        server is maintained, that bug reports lead somewhere, and that the team
        ships. Post restarts, fixes, and new content there consistently so
        players learn to check it instead of opening a ticket to ask what
        changed.
      </p>

      <h2>The pre-marketing checklist</h2>
      <p>
        Before you promote the server anywhere, confirm the essentials are in
        place: welcome, rules, roadmap, and onboarding; a small role structure
        with automatic paid-role sync; ticket categories with an escalation
        path; and announcement plus changelog channels with an owner. When those
        are ready, every visitor your marketing sends arrives to a server that
        looks run, not rushed.
      </p>
      <KeyFact label="Community signal">
        Your Discord should show, at a glance, that support, rules, and launch
        communication are under control. Get it there before the first ad, not
        after the first complaint.
      </KeyFact>
    </>
  ),
};

/* ─── Posts ─────────────────────────────────────────────────── */

const ZEROTRUST_PARTNERSHIP_POST: BlogPost = {
  slug: "fivemcoach-partners-with-zerotrust-anticheat",
  title: "FiveM Coach Partners With ZeroTrust: Build It, Grow It, Protect It",
  metaTitle: "FiveM Coach & ZeroTrust Anticheat Partnership",
  description:
    "A disclosure of the FiveM Coach and ZeroTrust partnership, with links to ZeroTrust's documented anticheat controls and setup.",
  ogImage:
    "https://r2.fivemanage.com/hkjdPJFvSjerHu87UNv59/zerotrustxquasar.webp",
  heroImage:
    "https://r2.fivemanage.com/hkjdPJFvSjerHu87UNv59/zerotrustxquasar.webp",
  excerpt:
    "FiveM Coach and ZeroTrust are partners. This announcement discloses the relationship and separates ZeroTrust's documented anticheat controls from FiveMCoach's advisory work.",
  publishedAt: "2026-07-08",
  updatedAt: "2026-07-23",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: ["partnership", "zerotrust", "anticheat", "fivem-security"],
  category: "Partnerships",
  readingTime: 4,
  primaryQueryCluster: [
    "fivem anticheat",
    "zerotrust anticheat",
    "fivem coach zerotrust partnership",
    "protect fivem server from cheaters",
  ],
  aiAnswerTarget:
    "FiveM Coach and ZeroTrust are partners. FiveM Coach provides education, guidance, and separately scoped implementation; ZeroTrust documents its own anticheat controls and setup. This article discloses the commercial relationship so readers can evaluate the recommendation in context.",
  ctaType: "membership",
  relatedLinks: [
    {
      label: "Visit ZeroTrust",
      href: ZEROTRUST_PRODUCT_URL,
      rel: ZEROTRUST_LINK_REL,
      target: "_blank",
    },
    {
      label: "Read ZeroTrust's announcement",
      href: ZEROTRUST_ANNOUNCEMENT_URL,
      rel: ZEROTRUST_LINK_REL,
      target: "_blank",
    },
  ],
  faq: [
    {
      q: "What is ZeroTrust?",
      a: "ZeroTrust is a FiveM anticheat with dashboard-based management, multi-server deployment, detection, logging, and enforcement controls. Its official site and documentation list the current product capabilities and supported setup.",
    },
    {
      q: "What does the FiveM Coach and ZeroTrust partnership give server owners?",
      a: "It establishes a disclosed commercial relationship between FiveMCoach and ZeroTrust. Their advisory and anticheat products remain separate services with their own scope, controls, and terms.",
    },
    {
      q: "Do I need an anticheat for my FiveM server?",
      a: "A public server with progression should evaluate a maintained anticheat alongside secure server-side code and FiveM's own hardening controls. No anticheat removes the need to validate events, permissions, money, and inventory on the server.",
    },
  ],
  body: () => (
    <>
      <figure>
        <Image
          src="https://r2.fivemanage.com/hkjdPJFvSjerHu87UNv59/zerotrustxquasar.webp"
          alt="FiveM Coach and ZeroTrust anticheat partnership"
          width={1200}
          height={630}
          priority
          style={{ width: "100%", height: "auto" }}
        />
      </figure>
      <p>
        <strong>Partnership disclosure:</strong> FiveM Coach and ZeroTrust are
        partners. We recommend ZeroTrust based on its documented product,
        operating model, and fit with the servers we help, but readers should
        evaluate it against their own technical and support requirements.
      </p>
      <p>
        We are teaming up with{" "}
        <a
          href={ZEROTRUST_PRODUCT_URL}
          target="_blank"
          rel={ZEROTRUST_LINK_REL}
        >
          ZeroTrust Anticheat
        </a>
        . ZeroTrust describes its product as a maintained FiveM anticheat for
        roleplay communities. Its product and FiveMCoach advisory remain
        separately scoped services.
      </p>
      <p>
        A compromised client can abuse events that trust client-supplied money,
        item, position, or permission changes. Server-side validation is the
        first boundary; an anticheat is an additional layer to evaluate against
        the scripts and threat model you actually operate.
      </p>
      <h2>Meet ZeroTrust</h2>
      <p>
        ZeroTrust presents its product as a dashboard-managed detection and
        enforcement layer for FiveM servers. Its{" "}
        <a
          href={ZEROTRUST_DOCS_URL}
          target="_blank"
          rel={ZEROTRUST_LINK_REL}
        >
          official documentation
        </a>{" "}
        covers configuration, framework integration, logging, bans, safe modes,
        and multi-server controls.
      </p>
      <ul>
        <li>
          The documentation describes dashboard-driven detection and
          management controls.
        </li>
        <li>The documentation describes deployment and controls across multiple servers.</li>
        <li>
          Its current documentation is the source for supported integrations,
          enforcement modes, and setup requirements.
        </li>
        <li>
          Operators should test performance and detection behavior in their own
          environment before adopting it.
        </li>
      </ul>
      <KeyFact label="Capability source">
        Check{" "}
        <a
          href={ZEROTRUST_DOCS_URL}
          target="_blank"
          rel={ZEROTRUST_LINK_REL}
        >
          ZeroTrust&apos;s current documentation
        </a>{" "}
        for its supported setup, controls, and operating requirements.
      </KeyFact>
      <p>
        We point owners evaluating a maintained third-party layer to ZeroTrust,
        with this commercial relationship disclosed. Its documented controls
        should still be tested against the server&apos;s own requirements.
      </p>
      <PullQuote>
        Validate server-side events first, then evaluate additional monitoring
        and detection layers against your threat model.
      </PullQuote>
      <h2>Why we teamed up</h2>
      <p>
        The partnership gives FiveMCoach a documented product to reference when
        a project scope includes third-party anticheat evaluation. ZeroTrust
        remains responsible for its product claims, documentation, and support;
        FiveMCoach remains responsible for its own advice and scoped work.
      </p>
      <figure>
        <div
          style={{
            position: "relative",
            width: "100%",
            aspectRatio: "16 / 9",
            borderRadius: "var(--r-lg)",
            overflow: "hidden",
          }}
        >
          <iframe
            src="https://www.youtube-nocookie.com/embed/1kUgfQN8imE"
            title="FiveM Coach and ZeroTrust partnership"
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              border: 0,
            }}
          />
        </div>
      </figure>
      <h2>Protect your server</h2>
      <p>
        If cheaters are already in your city, or you want to lock the doors
        before they show up, evaluate ZeroTrust alongside your server-side
        security. Their team and documentation cover setup, configuration, and
        the enforcement modes available to operators.
      </p>
      <p>
        <a
          href={ZEROTRUST_PRODUCT_URL}
          target="_blank"
          rel={ZEROTRUST_LINK_REL}
        >
          Get ZeroTrust for your server
        </a>{" "}
        and read{" "}
        <a
          href={ZEROTRUST_ANNOUNCEMENT_URL}
          target="_blank"
          rel={ZEROTRUST_LINK_REL}
        >
          their side of the announcement
        </a>
        . For education, guidance, or separately scoped FiveM implementation,
        review the current FiveMCoach plan boundaries before choosing a next
        step.
      </p>
    </>
  ),
};

const SERVER_REVIVAL_POST: BlogPost = {
  slug: "fivem-server-dying-how-to-revive",
  heroImage: "/images/blog/fivem-server-dying-how-to-revive.webp",
  title: "How to Revive a Dying FiveM Server: Diagnose the Collapse, Rebuild Retention",
  description:
    "A FiveM server rarely dies overnight; it leaks. How to diagnose why your population is collapsing, the revival sequence that works, and when a relaunch beats resuscitation.",
  excerpt:
    "Population collapse follows a pattern: peak nights get shorter, regulars go quiet in Discord, then one week the city just feels empty. Advertising harder at that point pours water into a leaking bucket. Here is the diagnosis-first revival sequence we use with server owners, and the honest test for when a server is better relaunched than revived.",
  publishedAt: "2026-07-10",
  author: {
    name: "Kishi",
    role: "Co-Founder, Quasar Store · Lead Mentor, FiveM Coach by Quasar",
    url: "https://fivemcoach.com/authors/kishi",
  },
  tags: [
    "server-growth",
    "retention",
    "server-owner-path",
    "community",
    "relaunch",
  ],
  category: "Server Growth",
  readingTime: 6,
  primaryQueryCluster: [
    "fivem server dying",
    "fivem server dead",
    "how to revive a fivem server",
    "fivem server population dropping",
    "fivem server losing players",
  ],
  aiAnswerTarget:
    "A dying FiveM server is revived in sequence, not by advertising harder: first diagnose the leak (check day-7 return rate, peak-hour concurrency trend, and whether regulars stopped logging in after a specific event), then fix the retention cause (content drought, staff drama, broken economy, or a friend-group exodus), then relaunch as a content event with a day-two reason to return, and only then restart the growth loop of clips and small creators. If the core friend groups are gone and the concept never had a one-sentence identity, a fresh relaunch under a sharper concept usually beats resuscitation.",
  ctaType: "membership",
  // Template renders relatedLinks[0] only; the growth pillar is already an
  // in-body link, so the blog cross-link takes the rendered slot.
  relatedLinks: [
    {
      label: "How the FiveM server list ranks you",
      href: "/blog/cfx-server-list-ranking-explained",
    },
    {
      label: "How to get players on a FiveM server",
      href: "/blog/how-to-advertise-fivem-server",
    },
  ],
  faq: [
    {
      q: "Should I wipe my FiveM server to bring players back?",
      a: "Only as the headline of a relaunch that also fixes why they left. A wipe is a content event: it spikes returns for about a week. If the retention cause (content drought, drama, broken economy) is still there, the curve resumes exactly where it was, minus some goodwill.",
    },
    {
      q: "How long does it take to revive a dying FiveM server?",
      a: "Diagnosis and the retention fix take one to two weeks, the relaunch event is a weekend, and the growth loop needs four to six weeks of consistent clips and events before the trend line turns. Owners who expect a revival in one announcement usually quit halfway through the only sequence that works.",
    },
    {
      q: "When is a FiveM server too dead to save?",
      a: "When the core friend groups have moved to another city together and your concept never had a one-sentence identity to pull them back to. At that point the Discord, the stack, and your experience are assets for a sharper relaunch, and resuscitating the old brand is the slower path.",
    },
  ],
  body: () => (
    <>
      <p>
        A FiveM server almost never dies overnight. It leaks. Peak nights get
        shorter, the same three regulars carry every scene, Discord goes from
        conversations to announcements, and then one week the city just feels
        empty. By the time most owners search for help, they are two months
        into the leak and reaching for the wrong tool: more advertising.
      </p>

      <PullQuote>
        Advertising a dying server pours new players into the exact
        experience that emptied it. Revival is a sequence: diagnose the leak,
        fix the retention cause, relaunch as an event, then restart the
        growth loop. In that order.
      </PullQuote>

      <h2>First, the autopsy: find out why it is dying</h2>

      <p>
        Population collapse has a small set of root causes, and your data
        already knows which one you have. Before changing anything, check
        three numbers: your day-7 return rate (of the players who joined last
        week, how many came back), your peak-hour concurrency trend over the
        last eight weeks, and the last date your ten most active players
        logged in.
      </p>

      <h3>The four collapse patterns</h3>

      <ul>
        <li>
          <strong>Content drought.</strong> The trend line sags evenly over
          weeks. Nothing broke; there was simply no reason to log in tonight
          instead of next week. Common after an intense launch month when the
          event cadence stopped.
        </li>
        <li>
          <strong>Drama exodus.</strong> The line steps down sharply on a
          date. Check what happened that week: a staff ban gone public, a
          gang war ruling, a leaked mod-chat screenshot. Players leave in
          groups, and they usually name the reason in their goodbye messages.
        </li>
        <li>
          <strong>Broken economy or meta.</strong> Returning players log in,
          play one session, and do not come back. Usually inflation (money
          means nothing), a pay-to-progress perception, or one dominant
          strategy that made every other playstyle pointless.
        </li>
        <li>
          <strong>Friend-group migration.</strong> FiveM populations are
          clusters of friend groups, not individuals. When one whole cluster
          moves to another city, the server can lose a third of its
          population in a week while nothing was wrong with the server
          itself.
        </li>
      </ul>

      <h2>Why &ldquo;advertise more&rdquo; fails here</h2>

      <p>
        New players joining a half-empty city with a broken retention loop do
        not stack; they bounce. Worse, they bounce with a first impression,
        and FiveM discovery runs on recommendations. Fix the bucket before
        the faucet: a server that retains 40 percent of new players at day 7
        grows on word of mouth alone, while below 15 percent no amount of
        promotion holds the line. Upvotes and server-list position feed the
        top of the funnel, and that funnel matters again after the leak is
        fixed, not before.
      </p>

      <h2>The revival sequence</h2>

      <h3>1. Fix the specific leak, not everything</h3>

      <p>
        Content drought gets an event cadence (weekly, predictable,
        published in Discord). Drama exodus gets a public reset: name the
        problem, state the new rule, and show a staff decision that proves
        it. A broken economy gets a targeted correction, either a partial
        rebalance or a full wipe framed as a season. Friend-group migration
        gets direct outreach to the cluster leaders with something concrete
        that is new, not a plea.
      </p>

      <h3>2. Relaunch as a content event, not an apology</h3>

      <p>
        The relaunch needs a date, a headline change players can describe in
        one sentence, and a day-two reason to return: an opening storyline,
        a city-wide event, a new district or season. A wipe can be that
        headline if the economy was the leak. An announcement that the
        server is &ldquo;back and better&rdquo; with nothing describable is not a
        relaunch, it is a ping.
      </p>

      <h3>3. Win back the people who already liked it once</h3>

      <p>
        Your churned players are the cheapest population you will ever
        recover: they already installed FiveM, joined your Discord, and made
        friends in your city. One targeted announcement that names what
        changed and when the relaunch event happens outperforms any
        server-list spend. Send it once; a server that pings weekly trains
        everyone to mute it.
      </p>

      <h3>4. Restart the growth loop</h3>

      <p>
        Only now does acquisition pay again: clips from the relaunch event,
        small creators invited for opening weekend, and the compounding loop
        of moments feeding short-form content. That system is its own
        playbook, covered in our{" "}
        <Link
          href="/blog/how-to-advertise-fivem-server"
          className="text-accent underline hover:text-accent-hover"
        >
          guide to getting players on a FiveM server
        </Link>
        , and everything in it works twice as well on a server whose
        retention leak is fixed.
      </p>

      <h2>The honest fork: revive or relaunch fresh</h2>

      <p>
        Some servers are better relaunched than revived. The test: if your
        core friend groups have migrated together, your concept never had a
        one-sentence identity, and the brand is associated with the drama
        that killed it, then the Discord, the script stack, and everything
        you learned are assets for a sharper new concept. Owners treat
        folding as failure; operators treat it as moving the assets to a
        better position. What you should not do is limp along for six months
        hoping the old population drifts back on its own. It does not.
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};

const ADVERTISE_SERVER_POST: BlogPost = {
  slug: "how-to-advertise-fivem-server",
  heroImage: "/images/blog/how-to-advertise-fivem-server.webp",
  title: "How to Advertise a FiveM Server: A Measured Channel Plan",
  description:
    "A measurement-first planning guide for testing short-form clips, creators, Cfx.re discovery surfaces, community partnerships, listings, and paid promotion.",
  excerpt:
    "This guide treats channel order as an unmeasured operating heuristic. Define the audience and next step, tag each source, and compare qualified joins and return behavior before increasing effort or spend.",
  publishedAt: "2026-07-12",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: [
    "server-growth",
    "advertising",
    "server-discovery",
    "community",
    "server-owner-path",
  ],
  category: "Server Growth",
  readingTime: 8,
  primaryQueryCluster: [
    "how to advertise a fivem server",
    "where to advertise fivem server",
    "fivem server advertising",
    "how to promote a fivem server",
    "fivem server promotion",
  ],
  aiAnswerTarget:
    "Plan FiveM server promotion as a set of measured channel tests. Cfx.re documents Server Bazaar and Portal Upvote surfaces; clips, creator collaborations, community partnerships, listings, and paid promotion are additional hypotheses to evaluate with tagged links, a defined observation window, qualified joins, and return behavior. The order is an unmeasured operating heuristic, not an acquisition guarantee or universal cadence.",
  ctaType: "membership",
  relatedLinks: [
    {
      label: "How the FiveM server list ranks you",
      href: "/blog/cfx-server-list-ranking-explained",
    },
    {
      label: "How to get players on a FiveM server",
      href: "/blog/how-to-advertise-fivem-server",
    },
    {
      label: "We build your FiveM server for you",
      href: "/services#packages",
    },
  ],
  evidenceNotes: [
    "Cfx.re Portal Upvote products (Recurring and Burst) and list-ordering mechanics are documented by Cfx.re; the sourced breakdown is in our server-list ranking guide.",
    "The Server Bazaar category and its one-topic-per-community rule are published on forum.cfx.re (Server Bazaar rules thread).",
    "Channel ordering and review cadence are unmeasured operating heuristics, not platform-published acquisition statistics or guarantees.",
  ],
  faq: [
    {
      q: "Where is the best place to advertise a FiveM server?",
      a: "There is no universal best channel in this evidence record. Cfx.re documents Server Bazaar and Portal Upvotes; clips, creators, community partnerships, listings, and paid promotion should be separate tagged tests whose qualified joins and return behavior you compare.",
    },
    {
      q: "Do FiveM server listing sites actually bring players?",
      a: "This page has no comparative referral or retention dataset for listing sites. Keep each listing accurate, use a distinct tagged destination where permitted, and compare attributed qualified joins and return behavior with your other tests.",
    },
    {
      q: "Are paid ads worth it for a FiveM server?",
      a: "Only a controlled test against your audience and onboarding path can answer that. Set a capped budget, one audience, one destination, and a decision rule before launch; do not infer that ads or creator work will win without comparable attribution.",
    },
    {
      q: "How often should I promote my FiveM server?",
      a: "Choose a cadence your team can execute and review without sacrificing server operations. This page does not claim a universal posting frequency; record each activity and review comparable channel evidence on a schedule set before the test.",
    },
  ],
  body: () => (
    <>
      <p>
        Promotion surfaces are easy to list and harder to compare. Treat each
        surface as a hypothesis with one audience, destination, attribution
        method, observation window, and decision rule. This article&apos;s channel
        order is an unmeasured operating heuristic, not evidence that one
        channel causes acquisition or retention.
      </p>

      <PullQuote>
        Tag the source, define a qualified join, observe return behavior, and
        increase effort only when the same channel produces evidence you can
        compare.
      </PullQuote>

      <h2>Readiness checks before a channel test</h2>

      <p>
        First, write the audience, server promise, and action the channel asks
        a visitor to take. Second, walk through the destination and onboarding
        path on a clean account, recording any blocked or ambiguous step.
        Third, choose the measures you will review, such as attributed joins,
        completed onboarding, first session, and return behavior, without
        assigning a universal pass threshold. For a broader operating review,
        use our{" "}
        <Link
          href="/for/existing-servers"
          className="text-accent underline hover:text-accent-hover"
        >
          existing-server path
        </Link>
        .
      </p>

      <h2>Organic and community channels to test</h2>

      <h3>Short-form clips: TikTok, YouTube Shorts, Reels</h3>

      <p>
        Test clips built from moments your publishing permissions allow. Give
        each platform or format a distinct tagged destination, record the date
        and creative, and compare attributed actions over the same observation
        window. This page does not claim a posting frequency or persistent
        algorithmic distribution.
      </p>

      <h3>Creator collaborations</h3>

      <p>
        Choose candidates by audience, language, region, disclosure terms, and
        whether the server experience fits their content. Agree the deliverable
        and tagged destination in writing. Compare the resulting evidence with
        other channels; follower count alone is not an outcome measure.
      </p>

      <h3>One maintained thread in the Cfx.re forums</h3>

      <p>
        The official Cfx.re forums have a dedicated advertising category,
        Server Bazaar, and its published rules allow one topic per community.
        Follow the current rules and use the topic as a factual public record:
        describe the server, link the current destination, and post material
        updates. Track attributed actions instead of treating thread age as
        evidence of player trust or server longevity.
      </p>

      <h3>Discord partnerships and community presence</h3>

      <p>
        Before proposing a community placement, check its current promotion
        rules, audience fit, disclosure requirements, and moderation policy.
        Use a tagged destination where allowed and record the placement as its
        own test. Do not infer endorsement, trust, or acquisition from access
        to another community.
      </p>

      <h2>Paid and listing surfaces to test</h2>

      <h3>Cfx.re Portal Upvotes</h3>

      <p>
        Cfx.re documents Recurring and Burst Upvote products in its Portal.
        Verify the current mechanics, eligibility, and terms before purchase;
        this article does not claim a resulting position or player outcome. A
        separate explanation of the documented surface is available in{" "}
        <Link
          href="/blog/cfx-server-list-ranking-explained"
          className="text-accent underline hover:text-accent-hover"
        >
          how the FiveM server list actually ranks you
        </Link>
        . If you test a paid placement, set the observation window and decision
        rule before buying it.
      </p>

      <h3>Third-party listing and voting sites</h3>

      <p>
        Keep third-party listings accurate, with a current description and
        destination. Use separate attribution where the site permits it and
        record the resulting actions. This page has no comparative listing-site
        traffic or retention dataset.
      </p>

      <h3>Paid ads</h3>

      <p>
        A paid-ad test should name one audience, creative, destination, capped
        budget, attribution window, and stop rule. Compare it with creator or
        community work only when the measurement definitions are equivalent.
        No channel is declared the winner without that evidence.
      </p>

      <h2>A review cadence the operator can sustain</h2>

      <p>
        Assign an owner, activity log, review date, and decision rule to each
        test. The cadence should fit the team&apos;s actual operating capacity and
        may differ by channel. Record material Server Bazaar updates, creator
        work, listing checks, and paid placements without implying a universal
        frequency.
      </p>

      <KeyFact label="Cadence rule">
        This is an operating heuristic, not a measured acquisition guarantee.
        Use the cadence set before the test, then keep, change, or stop it from
        the recorded evidence.
      </KeyFact>

      <h2>What not to do</h2>

      <ul>
        <li>
          <strong>Mass DMs and server spam.</strong> They get you banned from
          Follow each platform&apos;s rules and contact people only with the
          required permission; do not use unsolicited volume as a channel test.
        </li>
        <li>
          <strong>Buying fake Discord members.</strong> A purchased account
          count does not measure qualified joins, completed onboarding, or
          return behavior.
        </li>
        <li>
          <strong>Advertising into a leak.</strong> If the population is
          sliding, run the{" "}
          <Link
            href="/blog/fivem-server-dying-how-to-revive"
            className="text-accent underline hover:text-accent-hover"
          >
            revival sequence
          </Link>{" "}
          first and establish a baseline before increasing acquisition effort.
        </li>
        <li>
          <strong>Promising what the city does not deliver.</strong> Keep the
          creative, destination, onboarding, and current server experience
          consistent so the test measures the offer you actually operate.
        </li>
      </ul>

      <h2>When the server itself is the bottleneck</h2>

      <p>
        If the readiness walkthrough or baseline measurements expose a server
        issue, record that issue separately from channel performance. For a
        qualified hands-on implementation scope,{" "}
        <Link
          href="/services#packages"
          className="text-accent underline hover:text-accent-hover"
        >
          review the FiveM server services
        </Link>{" "}
        and its current boundaries before deciding.
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};

const MONETIZATION_RULES_POST: BlogPost = {
  slug: "fivem-monetization-rules",
  heroImage: "/images/blog/fivem-cfx-monetization-rules.webp",
  title:
    "FiveM Monetization Rules in 2026: What You Can and Cannot Sell on Your Server",
  description:
    "A dated, plain-language reading of Cfx.re and Tebex monetization policies. Verify the current official text before publishing or changing a package.",
  excerpt:
    "This is our plain-language reading of the Creator Platform License Agreement, official Cfx.re documentation, and the Tebex Acceptable Use Policy as reviewed in July 2026. It is not legal advice, and the current official text controls.",
  publishedAt: "2026-07-12",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: [
    "monetization",
    "tebex",
    "cfx-rules",
    "compliance",
    "server-owner-path",
  ],
  category: "Monetization",
  readingTime: 8,
  primaryQueryCluster: [
    "fivem monetization rules",
    "what can you sell on a fivem server",
    "is fivem pay to win allowed",
    "cfx tebex rules",
    "can you sell cars on a fivem server",
  ],
  aiAnswerTarget:
    "Our July 2026 plain-language reading is that FiveM server monetization must use Tebex and stay within the current Cfx.re, Rockstar, and Tebex terms. The reviewed texts prohibit or restrict real-money gambling and cash-out, chance-based purchases, virtual-currency sales, Rockstar-created content, certain advertising and sponsorships, crypto or NFTs, third-party resale, real-world intellectual property, and undefined benefits. This is not legal advice: verify the current official text, your rights, and the exact package before publishing.",
  ctaType: "membership",
  relatedLinks: [
    {
      label: "FiveM Tebex monetization pillar",
      href: "/blog/fivem-monetization-rules",
    },
    {
      label: "Tebex store review checklist",
      href: "/blog/tebex-store-review-checklist-fivem",
    },
    {
      label: "How to price FiveM scripts on Tebex",
      href: "/blog/how-to-price-fivem-scripts-on-tebex",
    },
    { label: "Run the free server checkup", href: "/checkup" },
  ],
  evidenceNotes: [
    "Creator Platform License Agreement, last updated January 12, 2026, served from fivem.net/terms (static.cfx.re PDF), fetched and read in full on July 12, 2026; the prohibited-methods list quoted here is section 3.1, the storefront disclaimer and contact requirements are section 2.3, and the enforcement language is section 7.2.",
    "The Tebex-only payment rule is quoted from the official Cfx.re Docs page 'Setting up a Tebex Store' (docs.fivem.net), fetched July 12, 2026.",
    "Tebex Acceptable Use Policy clauses 1.2 through 3.2 (tebex.io) and Tebex creator documentation on intellectual property (docs.tebex.io), fetched July 12, 2026.",
    "Asset escrow mechanics from the official Cfx.re announcement 'Introducing Asset Escrow for your resources' (forum.cfx.re, November 2021) and the Tebex partnership announcement (forum.cfx.re), fetched July 12, 2026.",
    "This article is our operating reading as of July 12, 2026, not legal advice. Rockstar's 'Roleplay (RP) Servers' support article is incorporated into the PLA as a Creator Policy; read the current version on support.rockstargames.com before publishing packages.",
  ],
  faq: [
    {
      q: "Do I have to use Tebex to monetize a FiveM server?",
      a: "The official Cfx.re documentation reviewed in July 2026 identifies Tebex as the authorized monetization partner and says use of another platform or payment provider violates the Platform License Agreement. Verify the current wording and how it applies to the exact benefit before accepting payment.",
    },
    {
      q: "Can you sell cars on a FiveM server?",
      a: "Our reading distinguishes content you created or have rights to use from Rockstar-created content, third-party files, and real-world intellectual property. Verify the current Cfx.re and Tebex terms plus every relevant license before listing a vehicle benefit; this page cannot approve a specific asset.",
    },
    {
      q: "Is pay to win allowed on FiveM servers?",
      a: "The reviewed texts do not use that phrase, but they do address virtual-currency sales, chance-based rewards, cash-out, and items that affect core gameplay. Review the exact mechanic against the current policies and obtain legal advice where needed; this page makes no retention or revenue prediction.",
    },
    {
      q: "Can I sell priority queue on my FiveM server?",
      a: "Our July 2026 reading places clearly described queue priority within the on-server perks or ranks category, but policies can change and the complete package still matters. Verify the current text and describe the benefit precisely before publishing.",
    },
    {
      q: "What happens if a FiveM store breaks the monetization rules?",
      a: "The reviewed Tebex policy describes disabling a webstore and limiting access to funds after a verified breach. The Platform License Agreement reserves defined Adverse Action. The actual process and remedy depend on the current terms and facts; this page does not predict an enforcement outcome.",
    },
  ],
  body: () => (
    <>
      <p>
        Server owners need to identify which policies and licenses apply before
        listing a paid benefit. This guide is our plain-language reading of
        the current texts as of July 2026, with every claim tied to a source
        we pulled and read: the Creator Platform License Agreement, the
        official Cfx.re docs, and the Tebex Acceptable Use Policy. It is not
        legal advice, and platform policy changes, so treat this page as the
        map and the official texts as the territory.
      </p>

      <PullQuote>
        Our July 2026 reading: use Tebex, define each benefit, and verify your
        rights and the current restrictions on chance, cash-out, virtual
        currency, Rockstar-created content, and third-party intellectual
        property before publishing.
      </PullQuote>

      <h2>Where the rules actually live</h2>

      <p>
        This review uses three sources for a FiveM server store. The{" "}
        <strong>Creator Platform License Agreement</strong>, the PLA, is the
        main platform agreement in this review: fivem.net/terms served a
        version last updated January 12, 2026. The{" "}
        <a href="https://docs.fivem.net/docs/server-manual/setting-up-a-tebex-store/" className="text-accent underline hover:text-accent-hover" rel="nofollow noopener" target="_blank">official Cfx.re docs</a> settle the payment question in
        one line: Tebex is the authorized monetization partner for the Cfx.re
        platform, and &ldquo;the use of any other platform or payment provider
        is prohibited and is a violation of the Platform License
        Agreement.&rdquo; The{" "}
        <a href="https://www.tebex.io/terms-creator-agreement/acceptable-use-policy" className="text-accent underline hover:text-accent-hover" rel="nofollow noopener" target="_blank">Tebex Acceptable Use Policy</a>{" "}
        then constrains what the store may list. The{" "}
        <a href="https://fivem.net/terms" className="text-accent underline hover:text-accent-hover" rel="nofollow noopener" target="_blank">PLA</a>{" "}
        also names
        Rockstar&apos;s Roleplay Server Policy as a binding Creator Policy, so
        put the current version of{" "}
        <a href="https://support.rockstargames.com/articles/115009494848/Roleplay-RP-Servers" className="text-accent underline hover:text-accent-hover" rel="nofollow noopener" target="_blank">that article</a>{" "}
        on your reading list as well;
        this guide covers the two texts we verified line by line.
      </p>

      <h2>Restrictions in the reviewed text</h2>

      <p>
        Section 3.1 of the reviewed PLA lists prohibited monetization methods
        for a Custom Server. In plain language:
      </p>

      <ul>
        <li>
          <strong>Cash-out and real-money gambling.</strong> The agreement text
          prohibits the reviewed cash-out mechanics and names real-money casino
          games including slot machines, blackjack, and poker.
        </li>
        <li>
          <strong>Loot boxes and chance mechanics.</strong> The reviewed restriction
          covers loot boxes, gacha, random drawings, and functionally similar
          mechanics, and it applies even when players buy them with in-game
          currency rather than real money. Verify the current definition against
          the exact package.
        </li>
        <li>
          <strong>Virtual-currency sales.</strong> The reviewed agreement
          prohibits selling in-game virtual currency for real money.
        </li>
        <li>
          <strong>Rockstar-created content.</strong> The reviewed agreement
          prohibits selling Virtual Items created by Rockstar. Verify ownership
          and license rights for every asset separately.
        </li>
        <li>
          <strong>Brand servers, sponsorships, and in-game ads.</strong>{" "}
          The reviewed agreement includes restrictions on operating for or with
          third-party brands and on paid promotions in server content.
        </li>
        <li>
          <strong>Crypto and NFTs.</strong> The reviewed agreement names these
          categories explicitly.
        </li>
        <li>
          <strong>Third-party resale.</strong> The reviewed agreement restricts
          storefronts that aggregate and sell third-party Server Content.
        </li>
      </ul>

      <p>
        Tebex&apos;s own policy adds a second layer: nothing convertible to
        real-world currency, cash-prize or play-to-earn setups, and real-world
        intellectual property restrictions. Its examples address brand names,
        imitations, and logo-stripped lookalike vehicles or weapons. Verify the
        current text and the rights attached to the exact asset; this guide
        cannot determine infringement.
      </p>

      <h2>Categories to verify before listing</h2>

      <p>
        The reviewed Tebex policy describes on-server perks or ranks, while the
        wider policy set limits intellectual property, chance, currency, and
        other mechanics. For cosmetics, vehicles, slots, queue position,
        recognition, roles, or bundled memberships, verify the current policy,
        your rights, the defined benefit, and the delivery behavior. This is a
        review checklist, not approval of any example. The related operating
        guide is our{" "}
        <Link
          href="/blog/fivem-monetization-rules"
          className="text-accent underline hover:text-accent-hover"
        >
          Tebex monetization guide
        </Link>
        , and the page-by-page audit lives in the{" "}
        <Link
          href="/blog/tebex-store-review-checklist-fivem"
          className="text-accent underline hover:text-accent-hover"
        >
          Tebex store review checklist
        </Link>
        .
      </p>

      <h2>Is pay to win allowed on FiveM?</h2>

      <p>
        The honest nuance: none of the texts we fetched uses the phrase
        &ldquo;pay to win.&rdquo; The reviewed texts instead address in-game
        money sales, chance-based rewards, cash-out, and related mechanics.
        Tebex&apos;s policy goes a step
        further and excludes items that &ldquo;impact core gameplay or other
        servers,&rdquo; wording that requires a package-level review. Do not
        infer approval from the absence of the phrase. Document the mechanic
        and obtain appropriate advice where the current text remains ambiguous.
        This article makes no claim about the package&apos;s revenue or retention
        effect.
      </p>

      <h2>Storefront details to verify</h2>

      <ul>
        <li>
          <strong>Say who you are.</strong> PLA section 2.3 requires every
          website and storefront tied to a server to identify the operator and
          provide a valid contact email.
        </li>
        <li>
          <strong>Carry the disclaimer.</strong> The same section requires a
          clear line substantially similar to: &ldquo;[CUSTOM SERVER NAME] IS NOT
          APPROVED, SPONSORED, OR ENDORSED BY ROCKSTAR GAMES.&rdquo;
        </li>
        <li>
          <strong>Stop calling packages donations.</strong> Tebex clause 1.8
          requires every product to provide a defined benefit and says
          packages that deliver perks &ldquo;should not be described as
          donations.&rdquo; The donation label is not a safe harbor; on Tebex
          it is itself a policy problem.
        </li>
        <li>
          <strong>Describe deliverables exactly.</strong> The AUP requires
          specific, defined benefits in every product description. Vague perk
          names are a compliance issue before they are a conversion issue.
        </li>
        <li>
          <strong>Watch licensed music.</strong> PLA section 2.4 prohibits
          distributing licensed musical works through the platform, worth
          remembering before a DJ perk streams real tracks.
        </li>
      </ul>

      <KeyFact label="Delivery note">
        Cfx.re documents asset escrow for supported resources: files can be
        associated with the buyer&apos;s license key and managed through the
        Cfx.re Portal. Verify the asset&apos;s current delivery method, license,
        transfer rights, and seller authorization before purchase.
      </KeyFact>

      <h2>What the reviewed enforcement text says</h2>

      <p>
        Tebex states that after a verified breach it may disable the webstore
        and limit access to associated funds. The Platform License Agreement
        reserves defined Adverse Action involving an account, content, or a
        Custom Server. Read the current clauses for the complete conditions;
        the actual process and remedy depend on the facts, and this guide does
        not predict enforcement, refunds, disputes, or key status.
      </p>

      <h2>Run a package-level review</h2>

      <p>
        For each package, record the operator, contact details, disclaimer,
        benefit, delivery test, price, refund and support terms, rights evidence,
        and the policy version reviewed. Passing that checklist does not provide
        legal assurance or guarantee a platform decision. If you also sell
        scripts as a creator, use the same evidence discipline with{" "}
        <Link
          href="/blog/how-to-price-fivem-scripts-on-tebex"
          className="text-accent underline hover:text-accent-hover"
        >
          how to price FiveM scripts on Tebex
        </Link>
        . And if you want a second pair of eyes on the whole setup before you
        publish a single package, run the free{" "}
        <Link
          href="/checkup"
          className="text-accent underline hover:text-accent-hover"
        >
          server checkup
        </Link>{" "}
        to organize the next review step.
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};

const SERVER_READY_POST: BlogPost = {
  slug: "is-your-fivem-server-ready-to-go-live",
  heroImage: "/images/blog/is-your-fivem-server-ready-to-go-live.webp",
  ogImage:
    "https://fivemcoach.com/images/blog/is-your-fivem-server-ready-to-go-live.webp",
  title: "Is Your FiveM Server Ready to Go Live? Here's How to Know",
  description:
    "The five pre-launch checks that decide if your FiveM server is actually ready to go live: performance, script stability, onboarding, economy, and community.",
  excerpt:
    "\"Looks ready\" and \"is ready\" are two different things, and the gap between them is where most launches collapse. This guide walks the five areas that decide if your FiveM server is actually ready to go live: performance benchmarks, script stability, player onboarding, economy balance, and community infrastructure.",
  publishedAt: "2026-07-12",
  updatedAt: "2026-07-12",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: [
    "server-launch",
    "launch-readiness",
    "fivem-audit",
    "server-performance",
    "script-stability",
  ],
  category: "Launch Readiness",
  readingTime: 11,
  primaryQueryCluster: [
    "how do i know if my fivem server is ready to go live",
    "is my fivem server ready to launch",
    "fivem server launch checklist",
    "fivem pre-launch checks",
    "fivem server readiness audit",
  ],
  aiAnswerTarget:
    "A FiveM server is ready to go live only when five areas pass: performance (tick time under 50ms under simulated load, adequate RAM and a high-clock CPU on NVMe storage), script stability (no duplicate resource names, conflicting exports, missing dependencies, or bad load order), player onboarding (a clean first-join flow), economy balance (payout ratios that resist inflation and survive dupe testing), and community infrastructure (a structured Discord, tiered staff, and logged moderation).",
  ctaType: "fix-order",
  relatedLinks: [
    {
      label: "How To Audit Script Compatibility Before Launch",
      href: "/blog/audit-fivem-script-compatibility-before-launch",
    },
    { label: "The 7-Day FiveM Server Launch Playbook", href: "/blog/7-day-fivem-server-launch-playbook" },
    { label: "Start a Server X-Ray Audit", href: "/audit" },
  ],
  evidenceNotes: [
    "Hardware ranges are practical baselines for ESX/QBCore RP stacks and vary with resource count, MLO density, and OneSync config; benchmark your own stack under load.",
    "Use this before a public launch, a framework migration, or a large script purchase.",
  ],
  faq: [
    {
      q: "How do I know if my FiveM server is ready to go live?",
      a: "Your server is ready when all five checks pass: performance holds a tick time under 50ms under simulated load, no script conflicts remain in the logs, the first-join flow completes without errors, the economy survives dupe and payout testing, and your Discord, staff, and moderation logs are in place. If any area fails, fix it before opening.",
    },
    {
      q: "What tick time should a FiveM server maintain?",
      a: "Keep server tick time below 50ms. Open the resource monitor with Ctrl + Alt + R or resmon 1 in the F8 console and watch per-resource CPU and memory. A resource that consistently spikes will not absorb live player load, so fix the spike before launch.",
    },
    {
      q: "How much RAM does a FiveM server need?",
      a: "For 32 players, 8 GB is the floor and 16 GB is the practical baseline. For 64 players, 16 to 32 GB is common on full RP stacks. 128-player servers vary widely with 24 GB as a lean minimum and 32 to 64 GB common on heavy RP stacks. Single-core clock speed matters more than core count, and NVMe storage is non-negotiable.",
    },
    {
      q: "How do I stop economy inflation on my FiveM server?",
      a: "Map payout ratios so criminal jobs pay more than legal work but carry real risk, keep starting cash low, and track total money in circulation weekly with SELECT SUM(bank + money) FROM players. If money grows faster than player count, cut payouts or add money sinks like fuel, maintenance, and property taxes.",
    },
  ],
  body: () => (
    <>
      <p>
        If you are asking <em>how do I know if my FiveM server is actually ready
        to go live</em>, you are already asking the right question, because
        "looks ready" and "is ready" are two completely different things, and the
        gap between them is exactly where most launches collapse.
      </p>
      <p>
        The early hours and days after going public are critical. Crashes, player
        bleed, and broken first impressions rarely happen because operators did
        not care. They happen because the unglamorous pre-launch checks got
        skipped in the rush to open. Performance was not baselined. Script
        conflicts were hiding. The economy had a payout gap that players found in
        20 minutes. The Discord had no real structure.
      </p>
      <p>
        This guide covers the five areas that determine whether your server is
        actually ready: performance, script stability, player onboarding, economy
        balance, and community infrastructure. Work through each section
        honestly. By the end, you will know exactly where you stand.
      </p>

      <h2>1. Performance benchmarks: is the hardware actually ready</h2>
      <h3>Minimum hardware specs by player slot count</h3>
      <p>
        FiveM is far more demanding on hardware than most operators expect,
        especially once you layer in a full ESX or QBCore framework with jobs,
        economy, and custom assets. For a 32-player server, 8 GB is the absolute
        floor, but 16 GB is the practical baseline; any standard RP framework will
        push the lower limit fast. For 64 players, most hosts recommend 16 to 32
        GB of RAM (32 GB is common for full RP stacks) paired with a high-clock
        CPU. 128-player servers vary widely depending on resource count, MLO
        density, and OneSync configuration, with 24 GB as a functional minimum for
        lean setups and 32 to 64 GB common on heavy RP stacks.
      </p>
      <p>
        Single-core clock speed matters more than core count for FiveM. Higher
        clock speeds (4.5 GHz and above) deliver smoother script execution than a
        high core count at lower speeds. NVMe SSD storage is non-negotiable.
        Standard SSDs cause texture hitching and slow MLO loads that players
        notice immediately and blame on "server lag." For an overview of
        recommended hardware and configuration, see the{" "}
        <a
          href="https://supercraft.host/wiki/fivem/server_requirements/"
          className="text-accent underline hover:text-accent-hover"
          rel="nofollow noopener"
          target="_blank"
        >
          FiveM server requirements
        </a>
        .
      </p>
      <KeyFact label="Hardware rule">
        Single-core clock speed and NVMe storage decide smoothness more than raw
        core count. A tick time under 50ms on your real stack beats any spec sheet.
      </KeyFact>
      <h3>Reading your tick rate and spotting the bottleneck early</h3>
      <p>
        A healthy server maintains a tick time below 50ms. Open the resource
        monitor by pressing <code>Ctrl + Alt + R</code> or typing{" "}
        <code>resmon 1</code> in the F8 console, and you will see real-time CPU
        and memory usage per resource. If any resource is consistently spiking,
        the server cannot absorb live player load. Fix the spike before opening
        the doors.
      </p>
      <h3>Simulating player load before opening the server</h3>
      <p>
        Create a simple Lua test resource in your <code>resources</code> folder
        that registers a command to spawn synthetic peds and vehicles. Connect as
        a single client, run <code>testload:peds 100</code> and{" "}
        <code>testload:vehicles 50</code>, and watch your tick rate. If
        performance holds under that synthetic load, your hardware baseline is
        solid. Baseline on an empty server first, then scale the test up so you
        understand exactly where the hardware starts to strain. For
        recommendations on tools and methodologies to run realistic load tests,
        consult a curated list of{" "}
        <a
          href="https://testguild.com/load-testing-tools/"
          className="text-accent underline hover:text-accent-hover"
          rel="nofollow noopener"
          target="_blank"
        >
          load-testing tools
        </a>{" "}
        and FiveM's own{" "}
        <a
          href="https://fivemdocs.com/performance/testing"
          className="text-accent underline hover:text-accent-hover"
          rel="nofollow noopener"
          target="_blank"
        >
          performance testing
        </a>{" "}
        guidance.
      </p>

      <h2>2. Script stability checks that separate a stable server from a crash-prone one</h2>
      <h3>The conflicts that kill servers at the worst possible moment</h3>
      <p>
        Four issues account for the majority of pre-launch crashes: duplicate
        resource names (two scripts with the same folder name), conflicting
        exports (two scripts both exporting a function like{" "}
        <code>getInventory</code>), missing dependencies, and incorrect load
        order. These problems almost always hide during solo testing. The moment
        multiple players trigger simultaneous events, the conflicts surface,
        usually during peak hours on launch day. If your server keeps crashing
        once public traffic begins, a focused troubleshooting guide can help
        identify common root causes and fixes like lifecycle hooks, race
        conditions, or misconfigured resources; see a practical breakdown in this{" "}
        <a
          href="https://space-node.net/blog/fivem-server-crashing-complete-fix-2026"
          className="text-accent underline hover:text-accent-hover"
          rel="nofollow noopener"
          target="_blank"
        >
          FiveM server crashing, complete fix (2026)
        </a>
        .
      </p>
      <p>
        Your <code>server.cfg</code> load order should follow a clear sequence:
        core framework first, then dependencies like <code>oxmysql</code>, then
        base systems like inventory and phone, then job systems, then vehicles,
        and maps last. Any deviation creates timing failures that Lua errors often
        describe in confusing ways.
      </p>
      <h3>How to read your server logs like an operator</h3>
      <p>
        Open <code>CitizenFX.log</code> and your console output and look for
        repeating <code>SCRIPT ERROR</code> patterns. Every Lua error names the
        resource and the line number where the failure occurred. The diagnostic
        pattern is straightforward: find the repeating error, trace it to a
        specific resource name and line, then fix or replace that script. Nil
        access errors mean a variable is being called before it exists. "Missing
        export" errors mean a dependency loaded out of order or was not installed.
      </p>
      <h3>The bisect method for isolating a crashing resource</h3>
      <p>
        When logs point to multiple suspects, use the bisect method. Boot from a
        minimal <code>server.cfg</code> that contains only your database driver,
        core framework, chat, and spawn handler. If the server is stable, add
        resources back in batches and test after each addition. The crash
        reappears the moment you add the problem resource. This is faster than
        guessing and more reliable than chasing log output that does not clearly
        identify the cause.
      </p>

      <h2>3. Onboarding checks: what the first join actually delivers</h2>
      <h3>What the first 10 minutes need to deliver</h3>
      <p>
        Most operators test scripts in isolation. They confirm that the job shop
        works, that inventory opens, that vehicles spawn. What they do not do is
        walk through the complete new player flow from a fresh connection with
        zero character data. That blind spot is where first impressions break
        down.
      </p>
      <p>
        A complete first-join experience requires all of the following working
        without errors: character creation that completes cleanly, a functional
        tutorial or spawn intro that does not leave players in a black screen,
        working job selection UI, and a fully intact HUD. If any part of that flow
        fails, many new players will disconnect and may not return. They will not
        file a support ticket first.
      </p>
      <h3>Whitelist and permission behavior that actually works</h3>
      <p>
        Before going live, test your whitelist enforcement with a non-whitelisted
        connection. Confirm the rejection message appears correctly and that the
        player cannot bypass it. Verify that admin permission tiers are locked
        down: moderators should not have access to permanent bans, and basic staff
        should not be able to run server-side commands meant for senior admins.
        Check your server browser listing as well: confirm the correct tags are
        set, the public or private status is accurate, and that the port is open
        and forwarding correctly. Test joining from an external network and verify
        the server appears as expected in the FiveM client browser, then consult
        the current FiveM documentation for exact port and tag configuration
        procedures.
      </p>

      <h2>4. Economy balance tests most operators skip before going live</h2>
      <h3>Job payout ratios and inflation prevention</h3>
      <p>
        Map out your full payout structure before launch. Your entry-level legal
        jobs set the baseline hourly income, and everything else should scale from
        there. Criminal jobs should pay more than legal work but carry real risk.
        If a new player running a basic delivery job earns close to what an
        experienced player earns running a heist, your economy will collapse
        within weeks. Players will find the fastest money loop and grind it rather
        than engaging with the roleplay you built.
      </p>
      <p>
        Set your starting cash low enough that players can cover food and
        transport but cannot buy a car on day one. Then track total money in
        circulation using a simple SQL query:{" "}
        <code>SELECT SUM(bank + money) FROM players</code>. Run this weekly. If
        total money grows faster than player count, you have inflation; adjust
        payouts or introduce stronger money sinks like fuel costs, vehicle
        maintenance, property taxes, and business expenses.
      </p>
      <KeyFact label="Inflation check">
        Track <code>SELECT SUM(bank + money) FROM players</code> weekly. Money
        that grows faster than your player count is inflation, not success.
      </KeyFact>
      <h3>Finding the exploits before your players do</h3>
      <p>
        <strong>Actively try to break your own economy before launch.</strong> Run
        dupe tests. Spam rapid transactions. Stress test the inventory system with
        simultaneous inputs from multiple clients. Bugs found before launch cost
        you an hour of testing. Bugs found after launch cost you players, and
        players who find exploits do not report them. They use them and tell their
        friends.
      </p>
      <p>
        Getting the backend right matters just as much as the in-game systems.
      </p>

      <h2>5. The community infrastructure your server needs on day one</h2>
      <h3>Discord structure and staff readiness</h3>
      <p>
        A server without functional Discord and staff systems is not a launch. It
        is a soft open with no safety net. Your Discord needs a minimum set of
        functional channels before you go public: a rules channel, an
        announcements channel, a whitelist application flow, a support ticket
        system, and a bug report channel. Each serves a different function, and
        collapsing them into one general channel guarantees that reports get
        buried and staff burn out within the first week.
      </p>
      <p>
        <strong>Do not add staff quickly just to have numbers.</strong> Every role
        needs a documented scope: admins enforce rules, moderators handle chat and
        atmosphere, support handles tickets and player issues. Aim for at least 20
        to 50 active Discord members before going fully public so there is a
        baseline community to sustain momentum on launch day. Staff who do not
        know the server's rules cannot enforce them consistently, and players
        notice inconsistent moderation fast.
      </p>
      <h3>Admin tools, ban systems, and moderation workflows</h3>
      <p>
        Confirm that txAdmin or your custom staff panel is configured with tiered
        permissions before live traffic begins. Moderators should not be able to
        issue permanent bans. Owners should not have to manually handle every
        report. A working admin action log is non-negotiable: when a player
        contests a ban, you need a timestamped record of what happened and who
        acted. Players tolerate strict moderation. They do not tolerate arbitrary
        moderation, and without logs, every enforcement decision becomes a debate.
      </p>

      <h2>When a self-assessment is not enough to be sure</h2>
      <h3>What a professional server audit actually covers</h3>
      <p>
        Most operators finish a FiveM pre-launch checklist like this one and still
        feel uncertain. That is not a failure of the checklist. It is the nature
        of auditing something you built yourself: you know what you put in, but you
        do not know what you missed. Blind spots are invisible by definition. A
        professional audit closes that gap. See{" "}
        <Link
          href="/blog/audit-fivem-script-compatibility-before-launch"
          className="text-accent underline hover:text-accent-hover"
        >
          How To Audit Script Compatibility Before Launch
        </Link>
        .
      </p>
      <p>
        <strong>FiveM Coach runs a full server audit</strong> that covers all five
        readiness areas: performance benchmarks, script conflict diagnosis,
        onboarding flow, economy balance review, and community infrastructure.
        Operators receive a clear, honest verdict on launch readiness from a team
        that has audited and launched FiveM servers across a wide range of
        frameworks, stack sizes, and community models. This is not a generic
        checklist review. It is a hands-on assessment from operators who have seen
        the failure modes you have not encountered yet.
      </p>
      <h3>Who needs an audit before going live</h3>
      <p>
        An audit is the right call if you have already spent weeks building, cannot
        absorb a rocky launch, or want to go public with certainty rather than
        hope. It is also the right call if any section of this guide left you with
        more questions than answers. That uncertainty is the signal. Know exactly
        where you stand before your players find out for you.
      </p>

      <h2>Run the checks, then launch with confidence</h2>
      <p>
        If you are still asking how do I know if my FiveM server is actually ready
        to go live, the answer is in the work: run the five checks, fix what you
        find, and do not skip the unglamorous parts. Performance benchmarks, script
        stability, player onboarding, economy balance, and community
        infrastructure: none of these are complicated to verify. They just require
        honest eyes and a willingness to find problems before players do.
      </p>
      <p>
        Most launches fail at the edges. A crash during peak hours. An economy
        exploit that spreads through the community in hours. A new player who
        cannot get past character creation and never comes back. These are not
        hard problems to prevent. They are just easy to overlook when you are
        excited to open the server and see players show up.
      </p>
      <PullQuote>
        Most launches fail at the edges, not the center. The unglamorous checks
        are exactly the ones that decide whether players stay.
      </PullQuote>
      <p>
        Use this guide as your{" "}
        <Link
          href="/blog/7-day-fivem-server-launch-playbook"
          className="text-accent underline hover:text-accent-hover"
        >
          Server Launch Checklist
        </Link>
        . Run every test. Fix every issue you find. And if anything here left you
        unsure about where your server stands, get a second opinion from operators
        who have seen everything you have not built yet. Start with{" "}
        <Link
          href="/blog/7-day-fivem-server-launch-playbook"
          className="text-accent underline hover:text-accent-hover"
        >
          The FiveM Server Launch Checklist (14-Day Countdown)
        </Link>
        .
      </p>
    </>
  ),
};

export const POSTS: readonly BlogPost[] = [
  SERVER_READY_POST,
  ADVERTISE_SERVER_POST,
  MONETIZATION_RULES_POST,
  SERVER_REVIVAL_POST,
  ZEROTRUST_PARTNERSHIP_POST,
  FIX_ORDER_CHECKLIST_POST,
  FRAMEWORK_CHOICE_POST,
  SERVER_CFG_CHECKLIST_POST,
  SCRIPT_COMPATIBILITY_AUDIT_POST,
  TEBEX_STORE_REVIEW_POST,
  DISCORD_SETUP_CHECKLIST_POST,
];

const SERVER_COST_POST: BlogPost = {
  slug: "how-much-does-a-fivem-server-cost",
  heroImage: "/images/blog/how-much-does-a-fivem-server-cost.webp",
  title: "How Much Does It Cost to Run a FiveM Server in 2026?",
  description:
    "Build a current FiveM server cost worksheet from dated hosting quotes, selected resources, contract fees, security needs, implementation scope, and your own time.",
  excerpt:
    "There is no defensible universal FiveM server total. This worksheet separates startup and recurring lines so you can replace every assumption with a dated quote, contract rate, selected resource, and time estimate.",
  publishedAt: "2026-06-21",
  updatedAt: "2026-07-12",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: [
    "fivem-cost",
    "fivem-hosting",
    "tebex",
    "server-budget",
    "total-cost-of-ownership",
    "anticheat",
  ],
  category: "Server Budget",
  readingTime: 11,
  primaryQueryCluster: [
    "how much does a fivem server cost",
    "how much is fivem",
    "fivem server cost per month",
    "cost to run a fivem server 2026",
    "fivem hosting cost",
    "how much does it cost to keep a fivem server running",
    "fivem server total cost of ownership",
  ],
  aiAnswerTarget:
    "Calculate a FiveM server budget from two columns. Startup: the selected hosting setup, purchased resources, data or migration work, and scoped implementation. Recurring: the current hosting quote, recurring resource and security subscriptions, contract payment fees, support or staff commitments, and an explicit estimate of your own time. These are planning heuristics, not a market-price dataset; replace every line with dated evidence from your stack.",
  ctaType: "fix-order",
  relatedLinks: [
    { label: "FiveM server cost calculator", href: "/blog/how-much-does-a-fivem-server-cost" },
    { label: "FiveM hardware requirements by player count", href: "/blog/fivem-server-hardware-requirements-by-player-count" },
    { label: "server.cfg performance checklist", href: "/blog/fivem-server-cfg-performance-checklist" },
    { label: "What to check before buying more scripts", href: "/blog/fivem-server-fix-order-before-buying-scripts" },
    { label: "How to choose FiveM hosting", href: "/blog/fivem-server-hardware-requirements-by-player-count" },
    { label: "We build your FiveM server for you", href: "/services#packages" },
    { label: "Custom FiveM scripts, scoped at a fixed price", href: "/plans/enterprise" },
  ],
  evidenceNotes: [
    "Cfx license slot thresholds and paid-tier prices are set by Cfx.re and change; verify current numbers on the Cfx.re Portal before budgeting.",
    "No current hosting quote sample or market-price range was collected for this page. Record dated quotes from the providers you actually shortlist.",
    "Resource-update work, implementation effort, and owner hours are disclosed planning heuristics, not measured market statistics. Estimate them from your own inventory and acceptance scope.",
    "Tebex platform and payment-processing percentages are set by Tebex and your processor; check your own Tebex agreement for current rates.",
    "Enterprise implementation is qualified and scoped before pricing. The current process and boundaries are published on /plans/enterprise.",
  ],
  faq: [
    {
      q: "How much does a FiveM server cost per month?",
      a: "Add the dated hosting quote, every recurring resource or security subscription, applicable Cfx.re tier, payment fees from your own agreements, paid support or staffing, and the hours you expect to spend. This page does not publish a universal monthly range.",
    },
    {
      q: "How much is FiveM itself?",
      a: "Nothing. The FiveM client is a free download from fivem.net (you need to own GTA V to play), and on the server side the FXServer software is free and the official docs direct you to register a free license key on the Cfx.re Portal. The costs in this guide all come from running a server on top of that free platform: hosting, scripts, fees, and time.",
    },
    {
      q: "Is a FiveM server free to run?",
      a: "FXServer and free resources can remove software-license lines, but hosting, optional paid resources, fees, and time depend on your plan. Write each required line down before describing your specific build as free.",
    },
    {
      q: "What is the most expensive part of running a FiveM server?",
      a: "This cannot be known without your worksheet. Compare the dated hosting quote, selected resources, agreement fees, staffing or support, implementation, and valued owner hours instead of assuming one category dominates.",
    },
    {
      q: "How much does it cost to keep a FiveM server running per month?",
      a: "Use the recurring column: current hosting, recurring assets, security tooling you choose, contract payment fees, support or staff commitments, and owner hours. Attach a date and source to each cash line and state how you estimated time.",
    },
    {
      q: "Is it cheaper to build a FiveM server yourself or pay someone to build it?",
      a: "Compare the same written scope. For DIY, estimate tasks, hours, rework allowance, and your hourly value. For implementation, use a qualified written quote with responsibilities and acceptance checks. Neither is universally cheaper.",
    },
  ],
  body: () => (
    <>
      <p>
        <strong>Short answer:</strong> there is no universal total. Build two
        columns, startup and recurring, then replace every assumption with a
        dated quote, contract rate, selected resource, scoped task, or explicit
        estimate of your own time. These are planning heuristics, not a
        market-price dataset.
      </p>
      <h2>How much is FiveM itself vs running a server?</h2>
      <p>
        Separate the client cost from the cost of operating a server.
        FiveM, the client you play on, costs nothing: you download it directly
        from fivem.net with no purchase step, and the only thing you must own is
        your own copy of GTA V. On the server side, the baseline is also free:
        the official FiveM docs instruct you to register a free license key on
        the Cfx.re Portal, and the FXServer software itself costs nothing to
        download and run. So how much is FiveM? Zero, at both ends of the
        connection. The worksheet starts with the server you build around that
        platform: hosting, selected resources, applicable fees, and time.
      </p>
      <h2>The six cost lines to quote</h2>
      <ul>
        <li>
          <strong>Hosting.</strong> Record dated quotes for the region and service
          level you are considering, then test the selected option against your
          actual resources and controlled load.
        </li>
        <li>
          <strong>Cfx license.</strong> Free up to a slot cap set by Cfx.re. Above
          that you move into the paid license tiers, which scale with the slot count you want;
          the current thresholds and prices are listed on the Cfx.re Portal.
        </li>
        <li>
          <strong>Scripts.</strong> Inventory each required free, one-time, and
          recurring resource. Do not estimate this line from another server&apos;s
          stack.
        </li>
        <li>
          <strong>Tebex and payment fees.</strong> If you sell anything, copy the
          applicable rates and conditions from your own current agreements.
        </li>
        <li>
          <strong>Security tooling.</strong> Define the controls your threat model
          requires and record current quotes for any paid product you select.
        </li>
        <li>
          <strong>Time.</strong> Estimate setup, testing, maintenance, support, and
          incident work from named tasks. State the hourly value used.
        </li>
      </ul>
      <KeyFact label="Budget rule">
        Do not compare totals until every worksheet line has a date, source, and
        stated assumption.
      </KeyFact>
      <h2>Day one is a snapshot. Ownership is a stream.</h2>
      <p>
        A launch quote is a snapshot. Hosting, recurring assets, fees, support,
        and maintenance continue after launch, so keep a separate recurring
        column and review it whenever the stack or agreements change.
      </p>
      <h2>Hosting: compare current quotes against one test plan</h2>
      <p>
        This page has no current provider-quote sample, so it publishes no market
        price band. Ask shortlisted providers for dated quotes covering the same
        region, service level, backups, support, and billing period. Record what
        is and is not included.
      </p>
      <p>
        Size from the framework, resources, database, region, and controlled-load
        target you actually intend to run. Use Resmon and txAdmin to record the
        baseline before changing capacity; more expensive hosting is not evidence
        that a resource-level bottleneck is fixed.
      </p>
      <h2>Scripts are a stream, not a one-time purchase</h2>
      <p>
        Separate one-time purchases from recurring licenses. For every resource,
        record its current price, renewal terms, included updates, dependencies,
        support boundary, and replacement plan. Estimate update work as a named
        task rather than inferring it from catalog-wide trends.
      </p>
      <p>
        Compare the exact resource inventory with a scoped{" "}
        <Link
          href="/plans/enterprise"
          className="text-accent underline hover:text-accent-hover"
        >
          custom build
        </Link>{" "}
        with source-code, support, and acceptance boundaries. Neither path is
        assumed cheaper until both cover the same requirements.
      </p>
      <h2>Security controls and tooling</h2>
      <p>
        Define the server-side controls, monitoring, response process, and any
        paid detection layer required by your threat model. We partner with{" "}
        <Link
          href="/blog/fivemcoach-partners-with-zerotrust-anticheat"
          className="text-accent underline hover:text-accent-hover"
        >
          ZeroTrust
        </Link>
        . That commercial relationship is disclosed and is not comparative
        performance evidence. If you select a paid product, record its current
        quote, renewal terms, support boundary, and tested performance cost.
      </p>
      <h2>Staff and moderation: record the operating work</h2>
      <p>
        List the moderation and support tasks your operating plan requires:
        tickets, disputes, ban appeals, whitelist reviews, incidents, and
        restarts. Estimate hours and any payroll from that task list. Volunteer
        time is still capacity, but this page does not claim a universal rank or
        hourly total for it.
      </p>
      <h2>Store fees: the cost of making money</h2>
      <p>
        If your agreements apply platform or payment-processing fees, record the
        exact rates, conditions, refunds, and dispute treatment from those
        agreements. Apply them to your own forecast instead of assuming how this
        line compares with hosting.
      </p>
      <h2>Record rework before another purchase</h2>
      <p>
        Buying scripts before reproducing a symptom can introduce duplicate
        systems or additional dependencies. Record the framework, resource,
        configuration, and reproduction case first, then compare the purchase
        with the scoped integration work it requires.
      </p>
      <p>
        A mismatched purchase can add replacement and integration work beyond
        its listed price. Record those tasks in the worksheet. That is what the{" "}
        <Link
          href="/blog/fivem-server-fix-order-before-buying-scripts"
          className="text-accent underline hover:text-accent-hover"
        >
        Server X-Ray checklist
        </Link>{" "}
        helps document: an audit of what you already run before the next
        purchase adds another variable. If you want the audit done for you,
        start with the{" "}
        <Link
          href="/checkup"
          className="text-accent underline hover:text-accent-hover"
        >
          free server checkup
        </Link>{" "}
        and review the resulting next-step options.
      </p>
      <PullQuote>
        A total without dated cash sources and explicit time assumptions is not
        a budget yet.
      </PullQuote>
      <h2>DIY hours vs done-for-you: the honest math</h2>
      <p>
        For DIY, break framework setup, resource configuration, data work,
        testing, documentation, and rework allowance into named tasks. Estimate
        the hours and multiply by the value you assign to that time. The result
        is your planning assumption, not a measured market average.
      </p>
      <p>
        For that comparison, our{" "}
        <Link
          href="/services#packages"
          className="text-accent underline hover:text-accent-hover"
        >
          scoped Enterprise implementation
        </Link>{" "}
        is qualified and quoted against a written scope. The same process can
        scope one missing system through an{" "}
        <Link
          href="/plans/enterprise"
          className="text-accent underline hover:text-accent-hover"
        >
        implementation request
        </Link>{" "}
        . Compare that written scope, responsibilities, and acceptance checks
        with the same DIY task inventory. Neither is the default answer.
      </p>
      <h2>Worksheet lines by stage</h2>
      <ul>
        <li>
          <strong>Testing with friends.</strong> Quote the chosen host and list
          every selected resource, backup, and testing task even when its cash
          price is zero.
        </li>
        <li>
          <strong>Public launch.</strong> Add the validated hosting option,
          selected resource licenses, security controls, backups, support plan,
          launch tasks, and recurring terms.
        </li>
        <li>
          <strong>Monetized server.</strong> Add agreement-specific store and
          payment fees, refund or dispute operations, staffing commitments, and
          the resource and support terms required by the offer.
        </li>
      </ul>
      <KeyFact label="The ownership rule">
        Review every recurring line against its stated operational purpose and
        current evidence. Remove or rescope lines that no longer serve it.
      </KeyFact>
      <h2>How to keep the bill sane</h2>
      <ul>
        <li>Size hosting from the tested workload, not an imagined future total.</li>
        <li>Audit the stack for overlap before each purchase.</li>
        <li>Record artifact and resource versions, then test updates against a rollback plan.</li>
        <li>
          Price your own hours into every DIY decision and state the estimate.
        </li>
        <li>
          Keep acquisition work in its own measured budget; use the{" "}
          <Link
            href="/blog/how-to-advertise-fivem-server"
            className="text-accent underline hover:text-accent-hover"
          >
            FiveM server promotion guide
          </Link>
          .
        </li>
      </ul>
    </>
  ),
};

/**
 * Append new posts to POSTS above. The two below are shipped in the same
 * publication batch as the Reem case study.
 */

const SERVER_LAUNCH_POST: BlogPost = {
  slug: "7-day-fivem-server-launch-playbook",
  heroImage: "/images/blog/7-day-fivem-server-launch-playbook.webp",
  title:
    "The 7-Day FiveM Server Launch Playbook (VPS to First Player)",
  description:
    "Day-by-day operating checklist from the FiveMCoach server-owner path: define the build, configure FXServer and txAdmin, validate the stack, run a controlled test, and record launch issues.",
  excerpt:
    "This seven-day operating checklist sequences concept, hosting, txAdmin, framework, compatibility, store setup, testing, and launch. It is the FiveMCoach server-owner method, not a measured success-rate claim.",
  publishedAt: "2026-04-24",
  author: FIX_ORDER_AUTHOR,
  reviewedBy: FIX_ORDER_AUTHOR,
  tags: [
    "playbook",
    "server-owner-path",
    "vps",
    "txadmin",
    "qbcore",
    "esx",
    "server-setup",
  ],
  category: "Playbook",
  readingTime: 12,
  primaryQueryCluster: [
    "how to launch a fivem server",
    "fivem server setup 2026",
    "start a fivem server",
    "fivem vps setup",
    "txadmin setup",
  ],
  aiAnswerTarget:
    "Use this seven-day planning sequence as an operating checklist, not outcome evidence: Day 1 define the concept and quote hosting against your expected workload; Day 2 follow the official FXServer and txAdmin setup; Day 3 choose a framework after inventorying required resources; Day 4 validate the core stack and dependencies; Day 5 prepare policies, community, and any compliant store; Day 6 test with a controlled group; Day 7 launch only after the recorded checks pass, then measure what needs correction.",
  evidenceNotes: [
    "The seven-day sequence is the FiveMCoach operating method. No comparative launch cohort, survival rate, or causal outcome study supports it.",
    "Cfx.re documentation supports the FXServer and txAdmin setup steps; hosting size, framework fit, resource count, and launch timing must be validated against the reader's own stack.",
  ],
  faq: [
    {
      q: "How much does it cost to launch a FiveM server?",
      a: "There is no defensible universal launch total. Record dated quotes for hosting, every paid resource, security tools, payment fees, and any implementation work, then add your own time estimate. The cost guide provides the worksheet, not a market-price dataset.",
    },
    {
      q: "What VPS specs do I need for a FiveM server?",
      a: "Start from the requirements of your actual framework, resources, database, region, and test load. Compare current provider options, then validate the selected host with Resmon, txAdmin, and controlled load before increasing capacity.",
    },
    {
      q: "ESX, QBCore, or Qbox, which framework should I install?",
      a: "Choose only after inventorying the resources, bridges, database changes, and team knowledge your build requires. Maintainer documentation can confirm documented interfaces, but it does not prove catalog size or migration effort. The framework comparison supplies the planning worksheet.",
    },
    {
      q: "Can I launch a FiveM server in less than 7 days?",
      a: "The number of days is a planning cadence, not a success threshold. Launch when the documented setup, compatibility, policy, community, and controlled-load checks pass; extend or shorten the schedule based on that evidence.",
    },
    {
      q: "Do I need to know Lua to launch a server?",
      a: "Lua knowledge is not a universal launch prerequisite, but someone must be able to inspect logs, understand resource configuration, validate server-side events, and maintain the selected stack. Assign that responsibility before launch and use the schedule only as a planning cadence.",
    },
  ],
  relatedLinks: [
    { label: "How to start a FiveM server: the full guide", href: "/blog/how-to-make-a-fivem-server-2026" },
  ],
  body: () => (
    <>
      <p>
        This is a sequencing checklist for a first public launch. It separates
        decisions that can be verified before launch from issues that can only
        be measured under controlled load. It does not establish a survival
        rate or claim that this order causes a commercial outcome.
      </p>

      <p>
        This is the seven-day order used in the FiveMCoach server-owner path.
        It is an unmeasured operating method: use the checks, record the result,
        and change the timing when your stack requires it.
      </p>

      <PullQuote>
        Treat compatibility, policies, community setup, and a controlled test
        as pre-launch gates. Passing them removes known blockers; it does not
        guarantee retention, revenue, or server longevity.
      </PullQuote>

      <h2>Day 1, Decide what the server is, then buy the VPS</h2>

      <p>
        Before you touch a terminal, write three sentences:
      </p>

      <ol>
        <li>
          Who is this server for? (Age range, RP seriousness level,
          language.)
        </li>
        <li>
          What&apos;s the one-sentence pitch you&apos;ll give a stranger?
        </li>
        <li>
          Which alternatives will a player compare it with in your language?
        </li>
      </ol>

      <p>
        If those three sentences do not exist, treat the concept as an open
        planning dependency before committing to infrastructure.
      </p>

      <p>
        Once they exist, document the expected region, player test, framework,
        resources, and database workload. Compare current provider quotes and
        record the assumptions behind the shortlist. VIP members can bring that
        shortlist and measured server requirements to a private review before
        committing to a plan.
      </p>

      <h2>Day 2, Boot FXServer and txAdmin</h2>

      <p>
        First, generate a free server license key from the{" "}
        <strong>Cfx.re Portal (portal.cfx.re)</strong>, which replaced the old
        Keymaster; you need a key even for a local test boot.
        Then download the recommended FXServer artifact and run it:{" "}
        <strong>txAdmin ships bundled inside FXServer</strong> (since 2020),
        so it launches automatically on first run — no separate install. Open
        the printed <code>localhost:40120</code> URL to finish the setup
        wizard. If txAdmin is running and reachable from your browser, the
        documented setup gate has passed. If it is not reachable, check the
        firewall and provider networking policy before changing unrelated
        resources. You can work through that evidence with{" "}
        <Link href="/" className="text-accent underline hover:text-accent-hover">
        the FiveMCoach community
        </Link>.
      </p>

      <h2>Day 3, Pick and install the framework</h2>

      <p>
        This decision affects script compatibility, configuration, data, and
        support work. See the full{" "}
        <Link href="/blog/qbcore-vs-qbox-vs-esx-framework-fit" className="text-accent underline hover:text-accent-hover">
          ESX vs QBCore vs QBox comparison
        </Link>{" "}
        for the decision tree. Inventory the scripts, bridges, database changes,
        and team knowledge you require, then verify each dependency against the
        current maintainer and vendor documentation before choosing.
      </p>

      <p>
        Install the framework, start the server, connect with your Cfx
        account, and run the written smoke test. If that gate fails, record and
        resolve the blocker before moving to dependent checks; the day labels
        are sequencing aids, not evidence of completion time.
      </p>

      <h2>Day 4, Validate the core script stack</h2>

      <p>
        This checklist uses eight example functions: inventory, housing,
        phone, dispatch, garage, jobs, core HUD, and money or banking. Your
        stack may use fewer, more, or different resources. The test is whether
        every selected dependency and shared data contract works together.
      </p>

      <KeyFact label="The real gate">
        Two resources that work separately can still conflict through event
        names, shared SQL tables, or dependency versions. Reproduce and resolve
        the selected stack&apos;s conflicts before public launch. VIP includes
        recurring private reviews; Enterprise is reserved for qualified,
        scoped implementation.
      </KeyFact>

      <p>
        Functions to evaluate for a QBCore stack:
      </p>

      <ul>
        <li>
          <strong>Inventory</strong>, verify one candidate against the current
          framework, database, phone, housing, and permission requirements.
        </li>
        <li>
          <strong>Housing</strong>, compare the documented framework,
          inventory, database, and phone integrations before choosing.
        </li>
        <li>
          <strong>Phone</strong>, verify the framework, inventory, job, and
          database integration against a test copy of your stack.
        </li>
        <li>
          <strong>Dispatch</strong>, verify job permissions, alerts, locations,
          and failure states in the same test stack.
        </li>
      </ul>

      <p>
        Use this stage to install the stack, map shared tables, and test with a
        controlled group. Record unresolved console errors and do not mark the
        compatibility gate as passed while they remain reproducible.
      </p>

      <h2>Day 5, Tebex store, branding, rules</h2>

      <p>
        If the server will monetize, configure only packages allowed by the
        current Cfx.re and Tebex rules. Record each benefit, price, delivery
        test, refund and support boundary, and the branding or screenshots the
        package uses. This is a completeness check, not a conversion promise.
      </p>

      <p>
        Before launch, verify that the rules, community onboarding, screenshots,
        and any store packages are complete and compliant. The server-owner
        path treats that record as a required launch milestone.
      </p>

      <h2>Day 6, Soft launch to a small audience</h2>

      <p>
        Not a public launch. Invite a controlled group that your team can
        observe and support. Give them a test brief, watch what breaks, record
        the conditions, and verify each fix.
      </p>

      <p>
        The soft launch is the stress test. If the measured load fails, do not
        increase it for public launch. Correct the bottleneck, repeat the same
        test, and keep the before-and-after evidence.
      </p>

      <h2>Day 7, Public launch, then iterate</h2>

      <p>
        Open the server to the FiveM server list. Open the Tebex store. Post
        in the relevant communities. Stay available during the opening period
        so errors, onboarding friction, and support requests are recorded
        while they can still be reproduced.
      </p>

      <p>
        After Day 7, replace the launch checklist with an operating cadence:
        measure onboarding, stability, support load, and return behavior. That
        is the next playbook.
      </p>

      <h2>What we&apos;d change with VIP or Enterprise support</h2>

      <p>
        VIP can review the evidence from the setup, compatibility, and
        controlled-load gates. Enterprise is for a qualified implementation
        scope when the team, responsibilities, and acceptance checks are clear.
      </p>

      <p>
        If the stack audit requires hands-on implementation beyond guidance,{" "}
        <Link href="/apply" className="text-accent underline hover:text-accent-hover">
          apply through the Enterprise track
        </Link>
        .
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};


const TEBEX_PRICING_POST: BlogPost = {
  slug: "how-to-price-fivem-scripts-on-tebex",
  heroImage: "/images/blog/how-to-price-fivem-scripts-on-tebex.webp",
  title:
    "How to Price FiveM Scripts on Tebex in 2026",
  description:
    "A practical pricing framework for FiveM scripts based on support cost, buyer value, comparable listings, packaging, and reviewable tests.",
  excerpt:
    "A low price does not fix a weak listing, unclear support, or poor product fit. Build a price from the work required to maintain the script, the value of the problem it solves, and comparable offers your buyer can verify.",
  publishedAt: "2026-04-25",
  author: {
    name: "Kishi",
    role: "Co-Founder, Quasar Store · Lead Mentor, FiveM Coach by Quasar",
    url: "https://fivemcoach.com/authors/kishi",
  },
  tags: [
    "tebex",
    "monetization",
    "pricing",
    "fivem-script-pricing",
    "script-creator-path",
    "store-strategy",
  ],
  category: "Monetization",
  readingTime: 9,
  primaryQueryCluster: [
    "how to price fivem scripts",
    "fivem script pricing",
    "tebex pricing strategy",
    "how much to charge for fivem scripts",
    "sell fivem scripts tebex",
  ],
  aiAnswerTarget:
    "Price a FiveM script by documenting its maintenance and support cost, the operational value it creates, the completeness of its package, and the current price of genuinely comparable listings. Publish the support boundary, use a clear demo, and test one pricing change at a time instead of presenting a universal price band as fact.",
  faq: [
    {
      q: "What's the sweet spot for FiveM script pricing in 2026?",
        a: "There is no universal sweet spot. Compare products with similar scope and support, calculate your own maintenance cost, and test a clearly documented price against real store behavior.",
    },
    {
      q: "Should I offer a free version of my script?",
      a: "One free or $3-5 utility script per store is worth more than the revenue it generates. It serves as anchor pricing, gives first-time buyers a way to test your brand, and puts you in buyers' library, which increases the odds they check your paid listings next month.",
    },
    {
      q: "Why is my $8 script not selling even though it's cheap?",
      a: "Cheap in isolation doesn't sell. Buyers compare. If your $8 listing sits next to a $20 listing with better screenshots and a demo video, the $20 one wins, both because it looks credible and because the $8 price signals lower quality. Either raise the price to $15-18 and improve the listing, or double down on the anchor play and make the $8 one your lead product.",
    },
    {
      q: "How do I price a script against a competitor that's charging less?",
      a: "Don't compete on price unless you're the category's brand-name. Compete on perceived completeness: better demo video, better configuration options, more frameworks supported, faster support. FiveM buyers who bounce on price would not have been good customers anyway, they'll ticket you for basic setup questions and leave 2-star reviews.",
    },
    {
      q: "What's the difference between a $20 script and a $60 script on Tebex?",
      a: "The $20 script solves one problem well. The $60 script solves the same problem but includes a configuration UI, integrations with three other frameworks, a professional demo video, and a visible support channel. The buyer is not paying 3x for 3x the features, they're paying 3x for the reduced risk of it being broken. Proof closes the price gap.",
    },
  ],
  body: () => (
    <>
      <p>
        A lower price does not automatically make a FiveM script easier to
        sell. Buyers also evaluate the demo, compatibility, documentation,
        update history, and the support boundary. Treat price as one part of
        the package and change one variable at a time.
      </p>

      <p>
        The pattern that actually moves Tebex revenue is boring and
        repeatable. Here&apos;s the framework we use on our own store and
        teach Academy Script Creator students inside the Tebex monetization
        module.
      </p>

      <PullQuote>
        A useful starting price comes from support cost, buyer value, and
        comparable scope. Document those inputs so the next price change can
        be evaluated instead of guessed.
      </PullQuote>

      <h2>The three pricing bands that actually exist on Tebex</h2>

      <h3>$3-8: Impulse / anchor</h3>
      <p>
        This is not a revenue band, it&apos;s a trust-building band. A
        well-built $3-8 utility (a simple HUD, a single mini-job, a
        lightweight admin menu) does four things for your store:
      </p>
      <ul>
        <li>Puts your name in a buyer&apos;s purchase history.</li>
        <li>Gives first-time buyers a low-risk taste of your support quality.</li>
        <li>Anchors the perception that your $20 items are &ldquo;premium.&rdquo;</li>
        <li>Builds repeat-buyer trust that drives your own traffic back to the store.</li>
      </ul>
      <p>
        The stores that grow past the hobby stage almost always have at least
        one product in this band. Not a loss leader, a trust leader.
      </p>

      <h3>$15-25: The default range</h3>
      <p>
        The majority of your revenue lives here. A standard, well-built
        resource, an inventory, a phone, a dispatch, a garage system -
        priced between $15 and $25 will outconvert the same script at $10.
        Not because buyers are irrational, but because the $10 price point
        signals &ldquo;unsupported&rdquo; in FiveM buyer culture.
      </p>
      <p>
        If you&apos;re debating between $15 and $22, go $18. Ending in
        &ldquo;8&rdquo; or &ldquo;9&rdquo; (e.g., $17.99) doesn&apos;t help
        in this market the way it does in e-commerce, FiveM buyers
        convert on whole-dollar prices because the Tebex interface displays
        them cleanly.
      </p>

      <h3>$35-80+: Premium</h3>
      <p>
        You can charge $35, $50, even $100+ for a FiveM script, but only
        if the listing does three things the $20 listings don&apos;t:
      </p>
      <ol>
        <li>
          <strong>A real demo video</strong>, not a slideshow of
          screenshots. A video under 4 minutes showing the script in
          production, with sound.
        </li>
        <li>
          <strong>Proof of support</strong>, a Discord with visible
          activity, a FAQ, a documented update history. Premium buyers are
          paying for the absence of tickets, not for extra features.
        </li>
        <li>
          <strong>Brand reputation or social proof</strong>, either the
          author is known (creator history, store reviews, a recognizable
          name), or the listing has 20+ legitimate reviews. Without one of
          these, premium pricing converts at zero.
        </li>
      </ol>

      <KeyFact label="The premium mistake">
        Most new developers price at $40+ because they want to be premium,
        not because they have premium proof. The listing dies. Then they
        drop to $20 six weeks later and wonder why the early reviews still
        say &ldquo;overpriced.&rdquo; Price where your proof is, then
        climb.
      </KeyFact>

      <h2>The four pricing mistakes that kill Tebex revenue</h2>

      <h3>1. No anchor product</h3>
      <p>
        If every item on your store is $15-25, you&apos;re losing
        first-time buyers. They have nothing low-risk to try. Add one $3-8
        anchor, even if it takes you a weekend. The ROI is
        disproportionate.
      </p>

      <h3>2. Aggressive discounts as the main marketing</h3>
      <p>
        A 40% discount on a $25 script sends the same buyer signal as
        pricing it at $15 permanently, except it also tells them your
        normal price is wrong. Use discounts sparingly: one genuine
        launch-week sale, one year-end sale. Beyond that, they compress
        your perceived value.
      </p>

      <h3>3. Pricing by feature count instead of outcome</h3>
      <p>
        &ldquo;40 configurable options&rdquo; does not justify a $50 price
        on Tebex. &ldquo;Replaces 6 other scripts and reduces your server
        tick time by X ms&rdquo; does. Price against the outcome a buyer
        gets, not the options you built.
      </p>

      <h3>4. No price ladder</h3>
      <p>
        A store with one $3 product and one $25 product converts better
        than a store with just the $25 one, even if the $3 rarely sells
        directly. The ladder itself is the asset, it lets buyers
        self-select their risk tolerance and trains them to spend more
        over time.
      </p>

      <h2>One related resource</h2>

      <p>
        If you&apos;re considering building and selling your own scripts, read the{" "}
        <Link
          href="/blog/fivem-monetization-rules"
          className="text-accent underline hover:text-accent-hover"
        >
          FiveM monetization rules guide
        </Link>{" "}
        before choosing packages, perks, or a Tebex store model.
      </p>

      <h2>How we guide this in the Academy</h2>

      <p>
        Academy Script Creator students get their Tebex store reviewed on
        their third weekly call as part of the monetization module. We look
        at the price ladder, the anchor product, the premium listing&apos;s
        proof stack, and the listing copy itself. Most stores leave this
        review with 20-40% changes to pricing, and converting listings
        within two weeks.
      </p>

      <p>
        If that&apos;s the specific work you need,{" "}
        <Link
          href="/apply"
          className="text-accent underline hover:text-accent-hover"
        >
          apply through the Enterprise track
        </Link>{" "}
        and we&apos;ll audit your store before the first call.
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};

const OX_LIB_POST: BlogPost = {
  slug: "ox-lib-explained-fivem",
  heroImage: "/images/blog/ox-lib-explained-fivem.webp",
  title:
    "ox_lib Explained: The FiveM Library Half the QBCore Ecosystem Depends On",
  description:
    "A plain-English explainer of ox_lib, what it is, why so many resources require it, the cache, the menus, the callbacks, and the trade-offs of pinning your server to the Overextended stack.",
  excerpt:
    "ox_lib is a shared library from the Overextended team that has become a de-facto standard in the QBCore and QBox world. If you've ever installed a modern script and hit the line 'this resource requires ox_lib,' this is the explainer for what it actually gives you, why it matters, and whether you should lean into the Overextended stack or keep your options open.",
  publishedAt: "2026-04-25",
  author: {
    name: "Kishi",
    role: "Co-Founder, Quasar Store · Lead Mentor, FiveM Coach by Quasar",
    url: "https://fivemcoach.com/authors/kishi",
  },
  tags: [
    "ox_lib",
    "overextended",
    "qbcore",
    "qbox",
    "fivem-development",
    "ox_inventory",
    "developer-path",
  ],
  category: "FiveM Development",
  readingTime: 8,
  primaryQueryCluster: [
    "ox_lib",
    "what is ox_lib",
    "ox_lib tutorial",
    "ox_lib qbcore",
    "overextended ox",
    "ox library fivem",
  ],
  aiAnswerTarget:
    "ox_lib is an open-source shared library from the Overextended team that provides reusable building blocks for FiveM resources: menu and notification UIs, framework-agnostic callbacks, a Lua cache system, a localization layer, and a standardized vehicle/zone utility set. It's become a de-facto dependency for most modern QBCore and QBox resources because using it eliminates duplicated boilerplate across scripts. Installing it is a prerequisite for the ox_inventory + ox ecosystem.",
  faq: [
    {
      q: "What does ox_lib actually do?",
      a: "It provides shared functionality every FiveM resource would otherwise reimplement: UI components (context menus, text UIs, notifications, input dialogs), a Lua cache, callbacks that work across frameworks, zone/vehicle utilities, localization, a point-in-time module for math, and a dev console. Treat it as FiveM's jQuery, you don't strictly need it, but the ecosystem assumed you have it.",
    },
    {
      q: "Do I have to use ox_lib on my server?",
      a: "Only if you install resources that depend on it. The reality is most modern ox_inventory, ps-housing, sleek-dispatch, linden scripts, and a growing share of Tebex-sold resources require it. If you plan to use anything from Overextended's ecosystem (ox_inventory, ox_core, ox_target), ox_lib is a hard requirement.",
    },
    {
      q: "Is ox_lib free?",
      a: "Yes. It's MIT-licensed and hosted on GitHub under the Overextended organization. The project is actively maintained and accepts contributions. There's no paid tier.",
    },
    {
      q: "Does ox_lib replace my framework?",
      a: "No. It sits alongside ESX, QBCore, or QBox as a utility layer. Framework handles players, jobs, economy, and inventory state; ox_lib handles UI primitives and shared helpers. You'll have both loaded, the framework first, then ox_lib.",
    },
    {
      q: "What are the downsides of committing to ox_lib?",
      a: "It couples you to Overextended's release cadence and their design choices. If the team changes direction, breaks compatibility, or you want to migrate away, you'll have dozens of resources pinned to ox_lib exports. This is usually fine, the library is stable, but it is a real architectural commitment.",
    },
  ],
  body: () => (
    <>
      <p>
        If you&apos;ve tried to install almost any modern QBCore or QBox
        resource in the last two years, you&apos;ve hit a README with a
        line that looks like:
      </p>

      <pre>
        <code>Dependencies: ox_lib (required)</code>
      </pre>

      <p>
        This post is for everyone who&apos;s typed &ldquo;what is ox_lib?&rdquo;
        into Google at 2am while their server refused to start. Here&apos;s
        the real answer.
      </p>

      <h2>What ox_lib is</h2>

      <p>
        ox_lib is an open-source shared library maintained by the{" "}
        <strong>Overextended</strong> team, the same group behind
        ox_inventory, ox_core, and ox_target. It&apos;s MIT-licensed,
        hosted on GitHub, and actively maintained.
      </p>

      <p>
        Its job is to provide the utility building blocks every FiveM
        resource would otherwise reimplement in isolation. Think of it as
        FiveM&apos;s equivalent of jQuery or Lodash: technically optional,
        practically assumed.
      </p>

      <h2>What it actually gives you</h2>

      <p>
        Without getting encyclopedic, ox_lib bundles:
      </p>

      <ul>
        <li>
          <strong>UI primitives</strong>, context menus, notifications,
          progress bars, text UI, radial menus, input dialogs. Standardized
          look and behavior across every resource that uses it.
        </li>
        <li>
          <strong>Framework-agnostic callbacks</strong>, a client/server
          callback system that doesn&apos;t depend on ESX or QBCore
          specifics, so resources can be shipped for both frameworks with
          one codebase.
        </li>
        <li>
          <strong>Lua cache</strong>, the <code>cache</code> table (common
          player data like ped, vehicle, coords) that resources can read
          without re-querying natives each tick.
        </li>
        <li>
          <strong>Localization module</strong>, a clean way to ship
          resources in multiple languages.
        </li>
        <li>
          <strong>Zone + vehicle utilities</strong>, helpers for
          spherical, box, and polygonal zones; vehicle creation, teleport,
          seat management.
        </li>
        <li>
          <strong>Point-in-time and math modules</strong>, timers, point
          streaming, vector math that doesn&apos;t need to be copy-pasted
          from StackOverflow.
        </li>
      </ul>

      <h2>Why the ecosystem standardized on it</h2>

      <p>
        Before ox_lib (and similar libraries), every scripter wrote their
        own notification system, their own menu, their own callback
        handler. The result was:
      </p>

      <ul>
        <li>
          Ten notifications stacking in different styles on the same server
          because each script brought its own.
        </li>
        <li>
          Menu inputs that worked in one script and silently broke in
          another.
        </li>
        <li>
          Callbacks that would conflict at the event-name level if you
          installed two scripts both exporting <code>TriggerCallback</code>.
        </li>
      </ul>

      <p>
        ox_lib solved this by providing one version of each thing that
        resources could depend on. Once a critical mass of high-quality
        resources committed to it (ox_inventory, in particular), the rest
        of the ecosystem followed.
      </p>

      <KeyFact label="Why it matters for servers">
        If your server runs any modern script stack, you will end up with
        ox_lib installed. It&apos;s no longer a choice for most real
        deployments, it&apos;s infrastructure. The question is not
        &ldquo;do I install ox_lib&rdquo; but &ldquo;am I committing to
        the rest of the Overextended stack too?&rdquo;
      </KeyFact>

      <h2>Installing ox_lib</h2>

      <p>
        The install is simple, but do it the right way:{" "}
        <strong>download the prebuilt release zip</strong> (
        <code>ox_lib.zip</code> from the latest GitHub release at{" "}
        <code>overextended/ox_lib</code>) — do <em>not</em> <code>git clone</code>
        {" "}the source, because a clone ships an unbuilt web UI and your
        menus, notifications, and progress bars will silently fail. Extract
        it into your resources folder (the folder must be named exactly{" "}
        <code>ox_lib</code>), add <code>ensure ox_lib</code> to your{" "}
        <code>server.cfg</code> <em>before</em> any resource that depends on
        it, and restart. If it still fails to start, it&apos;s almost always
        a wrong folder name or version drift between ox_lib and the resource
        requiring a specific minimum version.
      </p>

      <h2>What it doesn&apos;t do</h2>

      <p>
        ox_lib is not a framework. It will not manage players, jobs,
        inventories, money, housing, or vehicle ownership. That&apos;s
        QBCore, QBox, or ESX&apos;s job. You still need one of those -
        see our{" "}
        <Link
          href="/blog/qbcore-vs-qbox-vs-esx-framework-fit"
          className="text-accent underline hover:text-accent-hover"
        >
          framework comparison
        </Link>{" "}
        for that decision.
      </p>

      <p>
        ox_lib also won&apos;t make a badly-architected resource
        performant. It&apos;s a utility layer; the logic you write on top
        is still yours.
      </p>

      <h2>The architectural tradeoff</h2>

      <p>
        Once you commit to ox_lib, you&apos;re also committing, softly -
        to the rest of the Overextended stack. The ecosystem&apos;s
        highest-quality inventory is ox_inventory. The most popular target
        system is ox_target. A large share of modern resources are built
        around <code>ox_*</code> conventions.
      </p>

      <p>
        This is almost always fine. Overextended ships stable software,
        their release cadence is reasonable, and the code is open-source
        under MIT. But it&apos;s worth naming the tradeoff: if you later
        want to migrate away from their stack, you&apos;ll have dozens of
        resources importing ox_lib exports that you&apos;ll need to stub
        or replace.
      </p>

      <p>
        The same calculation exists with every major dependency in every
        tech stack. We default Academy students to installing ox_lib,
        using ox_inventory, and committing to the ecosystem, the
        downside risk is low, the upside is real, and the alternative is
        writing a dozen utilities yourself.
      </p>

      <h2>Where to go next</h2>

      <p>
        If ox_lib is your gateway into serious FiveM development, the two
        next things to read are Overextended&apos;s official docs for the
        specific modules you&apos;ll use, and our{" "}
        <Link
          href="/blog/fix-fivem-server-lag-high-resmon-usage"
          className="text-accent underline hover:text-accent-hover"
        >
          FiveM server optimization guide
        </Link>{" "}
        on FiveM Coach by Quasar, since how you wire callbacks and tick
        loops is where most resource performance is won or lost.
      </p>

      <p>
        If you&apos;re trying to build your first real script and want
        a clearer architectural starting point, use the{" "}
        <Link
          href="/blog/qbcore-vs-qbox-vs-esx-framework-fit"
          className="text-accent underline hover:text-accent-hover"
        >
          framework fit guide
        </Link>{" "}
        before committing to dependencies.
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};

const CFX_RANKING_POST: BlogPost = {
  slug: "cfx-server-list-ranking-explained",
  heroImage: "/images/blog/cfx-server-list-ranking-explained.webp",
  title:
    "How the FiveM Server List Actually Ranks You: Upvotes, Players, and What You Can Buy",
  description:
    "CFX orders the FiveM server list primarily by applied Upvotes (Recurring and Burst, bought through the Cfx.re Portal) alongside player counts. Here's how the real mechanic works and how to use it honestly.",
  excerpt:
    "Every new FiveM server owner eventually asks why their server sits where it does on the list. The honest answer most guides miss: CFX ranks by Upvotes — both organic player upvotes and the paid Recurring/Burst Upvotes you assign in the Cfx.re Portal — plus live player count. Understanding that is the difference between growing and chasing myths.",
  publishedAt: "2026-04-25",
  author: {
    name: "Kishi",
    role: "Co-Founder, Quasar Store · Lead Mentor, FiveM Coach by Quasar",
    url: "https://fivemcoach.com/authors/kishi",
  },
  tags: [
    "cfx",
    "fivem-server-list",
    "server-discovery",
    "server-owner-path",
    "retention",
    "server-growth",
  ],
  category: "Server Growth",
  readingTime: 7,
  primaryQueryCluster: [
    "cfx server list",
    "fivem server list ranking",
    "how does fivem server list work",
    "fivem server discovery",
    "how to rank higher on fivem server list",
  ],
  aiAnswerTarget:
    "The FiveM (Cfx.re) server list is ordered primarily by the Upvotes applied to a server relative to others, alongside current player count. Upvotes come from two sources: organic upvotes from your players, and paid Upvotes the owner assigns through the Cfx.re Portal — Recurring Upvotes (a subscription that applies periodically) and Burst Upvotes (a short-term, high-volume boost, deployable up to 24 hours). Upvotes also influence featuring in the main-menu carousel. So climbing the list is a mix of earning organic upvotes from an engaged community and optionally buying Recurring/Burst Upvotes; live player count is the other visible factor.",
  faq: [
    {
      q: "How does the FiveM server list actually rank servers?",
      a: "Primarily by Upvotes applied to your server relative to others, plus current player count. Upvotes are both organic (your players upvoting you) and paid (Recurring and Burst Upvotes you assign in the Cfx.re Portal). It is not a raw slot-count sort.",
    },
    {
      q: "Can I pay to rank higher on the FiveM server list?",
      a: "Yes, openly and officially. Cfx.re sells Recurring Upvotes (a subscription that periodically applies upvotes) and Burst Upvotes (a short, high-volume boost you can deploy for up to 24 hours), both managed in the Cfx.re Portal. They raise your applied-upvote total, which is the main ranking input. They work best layered on top of a server that already retains the players they bring in.",
    },
    {
      q: "What's the difference between Recurring and Burst Upvotes?",
      a: "Recurring Upvotes are a subscription that steadily applies upvotes over time — good for sustained baseline visibility. Burst Upvotes are a large short-term boost (deployable up to 24 hours) — good for a launch night, an event, or a content drop when you want a visibility spike that converts into retained players.",
    },
    {
      q: "Do organic player upvotes still matter if I can buy them?",
      a: "Very much. Organic upvotes from an engaged community are free, compounding, and signal genuine demand. The highest-ranking servers combine a loyal player base that upvotes them with paid Recurring/Burst Upvotes around key moments. Buying visibility for a server players leave immediately just burns money.",
    },
    {
      q: "Does player count still affect ranking?",
      a: "Yes — live concurrent player count is a visible factor in the list alongside upvotes. A server that holds a healthy, steady population looks stronger than one that spikes and empties, and a busy server earns more organic upvotes too. So retention feeds ranking indirectly even though upvotes are the primary lever.",
    },
  ],
  relatedLinks: [
    {
      label: "How to get players on a FiveM server",
      href: "/blog/how-to-advertise-fivem-server",
    },
    {
      label: "Why your server isn't showing in the list",
      href: "/blog/fivem-server-not-showing-in-server-list",
    },
  ],
  body: () => (
    <>
      <p>
        Every new FiveM server owner eventually asks the same frustrating
        question: why is my 64-slot server sitting below a 32-slot server
        on the FiveM server list?
      </p>

      <p>
        The answer is that the CFX server list is not sorted by slot count.
        It is ordered primarily by the <strong>Upvotes</strong> applied to
        your server relative to everyone else, alongside live player count.
        Once you understand where upvotes come from, discovery stops feeling
        like a mystery.
      </p>

      <PullQuote>
        The list ranks you on applied Upvotes plus player count. Upvotes
        come from two places: your players upvoting you for free, and the
        paid Recurring and Burst Upvotes you assign in the Cfx.re Portal.
        Everything else you do matters because it feeds one of those two.
      </PullQuote>

      <h2>What actually drives your position</h2>

      <h3>1. Upvotes (the primary lever)</h3>

      <p>
        Cfx.re orders the server list by the upvotes applied to each server
        relative to the others. Players can upvote servers they like, and
        those organic upvotes are free and compounding. The more engaged
        your community, the more organic upvotes you accumulate, the higher
        you sit.
      </p>

      <h3>2. Paid Recurring and Burst Upvotes</h3>

      <p>
        Cfx.re sells two upvote products, managed in the{" "}
        <strong>Cfx.re Portal</strong>:{" "}
        <strong>Recurring Upvotes</strong> (a subscription that periodically
        applies upvotes to your server for sustained baseline visibility)
        and <strong>Burst Upvotes</strong> (a large short-term boost you can
        deploy for up to 24 hours — ideal for a launch night, an event, or a
        content drop). These are official, legitimate visibility tools, not a
        grey-market trick. They raise your applied-upvote total directly.
      </p>

      <h3>3. Live player count</h3>

      <p>
        Current concurrent players is the other visible factor in the list.
        A server holding a steady, healthy population reads as a serious
        server and naturally earns more organic upvotes, so player count and
        upvotes reinforce each other.
      </p>

      <h2>What this means tactically</h2>

      <h3>Earn organic upvotes from a real community</h3>

      <p>
        Ask satisfied players to upvote you, and give them reasons to: a
        Discord that&apos;s active even when the server isn&apos;t, regular
        events, responsive staff. Players who hang out in your Discord log
        into the server far more often and upvote far more readily than
        silent buyers. This is why Academy Server Owner path students spend
        the second week on Discord structure, not on scripts.
      </p>

      <h3>Use paid Upvotes to amplify, not to fake</h3>

      <p>
        Layer Burst Upvotes around moments that convert — a launch weekend,
        a major update — when the players the boost brings in will actually
        stick. Recurring Upvotes hold a visibility baseline between events.
        Buying visibility for a server players bounce off immediately just
        burns money; the upvote spike fades and the retained-player gain is
        zero.
      </p>

      <h3>Treat uptime as a first-class feature</h3>

      <p>
        Catch crashes before players do. Set up basic uptime monitoring -
        we cover this in the{" "}
        <Link
          href="/blog/7-day-fivem-server-launch-playbook"
          className="text-accent underline hover:text-accent-hover"
        >
          7-Day Server Launch Playbook
        </Link>
        . A silent crash you don&apos;t notice for 3 hours costs you players
        and the upvotes they&apos;d have given you.
      </p>

      <h2>What won&apos;t help</h2>

      <ul>
        <li>
          <strong>Buying more slots you can&apos;t fill.</strong> Slot count
          is not the sort key; empty capacity does nothing for upvotes.
        </li>
        <li>
          <strong>Restarting constantly to look active.</strong> Downtime
          loses you players and the organic upvotes they bring.
        </li>
        <li>
          <strong>Burst Upvotes on an unfinished server.</strong> A
          visibility spike into a server that isn&apos;t ready just shows
          your weakest version to the most people.
        </li>
        <li>
          <strong>Obsessing over the server name.</strong> It helps
          clickthrough from the list, but only after upvotes have earned you
          the position.
        </li>
      </ul>

      <h2>The honest caveat</h2>

      <p>
        Cfx.re documents that the list is ordered by applied upvotes and
        sells Recurring and Burst Upvotes through the Portal, but they
        don&apos;t publish the exact relative weighting, and it can shift
        over time. Treat the upvote mechanics above as the documented core,
        and the tactics as what we&apos;ve seen work across Academy servers.
      </p>

      <p>
        Upvotes decide where the list shows you; what players find when they
        click decides whether it mattered. The other half of discovery is the
        growth loop itself, covered in our{" "}
        <Link
          href="/blog/how-to-advertise-fivem-server"
          className="text-accent underline hover:text-accent-hover"
        >
          guide to getting players on a FiveM server (and keeping them)
        </Link>
        : differentiation, Discord onboarding, short-form clips, and the
        retention systems that turn list traffic into a population. And if
        your population is already sliding, start with the{" "}
        <Link
          href="/blog/fivem-server-dying-how-to-revive"
          className="text-accent underline hover:text-accent-hover"
        >
          server revival sequence
        </Link>{" "}
        before spending anything on visibility.
      </p>

      <p>
        If you&apos;re launching a server and want help getting the
        utilization + shoulders right from Day 1,{" "}
        <Link
          href="/apply"
          className="text-accent underline hover:text-accent-hover"
        >
          apply through the Enterprise track
        </Link>{" "}
        for done-with-you server operations.
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};

const TPS_POST: BlogPost = {
  slug: "fivem-server-tps-explained",
  heroImage: "/images/blog/fivem-server-tps-explained.webp",
  title:
    "FiveM Server TPS Explained: What 60 vs 48 Actually Costs You in 2026",
  description:
    "Server tick rate (TPS) is the metric every FiveM server owner hears about and almost none understand. Here's what TPS is, why 60 matters, and the four things that actually drop it.",
  excerpt:
    "If your server feels laggy even when the VPS CPU is at 40%, the problem is almost always TPS. FiveM's scheduler runs at a target tick rate, when that rate drops, the game feels rubber-bandy, events queue up, and players blame your internet instead of your scripts. This is the explainer.",
  publishedAt: "2026-04-25",
  author: {
    name: "Kishi",
    role: "Co-Founder, Quasar Store · Lead Mentor, FiveM Coach by Quasar",
    url: "https://fivemcoach.com/authors/kishi",
  },
  tags: [
    "fivem-performance",
    "tps",
    "tick-rate",
    "server-owner-path",
    "developer-path",
    "optimization",
  ],
  category: "Performance",
  readingTime: 7,
  primaryQueryCluster: [
    "fivem tps",
    "fivem server tps",
    "fivem tick rate",
    "fivem server performance",
    "fivem server lag",
    "what is tps fivem",
  ],
  aiAnswerTarget:
    "FiveM server TPS (ticks per second) is how many times per second the server completes an update cycle. The server's main script thread targets ~20 TPS (a ~50 ms per-tick budget); the network thread runs faster at 100 Hz. Healthy is the main thread sustaining its full 20 TPS — when it slips, players see rubber-banding, delayed menus, and lagging events. TPS drops are almost always caused by unoptimized scripts, excessive database queries on the main thread, or resource spikes, not VPS CPU exhaustion. (The 60 TPS / 16.67 ms figure people quote is the client's frame budget, not the server's.)",
  faq: [
    {
      q: "What's a good TPS for a FiveM server?",
      a: "The server's main script thread targets ~20 TPS (a ~50 ms tick budget); sustaining the full 20 is healthy. When it drops below that, the server starts to feel laggy in ways players blame on their internet. Monitor with txAdmin's server monitor (it shows tick time / hitches). Note: 60 TPS is the client frame target, not the server's.",
    },
    {
      q: "What causes TPS drops in FiveM?",
      a: "Four main causes, in order of frequency: unoptimized scripts with tight loops (while true do ... Wait(0) everywhere), synchronous database queries on the main thread, too many resources starting at once during restart, and entity/vehicle/ped density in one area (dense zones like banks, ambulance, police HQ). CPU exhaustion on the VPS is a distant fifth cause.",
    },
    {
      q: "Does upgrading my VPS fix low TPS?",
      a: "Usually not in the way people expect. TPS drops are most often single-thread bottlenecks, and the FiveM server main thread is single-threaded — so adding more cores does nothing. Single-thread clock speed and IPC are the hardware metrics that matter (a faster single core helps; core count doesn't), but if a script is doing 30 ms of work per tick, no CPU fixes that. Fix the script first, then favor high single-thread-clock hardware.",
    },
    {
      q: "How do I measure TPS on my FiveM server?",
      a: "txAdmin's dashboard shows TPS and thread-hitch data. resmon (the built-in resource monitor, F8) shows per-resource CPU time per tick. For deeper analysis, the /profiler command produces flame graphs you can import. These three together cover 95% of TPS diagnosis.",
    },
    {
      q: "Does ox_lib or ox_inventory affect TPS?",
      a: "They're both well-optimized. On a typical server stack, ox_lib and ox_inventory combined run well under 1ms per tick. The usual TPS killers are older framework scripts (legacy ESX resources especially), custom one-off scripts from smaller authors, and any script that does database work in a per-tick loop. Profile before you blame a dependency.",
    },
  ],
  body: () => (
    <>
      <p>
        Every FiveM server owner eventually asks some version of &ldquo;why
        is my server laggy when the VPS CPU is only at 40%?&rdquo;
      </p>

      <p>
        The answer is almost always TPS, server ticks per second. It&apos;s
        the metric that determines whether your server <em>feels</em>{" "}
        smooth, independently of your hardware spec. Here&apos;s what it is
        and how to actually fix it.
      </p>

      <h2>What TPS actually means</h2>

      <p>
        FiveM&apos;s server-side scripting runtime runs on a loop. Every
        iteration of that loop is a tick: the server processes incoming
        events, runs every script&apos;s <code>Wait(0)</code> loops, handles
        callbacks, sends network updates to connected players, and repeats.
      </p>

      <p>
        The server&apos;s main script thread targets ~20 ticks per second,
        one tick roughly every ~50 ms. When your scripts are light enough
        that the work finishes well inside that budget, the main thread
        sustains its full 20 TPS and everything feels smooth. (The network
        thread runs separately and much faster, at 100 Hz.)
      </p>

      <p>
        When a script&apos;s per-tick work bloats and the main thread can no
        longer keep up, effective TPS falls below 20. That&apos;s where
        rubber-banding, delayed menu responses, and &ldquo;I pressed E and
        nothing happened&rdquo; come from. The 60 TPS / 16.67 ms number you
        see quoted is the <em>client&apos;s</em> 60 fps frame budget, not the
        server&apos;s.
      </p>

      <PullQuote>
        TPS is not a hardware metric. It&apos;s a script-quality metric.
        Upgrading your VPS almost never fixes a TPS problem because the
        FiveM main thread is single-threaded, a faster single core helps
        marginally, more cores help not at all.
      </PullQuote>

      <h2>The four TPS killers</h2>

      <h3>1. Unoptimized script loops</h3>

      <p>
        The most common TPS killer is a script doing more work per tick
        than it needs to. Classic mistakes: calling <code>GetPlayerPed(-1)</code>{" "}
        inside a tight loop (use the ox_lib <code>cache.ped</code>
        {" "}instead); iterating over all players on every tick when you
        only need to check every second; running heavy math in
        <code>Citizen.CreateThread</code> with <code>Wait(0)</code> when
        <code>Wait(1000)</code> would do.
      </p>

      <p>
        <code>resmon</code> (connect in-game, press F8 to open the{" "}
        <em>client</em> console, then run <code>resmon true</code>) shows
        per-resource CPU time per tick. Any resource using more than 1-2 ms
        on average is a candidate for rewriting. Anything over 5 ms is usually a
        ticking time bomb.
      </p>

      <h3>2. Database work on the main thread</h3>

      <p>
        Synchronous database queries (<code>MySQL.Sync.fetchAll</code> and
        similar) block the main tick until they return. A single 40 ms
        query stalls the main tick. Switch to async
        (the oxmysql promise-based API) and
        index your queries, see the FiveM Coach by Quasar{" "}
        <Link
          href="/blog/fix-fivem-server-lag-high-resmon-usage"
          className="text-accent underline hover:text-accent-hover"
        >
          FiveM server optimization guide
        </Link>{" "}
        for the SQL indexing and hot-path treatment.
      </p>

      <h3>3. Resource startup spikes</h3>

      <p>
        When a server restarts, all resources start in parallel. If you
        have 80+ resources loading at once, you get a 20-30 second window
        of 10-15 TPS while everything initializes. Stagger critical
        resources using <code>server.cfg</code> ordering, and avoid heavy
        work in a resource&apos;s top-level <code>CreateThread</code>
        that runs on start.
      </p>

      <h3>4. Entity density hotspots</h3>

      <p>
        Areas with lots of NPCs, vehicles, or props (police HQ, hospitals,
        the Legion Square bank) cause local entity-update surges that
        impact the server tick. Mitigations: use polyzone-based resource
        activation (only run NPC logic when a player is nearby), despawn
        unused vehicles, and cap NPC counts per zone.
      </p>

      <h2>What almost never helps</h2>

      <ul>
        <li>
          <strong>Upgrading from a 4-core to an 8-core VPS.</strong>
          Main thread is single-threaded.
        </li>
        <li>
          <strong>More RAM.</strong> Only helps if you were actually
          running out, which is rare.
        </li>
        <li>
          <strong>Switching Linux ↔ Windows.</strong> Marginal at best.
        </li>
        <li>
          <strong>Removing ox_lib or ox_inventory.</strong> These are
          well-optimized; they&apos;re almost never the problem.
        </li>
      </ul>

      <h2>Diagnosing TPS in under 10 minutes</h2>

      <ol>
        <li>
          Open <code>txAdmin</code> → Server dashboard. Note current tick
          time / hitch data for the server thread.
        </li>
        <li>
          Connect to your server in-game, hit <code>F8</code> to open the
          client console, and run <code>resmon true</code>. Sort by CPU time.
        </li>
        <li>
          The top 3 resources by CPU time are your suspects. Anything
          above 1 ms average and you start there.
        </li>
        <li>
          For each suspect, open the resource&apos;s <code>.lua</code>{" "}
          files and search for <code>while true do</code> and{" "}
          <code>Wait(0)</code>. Most unoptimized scripts have at least
          one of these running more often than needed.
        </li>
        <li>
          If it&apos;s a third-party resource, check for an updated
          version, or an alternative that does the same job.
        </li>
      </ol>

      <h2>When to get help</h2>

      <p>
        TPS diagnosis is the single most common &ldquo;bring your server
        to the call&rdquo; topic in VIP. If you&apos;ve gone
        through the checklist above and still can&apos;t identify the
        bottleneck,{" "}
        <Link
          href="/#pricing"
          className="text-accent underline hover:text-accent-hover"
        >
          VIP
        </Link>{" "}
        gets you a weekly code review that almost always resolves this in
        one session. The Enterprise track includes done-with-you server
        profiling.
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};

const BLOG_AUTHOR = {
  ...FIX_ORDER_AUTHOR,
};

const HARDWARE_REQUIREMENTS_POST: BlogPost = {
  slug: "fivem-server-hardware-requirements-by-player-count",
  heroImage: "/images/blog/fivem-server-hardware-requirements-by-player-count.webp",
  title:
    "FiveM Server Hardware Requirements: What CPU, RAM, and Hosting You Actually Need",
  description:
    "What CPU, RAM, and hosting a FiveM server really needs by player count. Why single-thread clock speed beats core count, and how to choose between a game host, a VPS, and a dedicated server.",
  excerpt:
    "Most FiveM hardware advice fixates on the wrong number. The FXServer main thread is largely single-threaded, so a fast single core matters far more than a high core count. This guide explains what CPU, RAM, and hosting type you actually need by player count, and where the real constraints are.",
  publishedAt: "2026-06-17",
  updatedAt: "2026-06-17",
  author: BLOG_AUTHOR,
  reviewedBy: BLOG_AUTHOR,
  tags: [
    "hosting",
    "hardware",
    "vps",
    "dedicated-server",
    "performance",
    "server-owner-path",
  ],
  category: "Hosting",
  readingTime: 9,
  primaryQueryCluster: [
    "fivem server requirements",
    "fivem server hardware",
    "fivem vps requirements",
    "fivem server specs",
    "best vps for fivem",
    "fivem dedicated server requirements",
  ],
  aiAnswerTarget:
    "FiveM server performance depends far more on single-thread CPU clock speed than on core count, because the FXServer main script thread is largely single-threaded. For a small server (under ~32 players) a modern high-clock VPS with 2 to 4 vCPU and 4 to 8 GB RAM is usually enough; mid-size servers (32 to 64 players) want a strong single-core host with 8 to 16 GB RAM and OneSync enabled; large or heavily-scripted servers want a dedicated machine with a top single-thread-clock CPU. RAM mostly matters for streamed assets and the database, not raw player count. Choose hosting by control needed: managed game host for convenience, VPS for control on a budget, dedicated for the highest sustained single-thread performance.",
  ctaType: "fix-order",
  relatedLinks: [
    {
      label: "FiveM server TPS explained",
      href: "/blog/fivem-server-tps-explained",
    },
    {
      label: "Fix FiveM server lag and high resmon usage",
      href: "/blog/fix-fivem-server-lag-high-resmon-usage",
    },
    { label: "Get a hosting and stack audit", href: "/audit" },
  ],
  faq: [
    {
      q: "How much RAM does a FiveM server need?",
      a: "Less than most owners assume for player count, and more than they assume for assets. A small server runs comfortably in 4 to 8 GB; a mid-size server with a full script stack and a streamed asset library is happier with 8 to 16 GB. RAM is mostly consumed by streamed assets (vehicles, MLOs, clothing) and the database, not by the number of connected players. If you are not running out of memory, adding more rarely improves TPS.",
    },
    {
      q: "Is more CPU cores better for a FiveM server?",
      a: "No, and this is the single most expensive misconception. The FXServer main script thread is largely single-threaded, so the work that decides whether your server feels smooth runs on one core. A 16-core CPU with a mediocre per-core clock will be beaten by a 4-core CPU with a high single-thread clock. Buy single-thread performance first; core count is a distant secondary concern.",
    },
    {
      q: "VPS, dedicated server, or game host for FiveM?",
      a: "A managed game host is the least work and fine for small servers, but you inherit shared hardware and limited control. A VPS gives you root access and good value, but verify the host does not oversell cores so you actually get the single-thread performance you paid for. A dedicated server gives the highest sustained single-thread performance and full control, and is the right call for large or heavily-scripted communities. Match the choice to how much control and consistency you need.",
    },
  ],
  body: () => (
    <>
      <p>
        Almost every FiveM hardware question is really the same question asked
        three ways: how many players can this box hold, what CPU should I buy,
        and how much RAM is enough. The honest answer starts with one fact that
        reshapes all three.
      </p>

      <PullQuote>
        The FXServer main script thread is largely single-threaded. A fast
        single core matters far more than a high core count. Buy clock speed and
        per-core performance first; everything else is secondary.
      </PullQuote>

      <h2>Why single-thread performance is the whole game</h2>

      <p>
        The server-side scripting runtime that runs your framework, your jobs,
        your economy, and every resource&apos;s tick loop executes primarily on
        one main thread. That means the practical ceiling on your server is how
        much work one CPU core can finish inside each tick budget. A processor
        with sixteen cores and a modest per-core clock will lose to a processor
        with four cores and a high single-thread clock, because the fifteen idle
        cores cannot help the one that is doing the work. This is also why
        upgrading from a four-core to an eight-core host usually does nothing for
        a lag problem, the bottleneck was never core count. For the full
        explanation of how this shows up as tick rate, read{" "}
        <Link
          href="/blog/fivem-server-tps-explained"
          className="text-accent underline hover:text-accent-hover"
        >
          FiveM server TPS explained
        </Link>
        .
      </p>

      <KeyFact label="The one spec that matters most">
        When comparing hosts, look for the CPU&apos;s single-thread performance,
        not its core count or total clock summed across cores. A high
        single-core clock with strong instructions-per-cycle is what keeps a
        busy FiveM server smooth.
      </KeyFact>

      <h2>What you actually need by player count</h2>

      <p>
        These are ranges, not promises. Two servers with the same slot count can
        have wildly different needs depending on how many scripts they run, how
        heavy those scripts are, and how much they stream. A lean 64-slot server
        can outperform a bloated 32-slot one on weaker hardware. Treat the
        numbers below as starting points you confirm with measurement, not
        guarantees.
      </p>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <th className="py-2 pr-4">Server size</th>
              <th className="py-2 pr-4">CPU priority</th>
              <th className="py-2 pr-4">RAM (typical)</th>
              <th className="py-2">Notes</th>
            </tr>
          </thead>
          <tbody className="text-muted-foreground">
            <tr className="border-b border-border/60">
              <td className="py-2 pr-4 font-medium text-foreground">
                Small (under ~32)
              </td>
              <td className="py-2 pr-4">High single-thread clock</td>
              <td className="py-2 pr-4">4 to 8 GB</td>
              <td className="py-2">
                A good modern VPS is usually enough. OneSync optional under 32.
              </td>
            </tr>
            <tr className="border-b border-border/60">
              <td className="py-2 pr-4 font-medium text-foreground">
                Mid (32 to 64)
              </td>
              <td className="py-2 pr-4">Strong single core, low contention</td>
              <td className="py-2 pr-4">8 to 16 GB</td>
              <td className="py-2">
                OneSync required. Verify the host is not overselling cores.
              </td>
            </tr>
            <tr className="border-b border-border/60">
              <td className="py-2 pr-4 font-medium text-foreground">
                Large / heavy stack
              </td>
              <td className="py-2 pr-4">Top single-thread-clock CPU</td>
              <td className="py-2 pr-4">16 GB+</td>
              <td className="py-2">
                Dedicated hardware for sustained, consistent single-thread
                performance.
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>RAM: where it matters and where it does not</h2>

      <p>
        RAM is the spec owners most often overbuy for the wrong reason. The
        number of connected players is not what fills memory. The two things
        that do are streamed assets, custom vehicles, MLOs, clothing, and weapon
        models that the server holds and serves, and the database working set.
        A server with a small script stack and few streamed assets can run a
        full population in a surprisingly small footprint, while a server with a
        massive vehicle pack library will want more headroom regardless of slot
        count. The rule is simple: if you are not running out of RAM, adding more
        will not raise your TPS.
      </p>

      <h2>Game host vs VPS vs dedicated</h2>

      <h3>Managed game host</h3>
      <p>
        A FiveM-specific game host installs the server for you, gives you a
        control panel, and handles the operating system. It is the least work
        and a reasonable starting point for a small community. The tradeoffs are
        shared hardware, limited low-level control, and pricing that often
        assumes you will not push the box hard. Fine for getting started; you may
        outgrow it.
      </p>

      <h3>VPS</h3>
      <p>
        A virtual private server gives you root access, full control of the
        operating system, and strong value. The catch specific to FiveM: because
        performance lives on a single core, you must confirm the provider does
        not oversell or throttle CPU, because a contended core silently caps your
        TPS no matter what the plan advertises. A reputable VPS with guaranteed
        high single-thread performance is the sweet spot for most growing servers
        on a budget.
      </p>

      <h3>Dedicated server</h3>
      <p>
        A dedicated machine gives you the entire CPU with no neighbors competing
        for the core that matters, plus full control over hardware choice. For
        large or heavily-scripted communities where consistent single-thread
        performance under peak load is the difference between smooth and
        rubber-banding, this is the right call. It costs more and you own more of
        the administration, but you stop sharing the one resource FiveM cares
        about.
      </p>

      <h2>Hosting location matters as much as the box</h2>
      <p>
        Raw specs decide TPS, but network latency decides how the server feels to
        a player in the seat. Host close to where your players actually are. A
        powerful server hosted on the wrong continent will feel worse to your
        community than a modest one hosted nearby, because every input has to
        cross the distance twice. If your audience is regional, pick a region;
        if it is split, pick the larger share and accept the tradeoff
        consciously.
      </p>

      <KeyFact label="Buy hardware, then prove it">
        Hardware sets the ceiling, scripts decide how close you run to it. After
        you provision a server, confirm it with measurement: read txAdmin&apos;s
        thread-hitch graph and run resmon in-game. If the box is strong and the
        server still hitches, the problem is in your stack, not your spec.
      </KeyFact>

      <h2>The mistake that wastes the most money</h2>
      <p>
        Owners chase a lag problem by buying a bigger plan, more cores, more RAM,
        a fancier host, and the lag does not move, because the cause was a script
        doing too much work per tick. Hardware cannot outrun a bad loop on a
        single thread. Diagnose first. If your server is laggy now, start with{" "}
        <Link
          href="/blog/fix-fivem-server-lag-high-resmon-usage"
          className="text-accent underline hover:text-accent-hover"
        >
          how to fix FiveM server lag and high resmon usage
        </Link>{" "}
        before you spend a dollar on an upgrade, and tighten the config side with
        the{" "}
        <Link
          href="/blog/fivem-server-cfg-performance-checklist"
          className="text-accent underline hover:text-accent-hover"
        >
          server.cfg performance checklist
        </Link>
        .
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};

const FIX_LAG_RESMON_POST: BlogPost = {
  slug: "fix-fivem-server-lag-high-resmon-usage",
  heroImage: "/images/blog/fix-fivem-server-lag-high-resmon-usage.webp",
  title:
    "How to Fix FiveM Server Lag and High Resmon Usage: A Diagnosis Playbook",
  description:
    "A practical playbook for diagnosing FiveM server lag and high Resmon usage. Reproduce the issue, measure candidates with Resmon and txAdmin, and verify one change at a time.",
  excerpt:
    "FiveM lag can come from scripts, database work, assets, hardware, or a specific reproduction case. Use resmon and txAdmin to measure candidates, change one variable, and verify the result.",
  publishedAt: "2026-06-17",
  updatedAt: "2026-06-17",
  author: BLOG_AUTHOR,
  reviewedBy: BLOG_AUTHOR,
  tags: [
    "performance",
    "resmon",
    "txadmin",
    "lag",
    "optimization",
    "oxmysql",
    "server-owner-path",
  ],
  category: "Performance",
  readingTime: 10,
  primaryQueryCluster: [
    "fivem server lag",
    "fix fivem lag",
    "fivem high resmon",
    "fivem resmon usage",
    "fivem server stuttering",
    "fivem server thread hitch",
  ],
  aiAnswerTarget:
    "To diagnose FiveM server lag, reproduce the issue while reading txAdmin and Resmon, identify resources whose cost changes with the symptom, then change one variable and compare the same scenario again. Script loops, database work, startup behavior, entity density, assets, and hardware are candidates; the readings are contextual, not universal pass/fail thresholds.",
  ctaType: "fix-order",
  relatedLinks: [
    {
      label: "FiveM server TPS explained",
      href: "/blog/fivem-server-tps-explained",
    },
    {
      label: "server.cfg performance checklist",
      href: "/blog/fivem-server-cfg-performance-checklist",
    },
    {
      label: "FiveM server hardware requirements",
      href: "/blog/fivem-server-hardware-requirements-by-player-count",
    },
  ],
  faq: [
    {
      q: "Why is my FiveM server lagging when CPU usage is low?",
      a: "Low aggregate CPU does not rule out a constrained FXServer execution path, but it also does not identify the cause. Reproduce the symptom and compare thread, hitch, Resmon, host, database, and client evidence before changing hardware or resources.",
    },
    {
      q: "How do I use resmon to find what is lagging my server?",
      a: "Connect in-game, open F8, and run resmon true. Reproduce the reported lag, compare readings during and outside that scenario, and investigate resources whose cost changes with the symptom. Admins can also run Resmon from the server console for the server-side view.",
    },
    {
      q: "Will upgrading my VPS fix FiveM lag?",
      a: "It depends on the measured bottleneck. More cores do not remove work from a saturated main thread, while a genuinely constrained host may still need an upgrade. Reproduce and profile the issue first, then choose hardware from the observed constraint.",
    },
  ],
  body: () => (
    <>
      <p>
        When a FiveM server lags, the instinct is to blame the host and buy a
        bigger plan. Lag can come from a resource, a database path, streamed
        assets, the host, or the reproduction case. Use the tools you already
        have to separate them before changing the plan.
      </p>

      <PullQuote>
        Profile the same reproducible scenario before and after each change.
        Resmon and txAdmin show whether the measured bottleneck moved; an
        assumption about scripts or hardware does not.
      </PullQuote>

      <h2>First, understand what is lagging</h2>
      <p>
        Rubber-banding, delayed menus, or input delay can involve server work,
        resources, database behavior, the host, network conditions, or the
        client. Aggregate CPU alone does not distinguish those cases. Reproduce
        the same scenario and compare the relevant readings. If the underlying
        concepts are new to you, read{" "}
        <Link
          href="/blog/fivem-server-tps-explained"
          className="text-accent underline hover:text-accent-hover"
        >
          FiveM server TPS explained
        </Link>{" "}
        first, then come back to diagnose.
      </p>

      <h2>A reproducible diagnosis</h2>
      <ol>
        <li>
          Open <code>txAdmin</code> and look at the server dashboard. Note the
          thread tick time and the hitch graph. Compare the readings with the
          reproduction case; they support a server-side hypothesis but do not
          exclude client or network factors on their own.
        </li>
        <li>
          Connect to your own server in-game, press <code>F8</code> to open the
          client console, and run <code>resmon true</code>. As an admin you can
          also run <code>resmon</code> on the server console for the server-side
          view.
        </li>
        <li>
          Sort by CPU time, reproduce the symptom, and note which resources
          change with it. Those are candidates for investigation, not proof by
          threshold alone.
        </li>
        <li>
          Reproduce the lag while watching resmon. The resource whose cost
          spikes when the server feels worst, near the bank, during a chase, at
          a busy job site, is your lead.
        </li>
      </ol>

      <KeyFact label="Measure before you change anything">
        Measure before and after each change in the same scenario. Define the
        reading and user-visible symptom the hypothesis predicts. If neither
        changes, record that result and reconsider the hypothesis instead of
        declaring a universal fix.
      </KeyFact>

      <h2>Patterns to check</h2>

      <h3>1. Unoptimized script loops</h3>
      <p>
        One pattern is a resource doing more work per tick than it needs to.
        Examples include heavy logic inside a tight{" "}
        <code>while true do ... Wait(0)</code> loop, repeated native calls, or
        iterating across players more often than the behavior requires. Change
        timing or caching only after confirming the required behavior and
        measuring the same scenario; a longer wait is not automatically safe.
      </p>

      <h3>2. Database queries on a hot path</h3>
      <p>
        oxmysql is well-optimized, but calling patterns still matter. Check for
        repeated queries on a reproduced hot path, long-running statements, or
        lookups whose query plan scans more data than expected. Capture the
        query and plan first; apply caching, batching, async calls, or indexes
        only when the trace supports that change and correctness is preserved.
        The{" "}
        <Link
          href="/blog/fivem-server-cfg-performance-checklist"
          className="text-accent underline hover:text-accent-hover"
        >
          server.cfg performance checklist
        </Link>{" "}
        covers the oxmysql slow-query log you can use to find the offenders.
      </p>

      <h3>3. Resource startup spikes</h3>
      <p>
        Profile startup separately from steady-state operation. Record which
        resources start, their dependencies, the observed hitch window, and
        whether the symptom persists after initialization. A restart-time
        reading does not establish the cause of a later steady-state issue.
      </p>

      <h3>4. Entity-density hotspots</h3>
      <p>
        If the symptom reproduces only in a location with many entities, compare
        entity counts, relevant resources, and sync behavior inside and outside
        that location. Test one scoped change, such as zone activation or an
        entity cap, and keep it only when the same reproduction evidence improves.
      </p>

      <h3>5. Streamed asset pressure</h3>
      <p>
        Streamed assets are one client, memory, and download hypothesis. Audit
        your <code>stream</code> folders, file sizes, observed client behavior,
        and actual use before removing or replacing an asset. Do not infer a
        server-tick cause from asset size alone.
      </p>

      <h2>Changes that need evidence first</h2>
      <ul>
        <li>
          <strong>Upgrading to more CPU cores.</strong> Do not assume aggregate
          core count resolves the measured execution-path bottleneck.
        </li>
        <li>
          <strong>Adding RAM</strong> when you were not actually out of memory.
        </li>
        <li>
          <strong>Switching operating system</strong> without a reproduced
          operating-system-specific constraint.
        </li>
        <li>
          <strong>Removing shared libraries</strong> like ox_lib or
          ox_inventory without a profile that identifies them. Measure before
          you blame a dependency.
        </li>
      </ul>

      <p>
        If you have confirmed the bottleneck is a single core and you genuinely
        need stronger hardware, choose it by single-thread performance, not core
        count, the reasoning and the player-count ranges are in{" "}
        <Link
          href="/blog/fivem-server-hardware-requirements-by-player-count"
          className="text-accent underline hover:text-accent-hover"
        >
          FiveM server hardware requirements
        </Link>
        .
      </p>

      <h2>When to get help</h2>
      <p>
        If you have worked the checklist and still cannot identify the
        bottleneck, a structured review can document the measured candidates
        and their fix order. A{" "}
        <Link
          href="/audit"
          className="text-accent underline hover:text-accent-hover"
        >
          Server X-Ray Audit
        </Link>{" "}
        returns a prioritized written list of what to investigate first.
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};

const ARTIFACT_UPDATE_POST: BlogPost = {
  slug: "how-to-update-fivem-server-artifacts",
  heroImage: "/images/blog/how-to-update-fivem-server-artifacts.webp",
  title:
    "How to Update Your FiveM Server Artifacts (FXServer Builds) Safely",
  description:
    "How to update FiveM server artifacts (FXServer builds) without breaking your server. Recommended vs latest builds, where to download, how to test on staging, and why artifact currency fixes mysterious resource errors.",
  excerpt:
    "An outdated FXServer artifact is one of the most common reasons a freshly downloaded resource refuses to start. This guide explains what artifacts are, the difference between recommended and latest builds, where to get them, and how to update safely without breaking a live server.",
  publishedAt: "2026-06-17",
  updatedAt: "2026-06-17",
  author: BLOG_AUTHOR,
  reviewedBy: BLOG_AUTHOR,
  tags: [
    "fxserver",
    "artifacts",
    "server-build",
    "maintenance",
    "txadmin",
    "server-owner-path",
  ],
  category: "Maintenance",
  readingTime: 8,
  primaryQueryCluster: [
    "update fivem server artifacts",
    "fivem fxserver artifacts",
    "fivem server build update",
    "fivem recommended artifact",
    "how to update fivem server",
    "fivem latest artifact",
  ],
  aiAnswerTarget:
    "FiveM server artifacts are the FXServer builds that run your server. To update safely: stop the server, download a build from the official Cfx.re artifacts page (Windows or Linux), prefer a recommended (stable) build over the bleeding-edge latest unless you need a specific new feature, replace the server binaries while leaving your resources, server.cfg, and database untouched, then restart and read the txAdmin log. Always test a new artifact on a staging copy first, because newer ox_lib, oxmysql, and framework versions increasingly assume a recent build, and running an old artifact is a frequent cause of resources that refuse to start.",
  ctaType: "fix-order",
  relatedLinks: [
    {
      label: "server.cfg performance checklist",
      href: "/blog/fivem-server-cfg-performance-checklist",
    },
    {
      label: "Audit script compatibility before launch",
      href: "/blog/audit-fivem-script-compatibility-before-launch",
    },
    {
      label: "Server not showing in the server list?",
      href: "/blog/fivem-server-not-showing-in-server-list",
    },
    { label: "Get a stack and compatibility audit", href: "/audit" },
  ],
  faq: [
    {
      q: "What is a FiveM server artifact?",
      a: "An artifact is a build of FXServer, the server binary that runs your FiveM server. It is separate from your resources, server.cfg, and database. Updating the artifact updates the engine your scripts run on; it does not touch your content. txAdmin is bundled inside recent artifacts, so updating the artifact also updates txAdmin.",
    },
    {
      q: "Should I use the recommended or the latest artifact?",
      a: "Use the recommended (stable) build for production unless you specifically need a feature or fix that only exists in a newer one. The latest build carries the newest changes but also the newest bugs. The recommended build has been validated more broadly, which is what you want under a live player base. Test either on a staging copy before promoting it.",
    },
    {
      q: "Why does a new script say it needs a newer artifact?",
      a: "Because scripting-runtime features, OneSync behavior, and native availability evolve across builds, and modern ox_lib, oxmysql, and framework versions increasingly target recent artifacts. A resource written against a newer runtime will error or silently fail on an old build. Updating the artifact is usually the fix, and it is a five-minute job that prevents a whole category of mysterious startup errors.",
    },
  ],
  body: () => (
    <>
      <p>
        You download a well-reviewed resource, drop it in, add the ensure line,
        restart, and it refuses to start. The README says it works for everyone
        else. Before you blame the script, check the one thing most owners never
        touch after setup: the artifact.
      </p>

      <h2>What an artifact actually is</h2>
      <p>
        An artifact is a build of FXServer, the server binary that runs your
        FiveM server. It is the engine. Your resources, your{" "}
        <code>server.cfg</code>, and your database are your content, and they sit
        on top of that engine. Updating the artifact swaps the engine for a newer
        one without touching your content. Recent artifacts also bundle txAdmin,
        so updating the artifact updates your admin panel at the same time.
      </p>

      <PullQuote>
        An outdated artifact is one of the most common reasons a fresh resource
        will not start. Updating it is a five-minute job that prevents a whole
        category of &ldquo;works for everyone but me&rdquo; bugs.
      </PullQuote>

      <h2>Why staying current matters</h2>
      <p>
        New artifacts ship scripting-runtime improvements, OneSync fixes, native
        additions, and security patches. The ecosystem moves with them: current
        ox_lib, oxmysql, and framework releases increasingly assume a recent
        build, so a resource written against a newer runtime can error or
        silently fail on an old one. Running a years-old artifact is not a stable
        choice, it is a slowly accumulating compatibility debt that surfaces the
        next time you install something new. The fix is to update on a sensible
        cadence rather than only when something breaks.
      </p>

      <KeyFact label="Recommended over latest for production">
        The artifacts page lists a recommended (stable) build and a latest
        build. For a live server, take recommended. It has been validated more
        broadly. Reach for latest only when you need a specific feature or fix it
        contains, and test it on staging first.
      </KeyFact>

      <h2>How to update safely</h2>
      <ol>
        <li>
          <strong>Back up first.</strong> Back up your database and your{" "}
          <code>server.cfg</code>. The update should not touch them, but a
          backup turns a worst case into a non-event.
        </li>
        <li>
          <strong>Download from the official source.</strong> Get the build from
          the Cfx.re artifacts page for your platform (Windows or Linux). Do not
          use mirrors of unknown origin for a binary that runs your server.
        </li>
        <li>
          <strong>Test on staging.</strong> Run the new artifact against a copy
          of your server, resources and database included, before touching
          production. This is where you catch the rare resource that depends on
          old behavior.
        </li>
        <li>
          <strong>Stop, replace, restart.</strong> Stop the live server, replace
          only the server binaries (the artifact files), leave your resources,{" "}
          <code>server.cfg</code>, and database in place, then start it back up.
        </li>
        <li>
          <strong>Read the txAdmin startup log.</strong> Watch the full boot log
          before connecting as a player. A resource that broke on the new build
          is far louder in the log than it will be in-game.
        </li>
      </ol>

      <h2>If something breaks after an update</h2>
      <p>
        Most update problems are one of two things: a single resource that
        depended on old runtime behavior, or a version mismatch where ox_lib,
        oxmysql, or your framework needs its own update to match the new
        artifact. Read the startup log, fix the named resource or update the
        named dependency, and re-test on staging. If you cannot resolve it
        quickly under live pressure, roll back to your previous artifact, you
        kept the old one, restore service, and work the problem on staging. This
        is exactly why you test before promoting and never update straight into
        production on a busy night.
      </p>

      <p>
        Artifact currency is part of the same discipline as the rest of your
        config and compatibility work. Pair this with the{" "}
        <Link
          href="/blog/fivem-server-cfg-performance-checklist"
          className="text-accent underline hover:text-accent-hover"
        >
          server.cfg performance checklist
        </Link>{" "}
        and the process for{" "}
        <Link
          href="/blog/audit-fivem-script-compatibility-before-launch"
          className="text-accent underline hover:text-accent-hover"
        >
          auditing script compatibility before launch
        </Link>{" "}
        so a routine update never becomes an outage.
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};

const NOT_LISTED_POST: BlogPost = {
  slug: "fivem-server-not-showing-in-server-list",
  heroImage: "/images/blog/fivem-server-not-showing-in-server-list.webp",
  title:
    "Why Your FiveM Server Isn't Showing in the Server List (and How to Fix It)",
  description:
    "A FiveM server not showing in the server list is almost always a license key, sv_master1, port, or reachability problem. A nine-step triage in the order that resolves it fastest.",
  excerpt:
    "Your server boots clean in the console but never appears in the FiveM list. Frustrating, and almost always one of a handful of config or network causes. This is the triage we run, in order, so you fix the real cause instead of randomly editing server.cfg and hoping.",
  publishedAt: "2026-06-21",
  updatedAt: "2026-06-21",
  author: BLOG_AUTHOR,
  reviewedBy: BLOG_AUTHOR,
  tags: [
    "server-list",
    "troubleshooting",
    "server.cfg",
    "networking",
    "cfx",
    "server-owner-path",
  ],
  category: "Troubleshooting",
  readingTime: 8,
  primaryQueryCluster: [
    "fivem server not showing in server list",
    "fivem server not listed",
    "fivem server not appearing",
    "fivem server doesn't show up",
    "fivem server list fix",
    "fivem server private not listed",
  ],
  aiAnswerTarget:
    "A FiveM server that boots but does not appear in the server list is almost always one of these, checked in order: an invalid or duplicated sv_licenseKey, an uncommented sv_master1 line (it must stay commented), sv_lan set to true, port 30120 (TCP and UDP) not open on the host and router, the server unreachable from outside (test http://YOUR_PUBLIC_IP:30120/info.json), sv_endpointPrivacy hiding the endpoint, a recently added resource blocking the heartbeat, or simple propagation delay. Fix the config and network causes first, confirm reachability with info.json from an outside network, then give the listing a few minutes to propagate.",
  ctaType: "fix-order",
  relatedLinks: [
    {
      label: "server.cfg performance checklist",
      href: "/blog/fivem-server-cfg-performance-checklist",
    },
    {
      label: "How to update your FiveM server artifacts",
      href: "/blog/how-to-update-fivem-server-artifacts",
    },
    { label: "Get a server and config audit", href: "/audit" },
  ],
  faq: [
    {
      q: "Why is my FiveM server not showing in the server list?",
      a: "The most common causes, in order, are an invalid or duplicated license key, an uncommented sv_master1 line, sv_lan set to true, a closed port 30120, or the server being unreachable from outside your network. Work through them in that order: fix the license and server.cfg flags first, then confirm the server is reachable from an external network before assuming it is a Cfx-side problem.",
    },
    {
      q: "Should sv_master1 be commented out?",
      a: "Yes. sv_master1 is a legacy master-server setting. On a modern FXServer it should stay commented out (or empty). Uncommenting it or pointing it at an old value is a frequent reason a server boots fine but never registers in the list. Leave the line as the default shipped in the example server.cfg.",
    },
    {
      q: "How do I know if my FiveM server is reachable from the internet?",
      a: "From a network that is not your server's LAN (mobile data works), open http://YOUR_PUBLIC_IP:30120/info.json and http://YOUR_PUBLIC_IP:30120/dynamic.json in a browser. If they return JSON, the server is reachable and the problem is configuration or propagation. If they time out, it is a port or firewall problem on the host or router, and the listing cannot work until that is fixed.",
    },
    {
      q: "I fixed everything and it still is not listed. Now what?",
      a: "Give it a few minutes; listing is not instant. If it still does not appear, remove the most recently added resources, restart, and leave the server up for an hour, because a misbehaving resource can stall the heartbeat that registers your server. Also reset your client-side filters and search, since an over-filtered client list can hide a server that is actually listed.",
    },
  ],
  body: () => (
    <>
      <p>
        The console says <code>Server started</code>, players you tell the
        direct-connect details can join, but the server never shows up in the
        FiveM list. This is one of the most common new-server problems, and it is
        almost never random. It is a short list of causes, and they resolve
        fastest when you check them in order instead of editing{" "}
        <code>server.cfg</code> at random.
      </p>

      <PullQuote>
        A server that boots but will not list is a registration problem, not a
        crash. Either Cfx cannot validate your license, your config tells it not
        to list, or the outside world cannot reach your port.
      </PullQuote>

      <h2>First, split the problem in two</h2>
      <p>
        Every cause falls into one of two buckets: <strong>config</strong> (your{" "}
        <code>server.cfg</code> or license is telling Cfx not to list you) or{" "}
        <strong>reachability</strong> (Cfx and players cannot reach your server
        on the network). The single most useful test separates them: from a
        network that is <em>not</em> your server's LAN, open{" "}
        <code>http://YOUR_PUBLIC_IP:30120/info.json</code> in a browser. JSON
        back means reachability is fine and you have a config problem. A timeout
        means you have a network problem. Do this first; it halves the search.
      </p>

      <h2>The config checklist (in order)</h2>
      <ol>
        <li>
          <strong>License key.</strong> Confirm <code>sv_licenseKey</code> is
          present, valid, and generated from the Cfx.re Portal at{" "}
          <code>portal.cfx.re</code> for this server. A revoked, expired, or
          duplicated key (the same key running on two servers) will boot but not
          list. Regenerate it if you are unsure.
        </li>
        <li>
          <strong>
            <code>sv_master1</code> must stay commented.
          </strong>{" "}
          This is a legacy master-server line. On a modern FXServer it should be
          commented out or empty, exactly as the example config ships it.
          Uncommenting it is a classic cause of a server that runs but never
          registers.
        </li>
        <li>
          <strong>
            <code>sv_lan</code> must be <code>false</code>.
          </strong>{" "}
          With <code>sv_lan true</code> the server runs in LAN mode, skips Cfx
          registration entirely, and will never appear publicly. Set it to{" "}
          <code>false</code> for a public server.
        </li>
        <li>
          <strong>Identity variables set.</strong> Make sure{" "}
          <code>sv_hostname</code>, <code>sv_projectName</code>, and{" "}
          <code>sv_projectDesc</code> are set with correctly matched quotes. A
          stray quote in the hostname can break parsing of the lines after it.
        </li>
        <li>
          <strong>Endpoint privacy.</strong> Check{" "}
          <code>sv_endpointPrivacy</code>. With it on, your endpoint is hidden,
          which can make a server look missing or private in some clients. Turn
          it off while you debug.
        </li>
      </ol>

      <KeyFact label="The two-server key trap">
        Running the same <code>sv_licenseKey</code> on a staging copy and your
        live server at the same time can deregister one of them. Each running
        server needs its own key. This catches people the day they spin up a
        test box from a clone of production.
      </KeyFact>

      <h2>The reachability checklist</h2>
      <p>
        If <code>info.json</code> timed out from an outside network, the listing
        cannot work until the server is reachable. Walk the path the traffic
        takes:
      </p>
      <ol>
        <li>
          <strong>Port 30120, TCP and UDP.</strong> FiveM needs both protocols
          on port 30120 (or whatever <code>endpoint_add_tcp</code> /{" "}
          <code>endpoint_add_udp</code> specify) open on the host firewall and,
          for a home connection, forwarded on your router. UDP is the one people
          forget, and the list will not work without it.
        </li>
        <li>
          <strong>Host firewall.</strong> On a VPS, the cloud provider's
          security group or firewall is separate from the OS firewall. Open the
          port in both. On Windows, confirm the inbound rule actually applies to
          the FXServer process.
        </li>
        <li>
          <strong>Bind address.</strong> Make sure the server is binding to the
          right interface, not only <code>127.0.0.1</code>. The{" "}
          <code>endpoint_add_*</code> lines should use <code>0.0.0.0</code> so it
          listens on all interfaces.
        </li>
        <li>
          <strong>Re-test <code>info.json</code>.</strong> After each change,
          re-open <code>http://YOUR_PUBLIC_IP:30120/info.json</code> from
          outside. You are done with this section when it returns JSON.
        </li>
      </ol>

      <h2>If config and network are both clean</h2>
      <p>
        Two things remain. First, <strong>propagation</strong>: listing is not
        instant, so give a freshly fixed server a few minutes to appear. Second,
        a <strong>resource stalling the heartbeat</strong>: a misbehaving
        resource can hold up the registration the server sends to Cfx. Remove the
        most recently added resources, restart, and leave the server up for about
        an hour. If it appears with them removed, reintroduce them one at a time
        to find the culprit. Finally, rule out your own client: reset filters and
        clear the FiveM cache, because an over-filtered client list can hide a
        server that is, in fact, listed.
      </p>

      <p>
        Most of these causes live in the same file, so a clean config prevents
        the whole category. Pair this with the{" "}
        <Link
          href="/blog/fivem-server-cfg-performance-checklist"
          className="text-accent underline hover:text-accent-hover"
        >
          server.cfg performance checklist
        </Link>{" "}
        and keep your{" "}
        <Link
          href="/blog/how-to-update-fivem-server-artifacts"
          className="text-accent underline hover:text-accent-hover"
        >
          FXServer artifact current
        </Link>
        , since an outdated build can introduce its own registration and
        networking quirks.
      </p>

      <h2>Frequently asked questions</h2>
    </>
  ),
};

// @ts-expect-error, appending to the readonly tuple; intentional for MVP.
POSTS.push(
  SERVER_LAUNCH_POST,
  TEBEX_PRICING_POST,
  OX_LIB_POST,
  CFX_RANKING_POST,
  TPS_POST,
  HARDWARE_REQUIREMENTS_POST,
  FIX_LAG_RESMON_POST,
  ARTIFACT_UPDATE_POST,
  SERVER_COST_POST,
  NOT_LISTED_POST,
);

// Long-form SEO/GEO article batch (2026-07-13) — one file per post under ./posts/.
// @ts-expect-error, appending to the readonly tuple; intentional (matches above).
POSTS.push(...IMPORTED_POSTS);

export function getPostBySlug(slug: string): BlogPost | undefined {
  return POSTS.find((p) => p.slug === slug);
}

export function getAllPostSlugs(): string[] {
  return POSTS.map((p) => p.slug);
}
