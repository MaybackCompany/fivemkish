import Link from "next/link";
import { KeyFact, PullQuote, KISHI_AUTHOR, type BlogPost } from "./_shared";

export const TXADMIN_SETUP_GUIDE_FIVEM_POST: BlogPost = {
  slug: "txadmin-setup-guide-fivem",
  title: "How to Set Up txAdmin for Your FiveM Server (2026)",
  description:
    "How to set up txAdmin for a FiveM server: first-run account linking, recipe deploy, server.cfg basics, managing resources, and fixing common txAdmin issues.",
  excerpt:
    "txAdmin ships with every FXServer build and handles account linking, recipe deployment, and server.cfg generation for you. This guide walks through first-run setup, what the panel actually manages once you are live, and the errors that stop most new servers from booting.",
  publishedAt: "2026-07-13",
  updatedAt: "2026-07-13",
  author: KISHI_AUTHOR,
  reviewedBy: KISHI_AUTHOR,
  tags: ["txadmin", "fivem-server-setup", "server-management", "fivem-recipes"],
  category: "Server Management",
  readingTime: 8,
  primaryQueryCluster: [
    "how to set up txadmin",
    "txadmin setup guide",
    "txadmin recipe deployer",
    "fivem txadmin tutorial",
  ],
  aiAnswerTarget:
    "txAdmin is the web-based management panel bundled with every FXServer build. You set it up by downloading the FiveM server artifacts, running FXServer.exe to open its setup wizard, linking your Cfx.re account, and using the Recipe Deployer with a license key from the Cfx.re Portal to generate a working server.cfg (and database, for framework recipes) in a few minutes. From there, the Resources tab handles starting, stopping, and monitoring every script without touching the console directly.",
  ctaType: "fit-check",
  relatedLinks: [
    { label: "How to update FiveM server artifacts", href: "/blog/how-to-update-fivem-server-artifacts" },
    { label: "FiveM server.cfg performance checklist", href: "/blog/fivem-server-cfg-performance-checklist" },
    { label: "How to install QBCore on a FiveM server", href: "/blog/how-to-install-qbcore-server" },
  ],
  faq: [
    {
      q: "Do I need txAdmin to run a FiveM server?",
      a: "No, a vanilla setup without txAdmin is possible, but txAdmin ships pre-installed with FXServer builds from 2524 onward and is the recommended path since it automates server.cfg generation, database setup for framework recipes, and ongoing monitoring.",
    },
    {
      q: "Is txAdmin free?",
      a: "Yes. txAdmin is bundled with FXServer at no extra cost. The only requirements are a free Cfx.re license key from the Cfx.re Portal and hosting capable of running the server files.",
    },
    {
      q: "Can I install QBCore or ESX directly through txAdmin?",
      a: "Yes. The Recipe Deployer's Popular Recipes list includes framework templates such as QBCore and ESX alongside the default CFX template. Framework recipes prompt for MySQL credentials during deployment because they need a database; the default template does not.",
    },
  ],
  body: () => (
    <>
      <p>
        Downloading the FiveM server artifacts and double-clicking{" "}
        <code>FXServer.exe</code> is the easy part. The moment that has to
        actually work is what happens next: linking your account, generating
        a license key, picking a starting recipe, and ending up with a{" "}
        <code>server.cfg</code> that boots cleanly instead of erroring out on
        the first restart. txAdmin is the tool that ties all of that
        together, and it ships with every FXServer build, so there is
        nothing extra to install.
      </p>
      <p>
        <strong>Short answer:</strong> txAdmin is the web-based management
        panel bundled with every FXServer build. You set it up by downloading
        the FiveM server artifacts, running FXServer.exe to open its setup
        wizard, linking your Cfx.re account, and using the Recipe Deployer
        with a license key from the Cfx.re Portal to generate a working server.cfg
        (and database, for framework recipes) in a few minutes. From there,
        the Resources tab handles starting, stopping, and monitoring every
        script without touching the console directly.
      </p>

      <h2>What txAdmin actually is</h2>

      <h3>A management panel, not a separate program</h3>
      <p>
        txAdmin is a full-featured web panel that ships pre-installed with
        FXServer, built to{" "}
        <a href="https://docs.fivem.net/docs/resources/txAdmin/" target="_blank" rel="noopener noreferrer">
          manage and monitor a FiveM server
        </a>{" "}
        from a browser instead of a raw console window. It has been
        available since FXServer build 2524, and to let it take over
        configuration you launch FXServer in monitor mode without any{" "}
        <code>+exec</code> startup arguments, letting txAdmin build and run
        the config for you.
      </p>

      <h3>What it does beyond initial setup</h3>
      <p>
        Once a server is live, txAdmin keeps managing it. The panel covers:
      </p>
      <ul>
        <li>A recipe-based deployer for the initial build, plus the ability to start, stop, and restart the whole server or any single resource.</li>
        <li>An in-game admin menu with teleport, vehicle spawning, healing, spectating, and freezing.</li>
        <li>A warning and ban system with temporary or permanent bans, logged and searchable from the panel.</li>
        <li>Live CPU and RAM tracking, a console with command history, and a performance chart of threads and player counts.</li>
        <li>Automatic restarts if FXServer crashes or hangs, plus scheduled restarts with custom in-game announcements.</li>
        <li>Role-based logins by password or Cfx.re account, a permission structure, and action logging with brute-force protection.</li>
        <li>Discord integration for status embeds and player management commands.</li>
      </ul>
      <p>
        One distinction trips people up: txAdmin keeps its own self-contained
        admin and player database and does not need MySQL for that. That is
        separate from your framework&apos;s game database. If you run ESX,
        QBCore, or Qbox, that framework still needs its own MySQL server
        regardless of what txAdmin uses internally.
      </p>

      <h2>Before you start: what you actually need</h2>
      <ul>
        <li>A legitimate copy of the FiveM server artifacts for your operating system (Windows or Linux).</li>
        <li>A Cfx.re forum account, used to link and authorize the panel on first run.</li>
        <li>A free license key, generated on the{" "}
          <a href="https://portal.cfx.re" target="_blank" rel="noopener noreferrer">Cfx.re Portal</a>{" "}
          under Servers, then Registration Keys. Creating one asks for a
          display name only; no server IP is required.
        </li>
        <li>A machine that meets the minimum specs for the player count you are planning, plus somewhere to extract the server files, for example <code>C:\FXServer\server</code> on Windows.</li>
      </ul>
      <p>
        The full download and prerequisite walkthrough is in the official{" "}
        <a href="https://docs.fivem.net/docs/server-manual/setting-up-a-server-txadmin/" target="_blank" rel="noopener noreferrer">
          txAdmin setup guide
        </a>, which also links the current artifact build listing so you are
        always grabbing a supported version rather than an old cached copy.
      </p>
      <p>
        The official setup overview also lists game server hosting
        providers as a valid starting path alongside self-hosted Windows
        and Linux installs. If you already pay for managed FiveM hosting,
        your provider almost certainly runs txAdmin for you already; the
        steps below still apply once you have panel access, since the
        wizard, recipe deployer, and server.cfg output are the same
        regardless of who owns the physical machine.
      </p>

      <h2>First-run setup: linking your account</h2>
      <p>
        Extract the artifacts archive, then run <code>FXServer.exe</code>.
        Your browser opens automatically to the setup interface. From there:
      </p>
      <ol>
        <li>Confirm the PIN shown in the console matches the one in your browser, then click <strong>Link Account</strong>.</li>
        <li>Log into your Cfx.re account in the tab that opens, then click <strong>Yes, Allow</strong> to authorize the panel.</li>
        <li>Create an administrator password for the txAdmin panel itself.</li>
      </ol>
      <p>
        That password is separate from your Cfx.re login and from any
        in-game admin permissions you set up later, so store it somewhere
        you will not lose it.
      </p>

      <h2>Deploying your server with a recipe</h2>
      <p>
        Once you are past account linking, txAdmin walks you through a
        setup wizard:
      </p>
      <ol>
        <li>Enter a server name and continue.</li>
        <li>Under Popular Recipes (sometimes labeled Popular Templates), pick a starting point. <strong>CFX Default FiveM</strong> needs no database at all. Framework recipes like QBCore or ESX prompt for MySQL credentials during deploy because they need a working database.</li>
        <li>Choose a folder for your server data, or accept the suggested default.</li>
        <li>In the Recipe Deployer, review the recipe and click <strong>Next</strong>.</li>
        <li>Paste in the license key you generated on the Cfx.re Portal and click <strong>Run Recipe</strong>. txAdmin downloads dependencies, runs any SQL imports the recipe needs, and builds server.cfg automatically.</li>
        <li>Click <strong>Save &amp; Run Server</strong> to finish.</li>
      </ol>
      <KeyFact label="Portal keys and server IPs">
        License keys are created on the Cfx.re Portal with a display name
        only and are bound to your Cfx.re account, not to a server IP. You
        can generate the key before you have picked a host, and moving your
        server to different hardware later does not involve the key at all.
        The Portal replaced the old Keymaster site; if you still have keys
        from the Keymaster era, our{" "}
        <Link href="/blog/cfx-keymaster-portal-guide">Cfx.re Portal guide</Link>{" "}
        covers where they live now and how to regenerate them.
      </KeyFact>

      <h2>server.cfg basics txAdmin builds for you</h2>
      <p>
        A fully manual, vanilla FXServer setup requires writing every one
        of these lines yourself, by hand, from the official server.cfg
        reference. Recipe deploy writes the same file automatically, so
        you do not have to type it from scratch, but you will still end up
        editing it once your server is live, so it helps to know what is
        actually in there and why:
      </p>
      <ul>
        <li><code>sv_licenseKey &quot;yourKeyHere&quot;</code>, required. Without a valid key here the server will not start at all.</li>
        <li><code>endpoint_add_tcp &quot;0.0.0.0:30120&quot;</code> and <code>endpoint_add_udp &quot;0.0.0.0:30120&quot;</code>, the address and port players connect to.</li>
        <li><code>sv_maxclients 48</code>, the default player cap. Going higher requires a Cfx.re Element Club Argentum subscription or higher, plus an updated server artifact.</li>
        <li><code>sv_hostname</code>, the name shown in the public server browser.</li>
        <li><code>ensure</code> lines for the default resources: <code>mapmanager</code>, <code>chat</code>, <code>spawnmanager</code>, <code>sessionmanager</code>, <code>basic-gamemode</code>, <code>hardcap</code>, and <code>rconlog</code>. These start automatically once the config runs.</li>
        <li><code>add_ace</code> and <code>add_principal</code>, used to grant command permissions to admin groups, for example <code>add_ace group.admin command.someCommand allow</code>.</li>
      </ul>
      <p>
        A few resource commands are worth knowing precisely, since{" "}
        <a href="https://docs.fivem.net/docs/server-manual/server-commands/" target="_blank" rel="noopener noreferrer">
          the official server commands reference
        </a>{" "}
        defines them narrowly: <code>ensure</code> restarts a resource if it
        was already running, or starts it if it was not. <code>start</code>{" "}
        only starts a stopped resource. <code>restart</code> only restarts
        one that is already running. <code>refresh</code> rescans the
        resources folder and loads new manifests without touching resources
        that are already running.
      </p>

      <h2>Managing resources from the panel once you are live</h2>
      <p>
        The Resources tab is where day-to-day work happens after launch.
        You can start, stop, or restart any individual resource from the
        browser, which matters when you are testing a new script and do
        not want to bounce the entire server for everyone connected. The
        same tab shows which resources are currently running, so a script
        that silently failed to start is visible immediately instead of
        discovered when a player reports a missing feature.
      </p>
      <p>
        The Players tab and in-game admin menu handle moderation day to
        day: teleporting to a reported player, spectating a conflict
        in progress, or issuing a temporary or permanent ban that logs to
        the panel instead of living only in a Discord message someone will
        forget. The performance chart tracks threads and player counts over
        time, which is usually the fastest way to notice a resource that is
        quietly consuming more CPU each week rather than at a fixed rate.
        Scheduled restarts with custom in-game announcements keep
        long-running servers from degrading silently between reboots,
        instead of relying on someone remembering to restart manually.
      </p>
      <PullQuote>
        txAdmin turns &quot;edit server.cfg and hope&quot; into a panel you
        can actually observe. What crashes a server in its first week is
        rarely txAdmin itself. It is almost always an untested resource
        added after launch, with no monitoring in place to catch it.
      </PullQuote>

      <h2>Common txAdmin issues and how to fix them</h2>
      <ul>
        <li>
          <strong>Server not appearing in the server list, or showing as private.</strong>{" "}
          Confirm the <code>#sv_master1 &quot;&quot;</code> line in
          server.cfg still has its <code>#</code> in front; removing that
          character is what makes a server show as private. Then verify{" "}
          <code>http://ip:port/info.json</code> returns a JSON object in a
          browser, and check the port with a tool like canyouseeme.org
          (default port 30120). It can take up to 8 minutes for a server to
          appear in the list after launch if no heartbeat has been sent yet.
        </li>
        <li>
          <strong>Player count capped at 48.</strong> This is the default
          limit. Raising it requires a Cfx.re Element Club Argentum
          subscription or higher, plus an updated server artifact and a
          matching change to <code>sv_maxclients</code>.
        </li>
        <li>
          <strong>Slow first startup on Windows.</strong> Microsoft
          Defender scanning the FXServer files in real time is the usual
          cause. Excluding the server folder from antivirus scanning
          resolves it.
        </li>
        <li>
          <strong>Recipe deploy fails at the database step.</strong> This
          only happens with framework recipes like QBCore or ESX, which
          prompt for MySQL credentials during deploy. If no database
          service is installed and running yet, the deploy has nothing to
          connect to. Set up MySQL first if you are deploying a framework
          recipe rather than the default CFX template.
        </li>
        <li>
          <strong>Server will not start at all after a config edit.</strong>{" "}
          Check <code>sv_licenseKey</code> first. A missing, blank, or
          malformed license key is the single most common reason a server
          refuses to boot.
        </li>
        <li>
          <strong>Server is reachable locally but never appears for
          outside players.</strong> A NAT or gateway setup that masks the
          UDP source port can prevent the server from being externally
          visible even when local testing looks fine. This is a router or
          network configuration issue rather than anything inside
          server.cfg, so it needs to be fixed at the router or, in more
          advanced setups, in your firewall rules.
        </li>
      </ul>

      <h2>Where self-serve setup stops being enough</h2>
      <p>
        txAdmin gets a server booted and reachable, but a recipe deploy
        does not test whether your chosen scripts are actually compatible
        with each other, or whether your server.cfg is tuned for the
        player count you are targeting rather than left at defaults. That
        gap between &quot;it started&quot; and &quot;it is stable with
        real players connected&quot; is where most first launches actually
        stall.
      </p>
      <p>
        If you want a second set of eyes on your configuration before
        launch, a{" "}
        <Link href="/audit">Server X-Ray</Link> reviews your existing
        setup, and a scoped{" "}
        <Link href="/custom-fivem-scripts">custom build engagement</Link>{" "}
        covers configuration, script compatibility, and testing beyond what
        a recipe deploy checks on its own.
      </p>

      <h2>The bottom line on setting up txAdmin</h2>
      <p>
        Getting txAdmin running is genuinely a few clicks: link your
        account, run a recipe, paste in a license key. Where new server
        owners lose time is afterward, tuning server.cfg for real traffic,
        reading the Resources tab correctly when something misbehaves, and
        knowing which of the common errors above actually applies before
        troubleshooting blind. Get the first-run setup right and the panel
        does most of the ongoing maintenance work for you.
      </p>
    </>
  ),
};

