import Link from "next/link";
import { KeyFact, PullQuote, KISHI_AUTHOR, type BlogPost } from "./_shared";

export const HOW_TO_INSTALL_QBCORE_SERVER_POST: BlogPost = {
  slug: "how-to-install-qbcore-server",
  title: "How to Install QBCore on a FiveM Server (Step by Step)",
  description:
    "How to install QBCore on a FiveM server: prerequisites, artifacts, database setup with oxmysql, cloning qb-core, server.cfg order, and common errors.",
  excerpt:
    "QBCore formally depends on oxmysql, so installing it out of order is the most common way a first build fails. This guide covers prerequisites, artifacts, database setup, cloning qbcore-framework/qb-core, server.cfg ensure order, first boot, and the errors that stop most new installs.",
  publishedAt: "2026-07-13",
  updatedAt: "2026-07-13",
  author: KISHI_AUTHOR,
  reviewedBy: KISHI_AUTHOR,
  tags: ["qbcore", "fivem-frameworks", "oxmysql", "server-setup"],
  category: "Frameworks",
  readingTime: 8,
  primaryQueryCluster: [
    "how to install qbcore",
    "qbcore installation guide",
    "qbcore fivem setup",
    "qb-core server setup",
  ],
  aiAnswerTarget:
    "Installing QBCore means setting up MariaDB and oxmysql first, since qb-core formally depends on oxmysql and imports its MySQL library directly in its resource manifest. From there you clone or download qbcore-framework/qb-core into your resources folder, import its qbcore.sql file into your database, and make sure server.cfg starts oxmysql before qb-core. txAdmin's Recipe Deployer can automate most of this through its built-in QBCore template.",
  ctaType: "fit-check",
  relatedLinks: [
    { label: "QBCore vs Qbox vs ESX: which framework fits", href: "/blog/qbcore-vs-qbox-vs-esx-framework-fit" },
    { label: "How to set up txAdmin for your FiveM server", href: "/blog/txadmin-setup-guide-fivem" },
    { label: "Learn FiveM: how to run and build a server", href: "/learn-fivem" },
  ],
  faq: [
    {
      q: "Do I need oxmysql to run QBCore?",
      a: "Yes. qb-core formally declares oxmysql as a dependency in its resource manifest and imports its MySQL library directly in its server scripts, so QBCore will not function without oxmysql installed and started first.",
    },
    {
      q: "Can I install QBCore without using git clone?",
      a: "Yes. GitHub lets you download any repository as a ZIP file from the repository page. Extracting that ZIP into your resources folder works the same as cloning it, with no functional difference for running the resource.",
    },
    {
      q: "Does txAdmin install QBCore automatically?",
      a: "Yes. txAdmin's Recipe Deployer includes a QBCore template under Popular Recipes that downloads qb-core, oxmysql, and the standard companion resources, then builds server.cfg and imports the database for you, automating most of the manual steps in this guide.",
    },
  ],
  body: () => (
    <>
      <p>
        QBCore is not a framework you drop into a resources folder and
        walk away from. It has a real dependency chain: a database has to
        exist before the framework can create characters, and one specific
        resource has to be running before QBCore itself will even start
        cleanly. Get that order wrong and you will spend an evening staring
        at console errors that all trace back to the same root cause.
      </p>
      <p>
        <strong>Short answer:</strong> installing QBCore means setting up
        MariaDB and oxmysql first, since qb-core formally depends on
        oxmysql and imports its MySQL library directly in its resource
        manifest. From there you clone or download qbcore-framework/qb-core
        into your resources folder, import its qbcore.sql file into your
        database, and make sure server.cfg starts oxmysql before qb-core.
        txAdmin&apos;s Recipe Deployer can automate most of this through
        its built-in QBCore template.
      </p>

      <h2>What qb-core is, and why the install order matters</h2>

      <h3>A framework core, not a standalone gamemode</h3>
      <p>
        The{" "}
        <a href="https://github.com/qbcore-framework/qb-core" target="_blank" rel="noopener noreferrer">
          qb-core repository
        </a>{" "}
        describes itself simply as the core resource for the framework,
        containing all of the core functionality and features. It is
        licensed GPL-3.0 and its license header credits ESX (Jérémie
        N&apos;gadi) and Joshua Eger for work dating back to 2015, which
        places QBCore in the same lineage as ESX rather than as an
        unrelated competitor.
      </p>

      <h3>The oxmysql dependency is not optional</h3>
      <p>
        This is the detail most install guides skim past. qb-core&apos;s
        own resource manifest lists{" "}
        <code>dependency &apos;oxmysql&apos;</code> explicitly, and its
        server scripts import{" "}
        <code>@oxmysql/lib/MySQL.lua</code> directly, ahead of qb-core&apos;s
        own server files. That is not a suggestion to install oxmysql at
        some point. It means qb-core is written assuming oxmysql&apos;s
        library already exists in memory when it starts. If oxmysql is
        missing or starts after qb-core in server.cfg, qb-core has nothing
        to import and fails immediately.
      </p>

      <h2>Prerequisites before you install anything</h2>
      <ul>
        <li>The FiveM server artifacts for your operating system, extracted and able to run FXServer.exe (Windows) or run.sh (Linux).</li>
        <li>A free Cfx.re license key, generated on the{" "}
          <a href="https://portal.cfx.re" target="_blank" rel="noopener noreferrer">Cfx.re Portal</a>.
        </li>
        <li>MariaDB installed, since oxmysql needs an actual MySQL-compatible server to connect to.</li>
        <li>A database client to run SQL imports, such as HeidiSQL on Windows or the mysql command line on Linux.</li>
      </ul>

      <h2>Step 1: get your artifacts and license key</h2>
      <p>
        Download the latest recommended server build for your platform,
        extract it, and run it once so you can confirm your license key
        works. Portal keys are bound to your Cfx.re account, not to a
        server IP, so the same key keeps working if you move the server
        to different hardware later.
      </p>
      <p>
        The steps differ slightly by platform. On Windows, this means
        extracting the artifact archive and running FXServer.exe directly.
        On Linux, it means downloading the matching Linux artifact, then
        extracting it with a command such as <code>tar -xf fx.tar.xz</code>{" "}
        and launching it with <code>./run.sh</code>. Linux installs also
        typically install MariaDB through the system package manager
        rather than a standalone installer, and if you need the database
        reachable from a separate application server, that means editing
        the bind address in MariaDB&apos;s configuration and opening the
        database port in your firewall, on top of the steps below.
      </p>

      <h2>Step 2: set up MariaDB and oxmysql</h2>
      <p>
        Install MariaDB and create a database plus a dedicated database
        user for your server, rather than connecting as root. Then download
        the{" "}
        <a href="https://github.com/overextended/oxmysql/releases/latest/download/oxmysql.zip" target="_blank" rel="noopener noreferrer">
          latest oxmysql release
        </a>{" "}
        and extract it into your resources folder. Two things matter here:
      </p>
      <ul>
        <li>Place oxmysql at the top of your resource list in server.cfg, before anything that depends on a database connection.</li>
        <li>Set the <code>mysql_connection_string</code> convar in a format such as <code>mysql://user:password@localhost:3306/qbcore</code>, or the equivalent semicolon-separated form. Avoid characters like <code>; , / ? : @ &amp; = + $ #</code> in your username or password, since they can conflict with the connection string format itself.</li>
      </ul>
      <p>
        Two optional convars are worth setting while you are in there:{" "}
        <code>mysql_slow_query_warning</code> flags queries slower than a
        threshold you choose, and <code>mysql_debug true</code> logs every
        query, which is useful while you are still debugging a fresh
        install and should be turned off again afterward.
      </p>

      <h2>Step 3: clone qb-core and import its database</h2>
      <p>
        Inside your resources folder, run:
      </p>
      <p>
        <code>git clone https://github.com/qbcore-framework/qb-core.git</code>
      </p>
      <p>
        If you would rather not use git, GitHub&apos;s repository page also
        offers a plain ZIP download that extracts the same way. Either
        method gives you the same files, including{" "}
        <code>qbcore.sql</code> at the repository root. Import that file
        into the database you created in Step 2 using HeidiSQL or the
        mysql command line. Skipping this step is a common cause of
        installs that boot but cannot create a character on first join,
        since the tables QBCore expects simply do not exist yet.
      </p>

      <h2>Step 4: configure config.lua</h2>
      <p>
        qb-core&apos;s <code>config.lua</code> is where server identity and
        economy defaults live. A few fields worth understanding before
        your first launch:
      </p>
      <ul>
        <li><code>Config.MaxPlayers</code> reads your server&apos;s <code>sv_maxclients</code> convar directly, defaulting to 48 if it is not set.</li>
        <li><code>Config.DefaultSpawn</code> is the vector4 coordinate new characters spawn at.</li>
        <li><code>Config.Money.MoneyTypes</code> defines starting cash, bank, and crypto balances for new characters. Changing these later does not remove balances already granted to existing players.</li>
        <li><code>Config.Server.Whitelist</code> and <code>Config.Server.WhitelistPermission</code> gate the server behind an ACE permission group, &apos;admin&apos; by default.</li>
        <li><code>Config.Server.Permissions</code> lists the permission groups QBCore expects to exist, which you still have to grant to real identifiers in server.cfg with <code>add_ace</code>.</li>
        <li><code>Config.Player.HungerRate</code> and <code>Config.Player.ThirstRate</code> control how quickly a character&apos;s needs decay, and <code>Config.Money.PayCheckTimeOut</code> sets how often a paycheck is issued in minutes. None of these need to change for a working first boot, but they are the first knobs most owners touch once real players are on the server.</li>
      </ul>
      <p>
        At the time of writing, qb-core&apos;s own resource manifest
        reports itself as version 1.3.0. Framework versions move quickly,
        so treat that as a snapshot rather than a number to chase; the
        dependency and file structure described here has been stable
        across recent releases.
      </p>
      <KeyFact label="The whitelist lockout trap">
        Turning on <code>Config.Server.Whitelist</code> without first
        granting the matching ACE group to your own identifier in
        server.cfg locks you out of your own server on the very first
        restart. Grant the permission group before you flip the whitelist
        on, not after.
      </KeyFact>

      <h2>Step 5: server.cfg ensure order</h2>
      <p>
        Given the dependency declared in qb-core&apos;s own manifest, the
        order in server.cfg is not cosmetic:
      </p>
      <ol>
        <li>Set <code>mysql_connection_string</code>, then <code>ensure oxmysql</code>.</li>
        <li><code>ensure qb-core</code>.</li>
        <li>Any companion resources you add afterward, such as multicharacter, spawn selection, inventory, or job scripts, since they depend on qb-core already being loaded.</li>
      </ol>
      <p>
        Recall from the official{" "}
        <a href="https://docs.fivem.net/docs/server-manual/server-commands/" target="_blank" rel="noopener noreferrer">
          server commands reference
        </a>: <code>ensure</code> restarts a resource if it is already
        running, or starts it if it was not. That makes it the right
        choice for this list, since it behaves predictably whether you are
        starting fresh or reloading after a config change.
      </p>

      <h2>Step 6: first boot, what to expect</h2>
      <p>
        On a clean start, watch the console for oxmysql confirming its
        database connection before qb-core initializes. qb-core itself
        only provides the framework core, it does not include a
        character-creation screen, spawn selection menu, or inventory UI
        on its own. Those come from separate companion resources installed
        after qb-core, which is why a bare qb-core install alone will not
        yet give you a playable character on first join.
      </p>
      <PullQuote>
        A QBCore server that boots without errors and a QBCore server that
        can actually create a character are two different milestones. The
        gap between them is almost always a missing SQL import or a
        resource that started before its dependency.
      </PullQuote>

      <h2>The faster path: letting txAdmin do this for you</h2>
      <p>
        Everything above is the manual path, useful for understanding what
        is actually happening and for diagnosing errors later. txAdmin&apos;s
        Recipe Deployer can do most of it for you: its Popular Recipes list
        includes a QBCore template that downloads qb-core and its standard
        companion resources, prompts you for database credentials during
        deploy, runs the SQL imports automatically, and writes server.cfg
        with the correct resource order already in place. If your goal is
        a working server rather than understanding every step, deploying
        the QBCore recipe through{" "}
        <Link href="/blog/txadmin-setup-guide-fivem">
          txAdmin&apos;s setup wizard
        </Link>{" "}
        gets you there with far fewer manual steps than cloning and
        wiring everything up by hand.
      </p>

      <h2>Common QBCore installation errors and how to fix them</h2>
      <ul>
        <li>
          <strong>qb-core errors immediately on start.</strong> Check that{" "}
          <code>oxmysql</code> appears above <code>qb-core</code> in
          server.cfg and is actually starting, not just present in the
          resources folder. qb-core&apos;s manifest declares oxmysql as a
          hard dependency, so a missing or late-starting oxmysql breaks it.
        </li>
        <li>
          <strong>Connection string fails silently.</strong> A database
          password containing reserved characters such as{" "}
          <code>; , / ? : @ &amp; = + $ #</code> can break the connection
          string format. Use a plain alphanumeric password, or switch to
          the semicolon key-value connection format instead of the URI
          format.
        </li>
        <li>
          <strong>Server boots but characters will not create.</strong>{" "}
          This almost always means <code>qbcore.sql</code> was never
          imported into the database your connection string points to.
          Reimport it and confirm the database name in HeidiSQL or the
          mysql client matches your connection string exactly.
        </li>
        <li>
          <strong>Locked out after enabling whitelist.</strong> Grant your
          own identifier the ACE group referenced by{" "}
          <code>Config.Server.WhitelistPermission</code> in server.cfg
          before enabling <code>Config.Server.Whitelist</code>, not after.
        </li>
        <li>
          <strong>First boot hangs or seems stuck.</strong> Let dependency
          installation finish completely on first launch rather than
          restarting midway; interrupting it before it completes is a
          documented cause of broken first installs.
        </li>
      </ul>

      <h2>Where self-install stops being enough</h2>
      <p>
        Getting a QBCore server to boot is a solved problem once you know
        the dependency order. What this guide does not cover is whether
        the third-party jobs, vehicles, and inventory scripts you add on
        top of QBCore are actually compatible with each other, or whether
        your server.cfg is tuned for the player count you are targeting.
        That is a different kind of testing than a clean install checklist
        can give you.
      </p>
      <p>
        If you want your framework choice and script stack reviewed before
        you add real content, our{" "}
        <Link href="/blog/qbcore-vs-qbox-vs-esx-framework-fit">
          framework fit guide
        </Link>{" "}
        covers how QBCore compares to Qbox and ESX for a 2026 build, and a{" "}
        <Link href="/custom-fivem-scripts">scoped build engagement</Link>{" "}
        can cover configuration and compatibility testing beyond the
        install itself.
      </p>

      <h2>The bottom line on installing QBCore</h2>
      <p>
        QBCore&apos;s install steps are not complicated in isolation.
        Database, then oxmysql, then qb-core, then everything else. Where
        first installs actually fail is skipping the SQL import, starting
        resources out of order, or flipping on the whitelist before
        granting the matching ACE group. Follow the dependency chain qb-core
        itself declares, and the rest of the install is mostly waiting for
        downloads to finish.
      </p>
    </>
  ),
};

