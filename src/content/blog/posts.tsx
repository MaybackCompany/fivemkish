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
  /** FAQ items rendered in-page ("Quick answers") AND emitted as FAQPage
   *  JSON-LD by blog/[slug]/page.tsx (B11) — keep q/a matching visible copy. */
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
  name: "Kishi",
  role: "Co-Founder, Quasar Store · FiveM Coach by Quasar",
  url: "https://fivemcoach.com/about",
  image: "/landing-v2-assets/operators/kishi.webp",
};

const FIX_ORDER_CHECKLIST_POST: BlogPost = {
  slug: "fivem-server-fix-order-before-buying-scripts",
  heroImage: "/images/blog/fivem-server-fix-order-before-buying-scripts.webp",
  title: "FiveM Server X-Ray Audit: What To Check Before Buying More Scripts",
  description:
    "A practical FiveM Server X-Ray checklist for owners who want to know what is broken, what to skip, and what to buy next.",
  excerpt:
    "Before you buy another script, check the stack you already have. A Server X-Ray Audit gives your server a priority list: compatibility, framework fit, server.cfg, hosting, Tebex setup, and the exact blocker to solve first.",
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
    "A FiveM Server X-Ray Audit reviews your framework, scripts, server.cfg, hosting, Tebex setup, screenshots, and launch plan before you spend more money. The output should tell you what is broken, what to keep, what to remove, what not to buy, and what support level fits next.",
  ctaType: "fix-order",
  relatedLinks: [
    { label: "Start the Server X-Ray Audit", href: "/audit" },
    { label: "Compare support levels", href: "/en#pricing" },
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
        The expensive mistake is not buying one bad script. It is buying five
        assets before you know which part of the server is actually broken.
      </p>
      <p>
        A FiveM Server X-Ray Audit is the checklist we use before recommending a
        membership, migration, or scoped build. It puts diagnosis before spend.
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
        Do not buy a script to solve a symptom until you know the system causing
        it. Compatibility and launch order usually cost owners more than the
        script price itself.
      </KeyFact>
      <h2>What the report should tell you</h2>
      <p>
        A useful Server X-Ray Audit gives the top blockers, what to keep, what to remove,
        what not to buy, and the next support level that actually fits. If you
        only need self-serve resources, do not buy execution. If the stack needs
        hands-on work, scope it before anyone touches production.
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
    "Framework choice should come from your team, script catalog, migration cost, and launch stage. This guide gives the decision filter before you rebuild a whole server.",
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
    "Choose ESX if your server depends on the largest legacy script catalog, QBCore if your team already knows its ecosystem, and QBox if you want a cleaner modern base and can accept a narrower compatibility set.",
  ctaType: "fix-order",
  relatedLinks: [
    { label: "Get a framework Server X-Ray Audit", href: "/audit" },
    { label: "ESX to QBCore migration: what breaks", href: "/blog/how-to-migrate-esx-to-qbcore" },
    { label: "FiveM Coach vs learning on YouTube", href: "/compare/youtube" },
  ],
  faq: [
    {
      q: "Is QBox better than QBCore?",
      a: "QBox can be cleaner for new builds, but QBCore may be easier if your team and script stack already depend on QBCore resources.",
    },
    {
      q: "Should an ESX server migrate?",
      a: "Only if the migration cost is lower than the ongoing compatibility pain. Many ESX servers should audit first and migrate only when the roadmap justifies it.",
    },
  ],
  body: () => (
    <>
      <p>
        Framework choice is not a popularity contest. It is a cost decision:
        what your scripts require, what your team understands, and what your
        launch timeline can survive.
      </p>
      <p>
        <strong>Short answer:</strong> Choose ESX if your server depends on the
        largest legacy script catalog or you inherited an ESX stack. Choose
        QBCore if your team and scripts already live in its ecosystem and you
        want a familiar modern roleplay base. Choose QBox if you are starting
        fresh, want cleaner architecture, and can validate compatibility before
        buying a large catalog. The right pick is the one with the lowest total
        cost across scripts, staff knowledge, and launch speed, not the most
        popular name.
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
            <td>Largest legacy catalog; most paid and free scripts target it first</td>
            <td>Very large roleplay catalog with strong community coverage</td>
            <td>Smaller but growing; many scripts ship a QBox-compatible build</td>
          </tr>
          <tr>
            <td>Architecture</td>
            <td>Mature and battle-tested, with older patterns layered over years of releases</td>
            <td>QBCore lineage; familiar shared objects and event style</td>
            <td>Modern refactor of QBCore aimed at cleaner structure and stricter conventions</td>
          </tr>
          <tr>
            <td>Best for</td>
            <td>Owners who inherited an ESX stack or need the broadest script support</td>
            <td>Teams already fluent in QBCore-native scripts and resources</td>
            <td>Fresh builds that can validate compatibility before buying a large catalog</td>
          </tr>
          <tr>
            <td>Migration cost</td>
            <td>Low if you stay; high to leave once dozens of ESX scripts depend on it</td>
            <td>Moderate; many QBCore resources port with light adjustment</td>
            <td>Lower from QBCore than from ESX, since QBox shares much of the QBCore shape</td>
          </tr>
        </tbody>
      </table>
      <h2>Choose ESX when</h2>
      <p>
        You need the broadest legacy script catalog, inherited an ESX stack, or
        have staff who already know xPlayer patterns. ESX is often the lowest
        migration-risk path for older servers. Because so many older resources
        were written against ESX first, you can usually find a working script
        for a given feature without commissioning custom work, which keeps
        early build cost down even if the codebase feels dated.
      </p>
      <h2>Choose QBCore when</h2>
      <p>
        Your team already works in QBCore, your scripts are QBCore-native, and
        you want a familiar modern roleplay ecosystem with strong community
        coverage. Staying on the framework your team already knows means fixes
        and new features ship faster, and the large community footprint means
        most problems you hit have already been solved and documented by
        someone else running a similar stack.
      </p>
      <h2>Choose QBox when</h2>
      <p>
        You are starting fresh, want cleaner architecture, and can validate
        compatibility before buying a large catalog of scripts. A cleaner,
        more modern base is easier to maintain and extend as your server
        grows, but the trade is a narrower set of ready-made resources, so you
        should confirm the scripts your concept depends on actually run on QBox
        before you commit the build to it.
      </p>
      <KeyFact label="Framework decision">
        The best framework is the one with the lowest total cost across
        scripts, staff knowledge, launch speed, and future maintenance.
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
    …54775 tokens truncated…uide explains what artifacts are, the difference between recommended and latest builds, where to get them, and how to update safely without breaking a live server.",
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

