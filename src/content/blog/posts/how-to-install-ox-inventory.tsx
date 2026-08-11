import Link from "next/link";
import { KeyFact, PullQuote, KISHI_AUTHOR, type BlogPost } from "./_shared";

export const HOW_TO_INSTALL_OX_INVENTORY_POST: BlogPost = {
  slug: "how-to-install-ox-inventory",
  title: "How to Install ox_inventory (ESX and QBCore)",
  description:
    "Install ox_inventory the right way: ox_lib and oxmysql first, the exact resource order, ESX vs Qbox setup, database mapping, and the conflicts to expect.",
  excerpt:
    "ox_inventory is not a drop-in swap. It expects ox_lib and oxmysql already running, a framework convar pointed at the right system, and it behaves differently on ESX Legacy, Qbox, and classic QBCore. This walkthrough covers dependencies, install order, database setup, and the compatibility issues every migration hits.",
  publishedAt: "2026-07-13",
  updatedAt: "2026-07-13",
  author: KISHI_AUTHOR,
  reviewedBy: KISHI_AUTHOR,
  tags: ["ox-inventory", "ox-lib", "oxmysql", "esx-legacy", "qbox"],
  category: "Scripts",
  readingTime: 9,
  primaryQueryCluster: [
    "how to install ox_inventory",
    "ox_inventory qbcore",
    "ox_inventory esx setup",
    "ox_inventory dependencies",
    "ox_inventory database setup",
  ],
  aiAnswerTarget:
    "ox_inventory requires ox_lib and oxmysql installed and started before it, plus the inventory:framework convar set to match your server. Overextended officially supports esx, ox_core, qbx (Qbox), and nd_core; classic QBCore has no first-party bridge, so QBCore servers either migrate to Qbox, which ships ox_inventory by default, or build a custom bridge using the documented unsupported-framework process.",
  ctaType: "fit-check",
  relatedLinks: [
    { label: "QBCore vs Qbox vs ESX: which framework fits", href: "/blog/qbcore-vs-qbox-vs-esx-framework-fit" },
    { label: "ox_lib explained for FiveM", href: "/blog/ox-lib-explained-fivem" },
    { label: "Audit your FiveM script compatibility before launch", href: "/blog/audit-fivem-script-compatibility-before-launch" },
  ],
  faq: [
    {
      q: "Does ox_inventory support QBCore?",
      a: "Not as a first-party bridge. The current release only ships bridge modules for esx, ox_core, qbx (Qbox), and nd_core. Classic QBCore servers either migrate their core to Qbox, which ships ox_inventory by default, or build a custom bridge module themselves using the documented unsupported-framework process.",
    },
    {
      q: "Do I need to convert my existing inventory data?",
      a: "Only if you are migrating from ESX's default inventory: run convertinventory esx (or convertinventory esxproperty for owned properties) once from the server console, then restart. There is no built-in conversion command for QBCore or Qbox data, so migrating an existing qb-inventory dataset needs a separate script outside ox_inventory itself.",
    },
    {
      q: "What actually changes between installing on ESX and on Qbox?",
      a: "On ESX Legacy you set inventory:framework to esx and start ox_inventory right after es_extended. On Qbox you set it to qbx and start ox_inventory immediately after qbx_core, though a fresh Qbox build already ships ox_inventory as its default inventory, so there is often little left to configure.",
    },
  ],
  body: () => (
    <>
      <p>
        Every &quot;best FiveM inventory&quot; thread points to the same
        resource: ox_inventory. What those threads rarely mention is that it is
        not a drop-in swap. It expects two other resources already running, a
        convar telling it which framework you are on, and it behaves
        differently depending on whether your server runs ESX Legacy, Qbox, or
        classic QBCore.
      </p>
      <p>
        <strong>Short answer:</strong> ox_inventory needs{" "}
        <code>ox_lib</code> and <code>oxmysql</code> installed and started
        before it, plus the <code>inventory:framework</code> convar set to
        match your server. Overextended, the developer, officially supports{" "}
        <code>esx</code>, <code>ox_core</code>, <code>qbx</code> (Qbox), and{" "}
        <code>nd_core</code> out of the box. Classic QBCore has no first-party
        bridge, so QBCore servers either migrate to Qbox, which ships
        ox_inventory by default, or build a custom bridge using the process
        the documentation already publishes for unsupported frameworks. This
        guide walks through dependencies, resource order, per-framework setup,
        the database, and the conflicts that show up most often.
      </p>

      <h2>What ox_inventory actually replaces</h2>
      <p>
        Overextended describes{" "}
        <a href="https://github.com/overextended/ox_inventory" target="_blank" rel="noopener noreferrer">
          ox_inventory
        </a>{" "}
        as a complete and modern inventory system for FiveM, providing a
        flexible slot-based inventory with support for shops, stashes,
        crafting, and vehicle storage. Every interaction, opening a stash,
        buying from a shop, moving an item between slots, is validated
        server-side rather than trusted from the client. Weapons are handled
        as items rather than through the base game&apos;s loadout system,
        which is what enables attachments, ammo types, and durability to work
        the way they do.
      </p>
      <p>
        The official docs are direct about the tradeoff:{" "}
        <em>
          &quot;If you are replacing a built-in framework inventory there will
          be compatibility errors.&quot;
        </em>{" "}
        That warning is worth reading twice before you install anything.
        ox_inventory is not an add-on sitting next to your framework&apos;s
        inventory, it fully replaces it, along with any resource that assumed
        the old item, weapon, or shop system was still there.
      </p>
      <p>
        Shops support restricted access based on groups and licenses, and can
        price items in different currencies, black money and poker chips are
        the two examples the documentation gives. Stashes work the same way:
        a stash can be tied to a specific identifier, spun up per player
        automatically, or exposed through a container item like a paperbag or
        backpack. Vehicle gloveboxes and trunks are stashes too, and unowned
        vehicles or dumpsters can generate randomised loot if you enable it.
      </p>

      <h2>Install the dependencies first: ox_lib and oxmysql</h2>
      <p>
        ox_inventory will not start without both of these already running.
      </p>
      <ul>
        <li>
          <strong>ox_lib</strong>: a standalone library of reusable exports
          that most modern ox and Qbox resources build on. Download the{" "}
          <a href="https://github.com/overextended/ox_lib/releases/latest" target="_blank" rel="noopener noreferrer">
            latest release
          </a>{" "}
          and drop it into your resources folder.
        </li>
        <li>
          <strong>oxmysql</strong>: the MySQL/MariaDB client ox_inventory uses
          to read and write inventory data. Its own docs recommend{" "}
          <a href="https://mariadb.com/downloads/community/" target="_blank" rel="noopener noreferrer">
            MariaDB
          </a>{" "}
          over stock MySQL 8 for compatibility, and explicitly advise against
          using XAMPP as a database host beyond local testing. Set your
          connection string with <code>set</code>, never{" "}
          <code>setr</code>, since it contains credentials.
        </li>
      </ul>
      <p>
        Both must appear before ox_inventory in your server.cfg. If either is
        missing, disabled, or errors on startup, ox_inventory fails silently
        or throws export errors that look unrelated to the real cause.
      </p>

      <h2>Installing ox_inventory step by step</h2>
      <h3>Get the release</h3>
      <p>
        Download the pre-built{" "}
        <a href="https://github.com/overextended/ox_inventory/releases/latest" target="_blank" rel="noopener noreferrer">
          ox_inventory.zip
        </a>{" "}
        release rather than the raw source archive. The inventory UI is
        written in React and has to be bundled into HTML, CSS, and JavaScript
        before FiveM can load it; the release zip already contains that
        bundle, while the raw source does not. If you specifically need to
        build from source, the documented process is{" "}
        <code>git clone</code>, then <code>cd ox_inventory/web</code>, then{" "}
        <code>bun i</code> and <code>bun run build</code>.
      </p>
      <h3>Resource start order</h3>
      <p>
        The documentation gives one exact sequence, and skipping a step in it
        is the single most common cause of a broken first install:
      </p>
      <pre>
        <code>{`start oxmysql   # this should be one of the first resources
start ox_lib
start framework # the name of your framework (i.e. ox_core, es_extended, qbx_core)
start ox_target
start ox_inventory`}</code>
      </pre>
      <p>
        <code>ox_target</code> is optional but recommended; it powers the
        interaction prompts for stashes, shops, and containers. You will also
        see <code>qtarget</code> referenced in Overextended&apos;s own ESX
        example server.cfg, and it still works today, but the documentation
        flags it as deprecated with a note that a future update may drop
        support entirely. Starting a new build on <code>ox_target</code> now
        avoids a migration later.
      </p>
      <h3>Core convars to set on day one</h3>
      <p>
        Configuration runs through{" "}
        <a href="https://docs.fivem.net/docs/scripting-reference/convars/" target="_blank" rel="noopener noreferrer">
          convars
        </a>
        . The ones that matter before your first boot:
      </p>
      <ul>
        <li>
          <code>setr inventory:framework &quot;esx&quot;</code>: activates the
          event handlers and functions for your framework. Supported values
          are <code>ox</code>, <code>esx</code>, <code>qbx</code>, and{" "}
          <code>nd</code>.
        </li>
        <li>
          <code>setr inventory:slots 50</code>: number of slots in a player
          inventory.
        </li>
        <li>
          <code>setr inventory:weight 30000</code>: maximum carry capacity in
          grams (some frameworks override this).
        </li>
        <li>
          <code>setr inventory:police [&quot;police&quot;, &quot;sheriff&quot;]</code>:
          jobs with access to evidence lockers and police armouries.
        </li>
        <li>
          <code>set inventory:clearstashes &quot;6 MONTH&quot;</code>: how long
          an unused stash persists before it is wiped.
        </li>
      </ul>

      <h2>Installing on ESX Legacy</h2>
      <p>
        You need a compatible build of{" "}
        <a href="https://github.com/esx-framework/esx_core" target="_blank" rel="noopener noreferrer">
          ESX Legacy
        </a>{" "}
        (1.6.0 or higher). Start ox_inventory immediately after es_extended:
      </p>
      <pre>
        <code>{`start oxmysql
start ox_lib
start es_extended
start qtarget
start ox_inventory`}</code>
      </pre>
      <p>
        Set <code>inventory:framework</code> to <code>esx</code>. ox_inventory
        is a complete replacement for ESX&apos;s default item, inventory, and
        weapon system, which means resources built around the old behaviour,
        <code>esx_shops</code>, <code>esx_weaponshop</code>,{" "}
        <code>esx_policejob</code>, <code>esx_trunkinventory</code>, and{" "}
        <code>esx_inventoryhud</code> among them, are expected to conflict or
        become redundant. If you have existing player data, run{" "}
        <code>convertinventory esx</code> from the server console once,
        optionally follow it with <code>convertinventory esxproperty</code>{" "}
        for owned properties, then restart before touching anything else.
      </p>
      <p>
        Functions like <code>xPlayer.getInventoryItem</code> still work after
        migration for backward compatibility, but the docs mark them
        deprecated. New code should call ox_inventory&apos;s own exports
        directly instead.
      </p>

      <h2>Installing on QBCore and Qbox</h2>
      <p>
        This is where the title of this guide needs an honest caveat.{" "}
        <a href="https://github.com/Qbox-project/qbx_core" target="_blank" rel="noopener noreferrer">
          Qbox
        </a>{" "}
        is a fork of QBCore built by former QBCore contributors, and it is the
        framework Overextended actually documents and ships a bridge for.
        Their own docs put it plainly: they{" "}
        <em>strongly advise using Qbox as an alternative to QBCore</em>.
      </p>
      <h3>If you are on Qbox</h3>
      <p>
        Set up <code>qbx_core</code>, add{" "}
        <code>setr inventory:framework &quot;qbx&quot;</code>, and start
        ox_inventory immediately after qbx_core. A fresh Qbox install already
        ships ox_inventory as its default inventory, so there is often nothing
        extra to configure beyond your own item list.
      </p>
      <h3>If you are on classic QBCore</h3>
      <p>
        The current ox_inventory release only ships bridge modules for four
        targets: <code>esx</code>, <code>nd</code>, <code>ox</code>, and{" "}
        <code>qbx</code>. There is no <code>qb</code> folder. That leaves two
        real paths if you want to stay on QBCore rather than move to Qbox:
      </p>
      <ol>
        <li>
          Migrate the core resource to Qbox, which already ships the qbx
          bridge and ox_inventory together. If you are still weighing that
          decision, our{" "}
          <Link href="/blog/qbcore-vs-qbox-vs-esx-framework-fit">
            framework fit comparison
          </Link>{" "}
          covers the tradeoffs in more depth.
        </li>
        <li>
          Build a custom bridge yourself. The docs describe the process for
          any unsupported framework: set{" "}
          <code>setr inventory:framework &quot;custom&quot;</code>, copy the{" "}
          <code>ox</code> folder from the bridge directory under a new name,
          then rewrite its bare functions and event handlers to call your own
          QBCore exports. The documentation calls this setup{" "}
          <em>&quot;highly opinionated and rigid,&quot;</em> which is another
          way of saying you own the maintenance burden going forward, not
          Overextended.
        </li>
      </ol>

      <h2>Setting up the database</h2>
      <p>
        There is no separate SQL file to import for ox_inventory itself. It
        reads and writes through the player and vehicle tables your framework
        already uses. For ESX and Qbox, that mapping is handled by the bridge
        automatically. For a custom bridge, you map it yourself inside{" "}
        <code>modules/mysql/server.lua</code>:
      </p>
      <pre>
        <code>{`elseif shared.framework == 'custom' then
    playerTable = 'characters' -- table storing player / character data
    playerColumn = 'charid'    -- primary key for identifying the character
    vehicleTable = 'vehicles'  -- table storing owned vehicle data
    vehicleColumn = 'id'       -- primary key for identifying the vehicle`}</code>
      </pre>

      <h2>Common conflicts and errors you will hit</h2>
      <KeyFact label="Expected, not a bug">
        Any framework with its own built-in inventory, item, or weapon system
        is expected to have compatibility errors after installing
        ox_inventory. That is the documented behaviour, not a sign you did the
        install wrong.
      </KeyFact>
      <ul>
        <li>
          <strong>Money as an item conflicts with banking systems.</strong>{" "}
          Some frameworks track cash through a separate account system rather
          than an inventory item, and syncing the two needs explicit bridge
          support.
        </li>
        <li>
          <strong>&quot;No such export * in resource ox_inventory.&quot;</strong>{" "}
          Almost always a start-order problem: either a resource calling the
          export started before ox_inventory, or ox_inventory itself failed to
          start because ox_lib or oxmysql errored earlier in the log.
        </li>
        <li>
          <strong>Stashes or trunks appear not to save.</strong> Inventories
          batch-save on a five-minute interval, when the player count hits
          zero, and on a proper txAdmin-triggered restart. A hard kill of the
          server process between those saves loses whatever changed in that
          window. Use the <code>saveinv</code> console command to force a
          save manually when you need one.
        </li>
      </ul>
      <p>
        For the living list of known framework incompatibilities, Overextended
        tracks them in{" "}
        <a href="https://github.com/overextended/ox_inventory/issues/1297" target="_blank" rel="noopener noreferrer">
          GitHub issue #1297
        </a>
        .
      </p>
      <PullQuote>
        Getting ox_inventory to boot is the easy half. Migrating every
        third-party job, vehicle, and housing script that assumed a different
        inventory export is where installs actually stall.
      </PullQuote>

      <h2>A first-boot checklist before you invite anyone</h2>
      <p>
        Start the server and read the console top to bottom before you touch
        anything else. ox_inventory should log that it started with no
        dependency errors above it, and there is a{" "}
        <code>inventory:versioncheck</code> convar that compares your build
        against the latest GitHub release automatically, so an out-of-date
        install will tell you on boot instead of failing silently later.
      </p>
      <p>
        Connect with a test client and confirm four things before you
        consider the install done: your primary inventory opens on its bound
        key, giving yourself an item with the admin{" "}
        <code>additem</code> command actually places it in a slot, a shop or
        stash you registered is reachable and restricted the way you
        configured it, and a fresh restart still shows that item afterward.
        That last check matters more than it sounds. A server that boots
        clean but silently fails to persist data is not actually finished,
        it just has not shown you the problem yet.
      </p>

      <h2>Where a clean install stops being enough</h2>
      <p>
        A base ox_inventory install can run cleanly and still leave you with
        a dozen scripts silently pointing at exports that no longer exist.
        Finding every one of those before your players do is exactly what a{" "}
        <Link href="/blog/audit-fivem-script-compatibility-before-launch">
          script compatibility audit
        </Link>{" "}
        is for. If you would rather have the migration itself handled and
        verified, a{" "}
        <Link href="/custom-fivem-scripts">scoped compatibility build</Link>{" "}
        is the faster route than debugging exports one resource at a time.
      </p>

      <h2>The bottom line</h2>
      <p>
        ox_inventory rewards a specific install order: oxmysql, then ox_lib,
        then your framework, then ox_inventory itself, with the
        <code>inventory:framework</code> convar matching whichever system you
        are actually on. ESX Legacy and Qbox get first-party support out of
        the box. Classic QBCore does not, and pretending otherwise only
        delays the decision between migrating to Qbox or committing to
        maintain a bridge yourself. Either way, budget real time for
        compatibility cleanup before you consider the install finished.
      </p>
    </>
  ),
};

