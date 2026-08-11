import Link from "next/link";
import { KeyFact, PullQuote, KISHI_AUTHOR, type BlogPost } from "./_shared";

export const HOW_TO_INSTALL_ESX_LEGACY_SERVER_POST: BlogPost = {
  slug: "how-to-install-esx-legacy-server",
  title: "How to Install ESX on a FiveM Server (Step by Step)",
  description:
    "Install ESX Legacy on a FiveM server the right way: oxmysql first, es_extended second, the correct database import, and the exact server.cfg load order.",
  excerpt:
    "Most ESX installs fail for the same reason: resources loading in the wrong order or a database that never connects. This walkthrough covers prerequisites, the real dependency chain, the database import, and the server.cfg lines ESX itself ships with.",
  publishedAt: "2026-07-13",
  updatedAt: "2026-07-13",
  author: KISHI_AUTHOR,
  reviewedBy: KISHI_AUTHOR,
  tags: ["esx", "esx-legacy", "fivem-frameworks", "server-setup", "oxmysql"],
  category: "Frameworks",
  readingTime: 9,
  primaryQueryCluster: [
    "how to install esx legacy",
    "esx fivem server setup",
    "install es_extended fivem",
    "esx legacy database import",
    "esx server.cfg setup",
  ],
  aiAnswerTarget:
    "Installing ESX Legacy on a FiveM server means installing oxmysql first, then the esx_core repository (es_extended plus its [core] resource category), importing the legacy.sql database schema, and loading resources in this exact server.cfg order: oxmysql, es_extended, then [core]. Getting that load order and the mysql_connection_string right resolves the majority of first-boot ESX errors.",
  ctaType: "fit-check",
  relatedLinks: [
    { label: "QBCore vs Qbox vs ESX: which framework fits", href: "/blog/qbcore-vs-qbox-vs-esx-framework-fit" },
    { label: "txAdmin setup guide for FiveM", href: "/blog/txadmin-setup-guide-fivem" },
    { label: "Audit your FiveM script compatibility before launch", href: "/blog/audit-fivem-script-compatibility-before-launch" },
  ],
  faq: [
    {
      q: "Do I need oxmysql to install ESX Legacy?",
      a: "Yes. es_extended declares oxmysql as a dependency in its own fxmanifest.lua, and it loads its database library through it. Install and start oxmysql before es_extended or the framework will not boot.",
    },
    {
      q: "What database file do I import for ESX Legacy?",
      a: "Import legacy.sql, found in the [SQL] folder of the esx_core repository. Older guides reference an es_extended.sql file; that name is outdated for the current esx-legacy repo structure.",
    },
    {
      q: "Why do I get \"Native XXXXXXXX is not supported\" on ESX?",
      a: "This almost always means your FXServer artifact build is outdated relative to what ESX Legacy expects. Download the current recommended build from the Cfx.re artifacts server and restart.",
    },
  ],
  body: () => (
    <>
      <p>
        You picked ESX, downloaded the files, dropped them in your resources folder,
        and the server still will not boot cleanly. That is the single most common
        support thread in ESX communities, and it almost never comes down to a
        broken script. It comes down to load order: something started before the
        thing it depends on.
      </p>
      <p>
        <strong>Short answer:</strong> install oxmysql first, then the esx_core
        repository, import the legacy.sql database schema, and load resources in
        this exact server.cfg order: oxmysql, es_extended, then the [core] resource
        category. That single sequence, plus a correctly formatted
        mysql_connection_string, resolves most of the errors new ESX installs run
        into on first boot.
      </p>

      <h2>What ESX Legacy actually is</h2>
      <p>
        ESX Legacy is the actively maintained version of ESX, published under the{" "}
        <a href="https://github.com/esx-framework/esx_core" target="_blank" rel="noopener noreferrer">
          esx-framework/esx_core
        </a>{" "}
        repository on GitHub. ESX describes itself, on that same repository, as
        being used by more than 12,000 communities, and the core resource,
        es_extended, is currently on major version 1.13 in the framework&apos;s own
        fxmanifest.lua. It is the oldest of the mainstream FiveM roleplay
        frameworks and still the one with the largest library of ready-made
        scripts, which is why it remains a default starting point for new server
        owners.
      </p>
      <p>
        The repository is not just es_extended. It ships a whole category of
        resources bundled inside a folder literally named{" "}
        <code>[core]</code>, including esx_menu_default, esx_menu_list,
        esx_menu_dialog, esx_multicharacter, esx_identity, esx_loadingscreen, and
        several others. Understanding that structure matters, because it changes
        how you write your server.cfg.
      </p>
      <p>
        Each of those [core] resources has a specific job, and none of them are
        cosmetic extras you can safely skip:
      </p>
      <ul>
        <li>
          <strong>esx_menu_default, esx_menu_list, esx_menu_dialog</strong>: the
          shared menu system almost every other ESX addon script calls into.
        </li>
        <li>
          <strong>esx_identity</strong>: the character-detail form (name, date of
          birth, and similar fields) shown before a player spawns in.
        </li>
        <li>
          <strong>esx_multicharacter</strong>: the multi-character selection and
          creation screen, maintained as a separate submodule.
        </li>
        <li>
          <strong>esx_loadingscreen</strong>: the loading screen shown while
          assets stream in on connect.
        </li>
        <li>
          <strong>esx_notify, esx_progressbar, esx_textui</strong>: the shared UI
          primitives (notifications, progress bars, text prompts) that other ESX
          scripts expect to already be running.
        </li>
        <li>
          <strong>skinchanger and cron</strong>: character appearance handling
          and a scheduled-task utility used internally by other core resources.
        </li>
      </ul>
      <p>
        ESX also maintains a separate, official addons layer beyond{" "}
        <code>[core]</code>, covering things like a police job, a banking
        system, and a vehicle shop. Those addons are optional by design, unlike
        anything inside <code>[core]</code> itself, which the framework assumes
        is present. Add them one at a time and restart between each addition;
        installing five addon scripts at once and then troubleshooting a
        single error across all five is far slower than confirming each one
        boots cleanly on its own first.
      </p>

      <h2>Prerequisites before you touch a resource folder</h2>
      <ul>
        <li>
          A working FXServer install with a recent artifact build. Cfx.re publishes
          this through its own txAdmin setup flow; see the official{" "}
          <a href="https://docs.fivem.net/docs/server-manual/setting-up-a-server-txadmin/" target="_blank" rel="noopener noreferrer">
            setting up a server with txAdmin
          </a>{" "}
          guide if you have not gone through it yet.
        </li>
        <li>
          A MySQL or MariaDB database server you can create a schema and user on,
          reachable from the machine running FXServer.
        </li>
        <li>
          A free server license key from the{" "}
          <a href="https://portal.cfx.re" target="_blank" rel="noopener noreferrer">
            Cfx.re Portal
          </a>
          , which every FiveM server needs regardless of framework. Creating
          one takes a display name only; no server IP is required.
        </li>
        <li>
          OneSync enabled. es_extended requires it starting with ESX Legacy
          1.7.5, and it is a standard requirement for any modern roleplay server
          regardless of player count.
        </li>
      </ul>

      <h2>Step 1: install oxmysql before anything else</h2>
      <p>
        es_extended&apos;s own fxmanifest.lua lists{" "}
        <code>oxmysql</code> as a direct dependency, and it loads its database
        client through <code>@oxmysql/lib/MySQL.lua</code>. That is not
        incidental. If oxmysql is missing, disabled, or starts after
        es_extended in your server.cfg, ESX cannot reach the database at all
        and every character-related feature fails immediately.
      </p>
      <p>
        Download the current release from{" "}
        <a href="https://github.com/overextended/oxmysql" target="_blank" rel="noopener noreferrer">
          github.com/overextended/oxmysql
        </a>
        , drop it into your resources folder, and set your connection string in
        server.cfg. Either format works:
      </p>
      <pre>
        <code>{`set mysql_connection_string "mysql://user:password@localhost/esx_database?charset=utf8mb4"`}</code>
      </pre>
      <p>
        Avoid special characters such as <code>@ : / ? &amp; = + $ #</code> in your
        username or password. If your password contains one, it will silently
        break the connection string parser and produce a database error that has
        nothing to do with your credentials being wrong.
      </p>
      <p>
        Confirm oxmysql actually connected before installing anything else on
        top of it. Start the server with only <code>ensure oxmysql</code>{" "}
        present and watch the console: a clean start prints no MySQL errors. If
        it fails here, fix the connection string or database availability
        first, since every ESX error later on that mentions the database traces
        back to this exact step.
      </p>

      <h2>Step 2: install es_extended and the [core] category</h2>
      <p>
        Clone or download{" "}
        <a href="https://github.com/esx-framework/esx_core" target="_blank" rel="noopener noreferrer">
          esx_core
        </a>{" "}
        into your resources folder. The repository uses git submodules, most
        notably esx_multicharacter, so if you clone it with plain{" "}
        <code>git clone</code> you need to also run{" "}
        <code>git submodule update --init --recursive</code> afterward, or pull
        the full source zip from the repository&apos;s releases instead, which
        already includes everything.
      </p>
      <p>
        Inside the repository you will find a folder named <code>[core]</code>{" "}
        containing es_extended itself alongside every resource listed above.
        Keep the folder and resource names exactly as they appear in the repo;
        FiveM matches server.cfg entries against the resource name declared in
        each fxmanifest.lua, not the folder path, so a renamed folder will not
        by itself break anything but a renamed resource folder that no longer
        matches what other scripts expect to <code>ensure</code> against will.
      </p>
      <KeyFact label="What a bracketed folder means">
        Any resource folder wrapped in square brackets, like{" "}
        <code>[core]</code>, is a category, not a resource itself. FiveM lets you
        target the whole category in one line with <code>ensure [core]</code>,
        which starts every resource inside it without listing each one
        individually.
      </KeyFact>

      <h2>Step 3: import the database schema</h2>
      <p>
        The import file lives at <code>[SQL]/legacy.sql</code> inside esx_core.
        Older tutorials reference an <code>es_extended.sql</code> file; that
        filename does not match the current esx-legacy repository structure, so
        if a guide tells you to look for it, treat that guide as stale. Create an
        empty database matching the name in your connection string, then import{" "}
        <code>legacy.sql</code> into it before you ever start the server.
      </p>

      <h2>Step 4: get the server.cfg load order right</h2>
      <p>
        This is the part most first-time installs get wrong. The official
        esx_core repository ships its own reference server.cfg, and the resource
        section looks like this:
      </p>
      <pre>
        <code>{`set onesync on
set mysql_connection_string "mysql://user:password@localhost/es_extended?waitForConnections=true&charset=utf8mb4"

## Default & Standalone resources
ensure oxmysql

## ESX Legacy
ensure es_extended
ensure [core]`}</code>
      </pre>
      <p>
        Note the sequence: oxmysql, then es_extended, then the whole{" "}
        <code>[core]</code> category. The file also sets{" "}
        <code>sv_enforceGameBuild 3095</code> with a comment referencing the
        mp2023_02 content update, which is worth keeping in your own server.cfg
        unless you have a specific reason to target a different build. For the
        full official file, see it directly in the{" "}
        <a href="https://github.com/esx-framework/esx_core/blob/main/server.cfg" target="_blank" rel="noopener noreferrer">
          esx_core repository
        </a>
        . If you want the general logic behind how FiveM parses category folders
        and resource order, Cfx.re&apos;s own{" "}
        <a href="https://docs.fivem.net/docs/scripting-manual/introduction/introduction-to-resources/" target="_blank" rel="noopener noreferrer">
          introduction to resources
        </a>{" "}
        page explains it directly.
      </p>

      <h2>Recommended vs latest: picking the right artifact channel</h2>
      <p>
        Cfx.re publishes FXServer artifacts on more than one channel: a
        recommended build, tested and stable, and a newer optional or latest
        build that carries fixes and features ahead of the recommended
        promotion. For a live roleplay server, run the current recommended
        build. Move to a newer build only when a specific script or native you
        need actually requires it, and treat that as a deliberate, tested
        upgrade rather than a background update you forget about.
      </p>
      <p>
        This distinction matters for ESX specifically because es_extended is
        built and tested against natives available in current builds. An
        artifact you downloaded months ago and never updated is the most common
        reason a fresh ESX install throws native errors on the very first boot,
        before you have added a single addon script.
      </p>

      <h2>First boot: what should actually happen</h2>
      <p>
        Start the server and watch the console. es_extended should log that it
        loaded successfully with no red dependency errors above it. Connect with
        a client, and esx_multicharacter should present a character creation
        screen, since that is the resource responsible for the first-spawn flow
        in ESX Legacy. If you never see that screen, the problem is almost
        always the database connection, not the character resource itself.
      </p>
      <p>
        Before inviting anyone else, test a handful of basic ESX commands as an
        admin and confirm your job and money data actually persist across a
        restart. A server that boots but does not save data has an ESX install
        that looks finished and is not.
      </p>
      <p>
        Run through this before you open the server to real players:
      </p>
      <ul>
        <li>Create a character through esx_multicharacter and confirm it appears in the database afterward.</li>
        <li>Give yourself a job with an admin command and confirm the job label and pay show correctly on reconnect.</li>
        <li>Add and remove money from a player account, then restart the server and confirm the balance held.</li>
        <li>Restart the server once with no players connected to confirm no resource throws an error on a cold boot, not just a warm one.</li>
      </ul>

      <h2>The three ESX errors almost everyone hits</h2>
      <p>
        Three failure messages account for the overwhelming majority of first-run
        ESX support requests.
      </p>
      <p>
        <strong>&quot;Native XXXXXXXX is not supported.&quot;</strong> This means
        your FXServer artifact build is behind what ESX Legacy expects. Fix it by
        downloading the current recommended build rather than an older
        &quot;recommended&quot; build you may have saved from a previous setup.
      </p>
      <p>
        <strong>&quot;ESX Multicharacter couldn&apos;t connect to the
        database.&quot;</strong> This is a connection string or database
        availability problem, not a multicharacter bug. Re-check the format
        against oxmysql&apos;s expected syntax and confirm the database server
        is actually reachable from the machine running FXServer.
      </p>
      <p>
        <strong>&quot;ESX = nil.&quot;</strong> This means you are running an
        outdated es_extended build against newer addon scripts that expect a
        current API. Update es_extended to the latest tagged release from the
        esx_core repository and the error clears.
      </p>
      <PullQuote>
        Almost every ESX install that fails on day one fails at the same two
        points: something started before oxmysql, or the connection string has a
        character in it that should not be there.
      </PullQuote>

      <h2>Where a clean install stops being enough</h2>
      <p>
        Getting ESX to boot is the easy half. The harder half is making dozens of
        third-party scripts, jobs, and inventory systems coexist without silent
        conflicts, and that is where most first-time builds actually stall.{" "}
        <Link href="/custom-fivem-scripts">Scoped ESX builds and compatibility work</Link>{" "}
        exist for exactly that gap, when a base install works but the stack on
        top of it does not.
      </p>
      <p>
        If you are still deciding between ESX, QBCore, and Qbox before you commit
        resources to any of them, our{" "}
        <Link href="/blog/qbcore-vs-qbox-vs-esx-framework-fit">framework fit comparison</Link>{" "}
        walks through the tradeoffs in more detail than a single install guide
        can.
      </p>

      <h2>The bottom line</h2>
      <p>
        ESX Legacy is not a complicated install once you respect the dependency
        chain: oxmysql before es_extended, es_extended before the rest of{" "}
        <code>[core]</code>, and a correctly imported legacy.sql before any of it
        touches real player data. Most of what looks like an ESX bug on day one
        is actually a load-order or connection-string problem, and both are
        cheap to fix once you know where to look.
      </p>
    </>
  ),
};

