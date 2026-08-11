import Link from "next/link";
import { KeyFact, PullQuote, KISHI_AUTHOR, type BlogPost } from "./_shared";

export const QBOX_SERVER_SETUP_GUIDE_POST: BlogPost = {
  slug: "qbox-server-setup-guide",
  title: "How to Set Up a Qbox FiveM Server (2026 Guide)",
  description:
    "Set up a Qbox FiveM server correctly: what Qbox actually is, the ox_lib/oxmysql/ox_inventory dependency stack, server.cfg order, and migrating QBCore scripts.",
  excerpt:
    "Qbox is QBCore's successor, built on the ox ecosystem instead of standalone. This guide covers what that actually means, the exact dependency stack qbx_core requires, the recipe versus manual install paths, and what breaks when you migrate existing QBCore scripts.",
  publishedAt: "2026-07-13",
  updatedAt: "2026-07-13",
  author: KISHI_AUTHOR,
  reviewedBy: KISHI_AUTHOR,
  tags: ["qbox", "qbx-core", "fivem-frameworks", "qbcore-migration", "server-setup"],
  category: "Frameworks",
  readingTime: 9,
  primaryQueryCluster: [
    "how to install qbox fivem",
    "qbox server setup",
    "qbx_core install guide",
    "migrate qbcore to qbox",
    "qbox vs qbcore fivem",
  ],
  aiAnswerTarget:
    "Setting up a Qbox FiveM server means installing MariaDB 10.9 or newer, then the dependency stack in the order qbx_core itself declares: oxmysql, ox_lib, then qbx_core, then ox_inventory, with OneSync enabled and a minimum FXServer build of 10731. The fastest path is txAdmin's Popular Recipes QBox Framework recipe, which automates that same stack and its SQL import.",
  ctaType: "fit-check",
  relatedLinks: [
    { label: "QBCore vs Qbox vs ESX: which framework fits", href: "/blog/qbcore-vs-qbox-vs-esx-framework-fit" },
    { label: "ox_lib explained for FiveM developers", href: "/blog/ox-lib-explained-fivem" },
    { label: "How to install ESX on a FiveM server", href: "/blog/how-to-install-esx-legacy-server" },
  ],
  faq: [
    {
      q: "Is Qbox the same as QBCore?",
      a: "No. Qbox (qbx_core) is a separate framework created in September 2022 as qb-core's successor, built on ox_lib, oxmysql, and ox_inventory instead of standalone libraries. A bridge layer gives it near-complete compatibility with existing QBCore resources.",
    },
    {
      q: "Can I run my existing QBCore scripts on Qbox?",
      a: "Most run unmodified through the bridge layer, which Qbox's own documentation describes as roughly 99 percent compatible. Job and gang grades change from quoted strings to plain numbers, and some direct QBCore.Object calls need to become export calls.",
    },
    {
      q: "Does Qbox require MariaDB specifically?",
      a: "Yes. Qbox's setup documentation requires MariaDB 10.9.0 or newer, recommends the 12.3 LTS release, and states that plain MySQL and XAMPP are not supported.",
    },
  ],
  body: () => (
    <>
      <p>
        QBCore has been the default recommendation for new roleplay servers for
        years, but a lot of 2026 setup guides now point somewhere else first:
        Qbox. If you have not looked closely, it is easy to assume that is just a
        renamed QBCore, and that assumption causes real setup mistakes.
      </p>
      <p>
        <strong>Short answer:</strong> Qbox is a separate framework built around
        qbx_core, using ox_lib, oxmysql, and ox_inventory instead of standalone
        libraries, with a bridge layer that keeps most existing QBCore resources
        working. Setting it up correctly means installing that dependency stack
        in the right order, enabling OneSync, meeting the minimum server build
        qbx_core itself declares, and importing its SQL schema before first
        boot.
      </p>

      <h2>What Qbox actually is</h2>
      <p>
        Qbox is developed under the{" "}
        <a href="https://github.com/Qbox-project/qbx_core" target="_blank" rel="noopener noreferrer">
          Qbox-project
        </a>{" "}
        organization on GitHub. Its own README describes qbx_core as
        &quot;a framework created on September 27, 2022, as a successor to
        qb-core,&quot; built to continue QBCore&apos;s foundation while adopting
        the overextended ox libraries that also power ox_lib and ox_inventory.
        The project ships a bridge layer described in the same README as
        providing &quot;backwards compatibility with most QB resources with 0
        effort required,&quot; which is the main reason server owners can move to
        it without rewriting an existing script library from scratch. Under the
        hood, qbx_core&apos;s own resource manifest declares{" "}
        <code>provide &apos;qb-core&apos;</code>, which is what makes that
        compatibility work at a technical level: any script that lists{" "}
        <code>qb-core</code> as a dependency resolves against qbx_core
        automatically, without the script itself needing to be edited or
        renamed.
      </p>
      <p>
        Under the hood it still includes familiar QBCore concepts: built-in
        multicharacter support, multi-job and multi-gang handling, a queue system
        for full servers, and persistent player vehicles, all exposed through an
        export-based API rather than a single global core object.
      </p>
      <p>
        qbx_core also exposes three optional modules for anyone building custom
        resources on top of it: Hooks, which lets other resources extend
        qbx_core&apos;s behavior in an ox-style pattern; Logger, which routes
        log output either to Discord or through ox_lib&apos;s own logger; and
        Lib, a set of common helpers for tables, strings, math, native audio,
        vehicles, and drawing text. None of the three are required to run a
        server, but they matter if you or a developer plan to write anything
        custom against Qbox rather than only installing pre-built scripts.
      </p>

      <h2>Prerequisites before you install anything</h2>
      <ul>
        <li>
          <strong>MariaDB, not plain MySQL.</strong> Qbox&apos;s setup
          documentation specifies MariaDB 10.9.0 as the practical minimum, with
          the 12.3 LTS release recommended, and explicitly states that XAMPP is
          not supported.
        </li>
        <li>
          <strong>A current FXServer artifact.</strong> qbx_core&apos;s own
          fxmanifest.lua lists <code>/server:10731</code> as a dependency,
          meaning that build number is the minimum server version it expects to
          run against. Use the official{" "}
          <a href="https://docs.fivem.net/docs/server-manual/setting-up-a-server-txadmin/" target="_blank" rel="noopener noreferrer">
            txAdmin setup guide
          </a>{" "}
          if you have not stood up a server yet.
        </li>
        <li>
          <strong>OneSync enabled.</strong> It is listed as a direct dependency
          in the same manifest, alongside ox_lib and oxmysql.
        </li>
        <li>
          A free license key from the{" "}
          <a href="https://portal.cfx.re" target="_blank" rel="noopener noreferrer">
            Cfx.re Portal
          </a>
          .
        </li>
      </ul>

      <h2>Two ways to install: recipe or manual</h2>
      <h3>The recipe path</h3>
      <p>
        Qbox&apos;s own setup documentation is direct about which path it
        recommends: it says plainly that it highly recommends using txAdmin to
        install your FiveM server rather than assembling one resource at a
        time. During the setup wizard, download the latest FXServer artifacts,
        extract them, launch <code>FXServer.exe</code>, and once txAdmin is
        running, choose Popular Recipes and select the QBox Framework recipe.
        It installs qbx_core, ox_lib, oxmysql, and ox_inventory together and
        runs the required SQL automatically, which removes most of the manual
        sequencing risk described below.
      </p>
      <h3>The manual path</h3>
      <p>
        If you are building resource-by-resource, clone or download each
        dependency from its official repository:{" "}
        <a href="https://github.com/overextended/oxmysql" target="_blank" rel="noopener noreferrer">oxmysql</a>,{" "}
        <a href="https://github.com/overextended/ox_lib" target="_blank" rel="noopener noreferrer">ox_lib</a>,{" "}
        <a href="https://github.com/overextended/ox_inventory" target="_blank" rel="noopener noreferrer">ox_inventory</a>, and{" "}
        <a href="https://github.com/Qbox-project/qbx_core" target="_blank" rel="noopener noreferrer">qbx_core</a>{" "}
        itself. This gives you more control over versions but puts the load
        order entirely on you.
      </p>

      <h2>The dependency stack, in the order it actually loads</h2>
      <p>
        qbx_core&apos;s fxmanifest.lua declares its dependencies as{" "}
        <code>/server:10731</code>, <code>/onesync</code>,{" "}
        <code>ox_lib</code>, and <code>oxmysql</code>, and its server scripts
        import <code>@oxmysql/lib/MySQL.lua</code> and{" "}
        <code>@ox_lib/init.lua</code> directly. ox_inventory adds one more link
        to the chain, since it needs both oxmysql and ox_lib plus a framework
        resource already running before it starts. In practice, your server.cfg
        should ensure resources in this order:
      </p>
      <pre>
        <code>{`set onesync on

ensure oxmysql
ensure ox_lib
ensure qbx_core
ensure ox_inventory`}</code>
      </pre>
      <KeyFact label="Why order breaks servers, not scripts">
        qbx_core imports ox_lib and oxmysql directly in its own manifest, and
        ox_inventory depends on qbx_core in turn. Starting any of these out of
        sequence produces errors that look like missing exports or a broken
        script, when the real cause is a resource trying to call something that
        has not loaded yet.
      </KeyFact>

      <h2>Telling ox_inventory it is running on Qbox</h2>
      <p>
        ox_inventory does not detect your framework automatically; it reads a
        convar that defaults to ESX if you never set it. On a Qbox server, set
        it explicitly in server.cfg:
      </p>
      <pre>
        <code>{`setr inventory:framework "qbx"`}</code>
      </pre>
      <p>
        Note the value is <code>qbx</code>, matching the bridge folder
        ox_inventory loads internally, not <code>qbox</code> or{" "}
        <code>qb</code>. Getting this string wrong is a common, easy-to-miss
        mistake, since the server boots fine either way and only the inventory
        integration silently fails to bridge correctly. ox_inventory also
        checks minimum versions of its two dependencies on startup and refuses
        to load if either is too old, so keep oxmysql and ox_lib current
        rather than pinned to whatever version you installed first. If you are
        also running ox_target for interaction prompts, start it before
        ox_inventory; ox_inventory checks for it at boot and logs a warning if
        it is not already running.
      </p>

      <h2>Database setup</h2>
      <p>
        qbx_core ships its own schema file, <code>qbx_core.sql</code>, inside
        the resource. Import it into the MariaDB database your connection
        string points to before first boot. If you are migrating an existing
        QBCore database rather than starting fresh, Qbox&apos;s own migration
        documentation lists three required schema changes beyond running that
        file: add a <code>last_logged_out</code> column to the players table,
        change the collation of <code>players.citizenid</code> to{" "}
        <code>utf8mb4_unicode_ci</code>, and create a new{" "}
        <code>player_groups</code> table to support Qbox&apos;s multijob
        system.
      </p>

      <h2>Migrating existing QBCore scripts</h2>
      <p>
        This is the part owners considering a switch usually worry about most,
        and the practical answer is that it is less disruptive than rewriting a
        framework migration usually implies. Qbox&apos;s own documentation
        describes roughly 99 percent compatibility with existing QB scripts
        through the bridge layer, so most jobs, garages, and shop scripts keep
        working without edits.
      </p>
      <p>
        The changes that do require attention: job and gang grades switch from
        quoted string values to plain numbers, which means updating{" "}
        <code>qbx_core/shared/jobs.lua</code> and{" "}
        <code>qbx_core/shared/gangs.lua</code> to match. In the current
        qbx_core repository, a job definition&apos;s grades look like this:
      </p>
      <pre>
        <code>{`['police'] = {
    label = 'LSPD',
    type = 'leo',
    grades = {
        [0] = { name = 'Recruit', payment = 50 },
        [1] = { name = 'Officer', payment = 75 },
    },
}`}</code>
      </pre>
      <p>
        Notice the grade keys are plain numbers in square brackets, not quoted
        strings like <code>[&apos;0&apos;]</code>. A job config copied
        directly from a QBCore server with quoted grade keys will not error
        loudly; it will simply fail to match ranks correctly, which is exactly
        the kind of silent bug that is expensive to track down after launch.
      </p>
      <p>
        The global core object is also gone. Code that read from it directly
        needs to move to export calls, for example replacing a direct{" "}
        <code>QBCore.Shared.Jobs</code> reference with{" "}
        <code>exports.qbx_core:GetJobs()</code>. Neither change is difficult on
        its own, but skipping them is the most common reason a migrated script
        loads without errors and then behaves incorrectly at runtime.
      </p>
      <PullQuote>
        The bridge layer solves compatibility. It does not solve the handful of
        breaking changes Qbox lists explicitly, and those are exactly the ones
        that get skipped during a rushed migration.
      </PullQuote>

      <h2>First boot checklist</h2>
      <p>
        Start the server and confirm oxmysql reports a successful database
        connection before anything else. qbx_core should load without
        dependency warnings referencing ox_lib or oxmysql. Connect with a
        client and confirm the built-in multicharacter flow presents a
        character screen, then create a character and restart the server to
        confirm the data actually persists in the database you just imported.
      </p>
      <p>
        Work through this before opening the server to real players:
      </p>
      <ul>
        <li>Create and delete a character to confirm both the creation and cleanup paths hit the database correctly.</li>
        <li>Assign yourself a job and a gang and confirm the correct grade name and rank show up after reconnecting, not just immediately after the command.</li>
        <li>Open ox_inventory as a player and confirm it loads the framework&apos;s item list rather than showing an empty or default inventory.</li>
        <li>Restart the server with no one connected to confirm a cold boot produces no dependency errors, since a warm restart can mask a load-order problem a cold one will not.</li>
      </ul>

      <h2>Where a working install stops being enough</h2>
      <p>
        A clean Qbox boot tells you the framework is healthy. It does not tell
        you whether the two dozen scripts you plan to run on top of it were
        actually built or verified against Qbox&apos;s bridge layer rather than
        against raw QBCore. That gap is where{" "}
        <Link href="/custom-fivem-scripts">scoped build and compatibility work</Link>{" "}
        earns its keep, particularly for owners migrating an active community
        rather than starting from zero.
      </p>
      <p>
        If you have not committed to Qbox yet, our{" "}
        <Link href="/blog/qbcore-vs-qbox-vs-esx-framework-fit">framework fit comparison</Link>{" "}
        lays out how it stacks up against QBCore and ESX for different server
        types before you invest setup time in any of them.
      </p>

      <h2>The bottom line</h2>
      <p>
        Qbox is not QBCore with a new name. It is a distinct framework built on
        the ox ecosystem, and treating it that way, respecting its declared
        dependency order, its MariaDB requirement, and its documented migration
        changes, is what separates a stable launch from a server that boots
        fine and then breaks the first time a real player touches a job or
        gang system.
      </p>
    </>
  ),
};

