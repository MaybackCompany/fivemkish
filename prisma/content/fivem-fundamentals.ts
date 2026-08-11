// Lesson content for the "FiveM Server Fundamentals" course (slug:
// fivem-fundamentals). Authored as structured content blocks so the classroom
// renders headings, prose, code, and a side-panel SOP checklist instead of the
// empty "No content available" shell.
//
// Block contract (see course-viewer/BlockRenderer.tsx):
//   heading  -> { text }
//   text     -> { content }  // sanitized HTML, rendered in the main column
//   code     -> { code, language?, filename? }
//   divider  -> {}
//   callout  -> { style?, title?, content? }  // routed to the side SOP panel
//
// Server Owner track. Consumed via prisma/content/courses.ts.
//
// txAdmin-first and verified June 2026 against docs.fivem.net,
// portal.cfx.re / support.cfx.re, overextended.dev/oxmysql, and the official
// framework repos (esx-framework/esx_core, Qbox-project/qbx_core,
// qbcore-framework/qb-core).

import type { LessonContent } from "./types.js";

export const FIVEM_FUNDAMENTALS_LESSONS: LessonContent[] = [
  {
    title: "Welcome & Course Overview",
    position: 0,
    contentType: "text",
    blocks: [
      { id: "wel-h1", type: "heading", data: { text: "What this course covers" } },
      {
        id: "wel-intro",
        type: "text",
        data: {
          content:
            "<p>This course takes you from an empty machine to a running FiveM server that players can join. No prior server experience is assumed — if you can follow a checklist and copy a config file, you can finish it.</p><p>Modern FiveM setup is built around <strong>txAdmin</strong>, the web control panel that ships inside every server build. Instead of hand-assembling folders, you let txAdmin download a framework, write your <code>server.cfg</code>, and set up the database for you. We work in that order: stand up the server software, deploy a framework with txAdmin, then configure it and make yourself an admin.</p>",
        },
      },
      { id: "wel-h2", type: "heading", data: { text: "What you'll have by the end" } },
      {
        id: "wel-outcomes",
        type: "text",
        data: {
          content:
            "<ul><li>A FiveM (FXServer) instance running on Windows or Linux, managed through the <strong>txAdmin</strong> web panel</li><li>A valid server registration key from the <strong>Cfx.re Portal</strong>, tied to your account</li><li>A working <strong>MariaDB/MySQL</strong> database wired to your server</li><li>A chosen <strong>framework</strong> deployed — ESX, QBCore, or QBox — with a <code>server.cfg</code> you understand line by line</li><li>Admin access to your own server through txAdmin</li></ul>",
        },
      },
      { id: "wel-h3", type: "heading", data: { text: "The three lessons" } },
      {
        id: "wel-map",
        type: "text",
        data: {
          content:
            "<p><strong>1. Welcome &amp; Course Overview</strong> — you're here. The map and the mindset.<br><strong>2. Set up your server with txAdmin</strong> — Portal key, server artifacts, first launch into txAdmin, recipe-deploy a framework, and a MariaDB database.<br><strong>3. Configure, choose your framework &amp; become admin</strong> — the <code>server.cfg</code> essentials, an honest ESX vs QBCore vs QBox comparison, the database connection string, and adding yourself as admin in txAdmin.</p>",
        },
      },
      { id: "wel-h4", type: "heading", data: { text: "Why txAdmin first" } },
      {
        id: "wel-why",
        type: "text",
        data: {
          content:
            "<p>Older guides told you to clone a starter-data repo by hand and write every config line yourself. That repo was archived years ago and the flow is no longer recommended. Today the official path (<a href=\"https://docs.fivem.net/docs/server-manual/setting-up-a-server-txadmin/\" target=\"_blank\" rel=\"noopener noreferrer\">docs.fivem.net</a>) is txAdmin's Recipe Deployer: it provisions your server-data folder, writes a sane <code>server.cfg</code>, and imports your framework's database — in one pass. You'll still learn what each piece does, so you can debug it later.</p>",
        },
      },
      {
        id: "wel-sop",
        type: "callout",
        data: {
          style: "sop",
          title: "Before you start — checklist",
          content:
            "<ul><li>A machine you control: Windows 10/11 or a Linux VPS (Debian/Ubuntu)</li><li>A free <a href=\"https://portal.cfx.re/\" target=\"_blank\" rel=\"noopener noreferrer\">Cfx.re Portal account</a> (needed for the server registration key)</li><li>~10 GB free disk and admin/root on the box</li><li>A database engine you can install (MariaDB or MySQL)</li><li>45–60 minutes of uninterrupted time</li></ul>",
        },
      },
    ],
  },
  {
    title: "Set up your server with txAdmin",
    position: 1,
    contentType: "text",
    blocks: [
      { id: "env-h1", type: "heading", data: { text: "1. Create your server registration key (Cfx.re Portal)" } },
      {
        id: "env-key",
        type: "text",
        data: {
          content:
            "<p>Every FiveM server needs a free registration (license) key tied to your Cfx.re account. The old <code>keymaster.fivem.net</code> site was <strong>retired on 1 December 2025</strong> — keys are now created and managed in the <a href=\"https://portal.cfx.re/\" target=\"_blank\" rel=\"noopener noreferrer\">Cfx.re Portal</a>.</p><p>Sign in, open the <strong>Server registration keys</strong> page, and click <strong>Generate Key</strong>. Give the key a display name (e.g. <em>My First Server</em>) and enter your server's public IP address (without the port) — you can update it later if your IP changes. Copy the generated key somewhere safe. You won't paste it into <code>server.cfg</code> by hand — txAdmin's deployer will ask for it in step 5.</p>",
        },
      },
      { id: "env-d1", type: "divider", data: {} },
      { id: "env-h2", type: "heading", data: { text: "2. Download the server artifacts" } },
      {
        id: "env-artifacts",
        type: "text",
        data: {
          content:
            "<p>The server software ships as &ldquo;artifacts&rdquo; — versioned builds of FXServer. txAdmin is bundled inside every artifact, so there's nothing extra to install. Grab the latest <strong>recommended</strong> build for your OS:</p><ul><li>Windows: <a href=\"https://runtime.fivem.net/artifacts/fivem/build_server_windows/master/\" target=\"_blank\" rel=\"noopener noreferrer\">build_server_windows/master</a> (download <code>server.7z</code> and extract it with 7-Zip)</li><li>Linux: <a href=\"https://runtime.fivem.net/artifacts/fivem/build_proot_linux/master/\" target=\"_blank\" rel=\"noopener noreferrer\">build_proot_linux/master</a></li></ul><p>Pick the build marked <strong>recommended</strong>, not the newest &ldquo;latest/optional&rdquo; one — bleeding-edge builds can be unstable for a first server.</p>",
        },
      },
      {
        id: "env-layout-code",
        type: "code",
        data: {
          language: "powershell",
          filename: "Suggested folder layout",
          code:
            "# Server binaries (extract the artifacts into here)\nmkdir C:\\FXServer\\server\n\n# Your server data — txAdmin will create/populate this for you\n# during the recipe deploy in step 5. You do NOT clone anything by hand.\nmkdir C:\\FXServer\\txData",
        },
      },
      {
        id: "env-layout-note",
        type: "text",
        data: {
          content:
            "<p>Keep the binaries (disposable — you replace them on every update) separate from your data. You do <strong>not</strong> clone a starter-data repo manually; the old <code>cfx-server-data</code> repo was archived in 2023 and the deployer handles this now.</p>",
        },
      },
      { id: "env-d2", type: "divider", data: {} },
      { id: "env-h3", type: "heading", data: { text: "3. First launch — txAdmin starts itself" } },
      {
        id: "env-launch-text",
        type: "text",
        data: {
          content:
            "<p>Run the server executable with <strong>no config file</strong>. With nothing to run, FXServer automatically starts the txAdmin web panel instead of a game server:</p>",
        },
      },
      {
        id: "env-launch-code",
        type: "code",
        data: {
          language: "bash",
          filename: "Launch the server (starts txAdmin)",
          code:
            "# Windows — from the extracted artifacts folder\nC:\\FXServer\\server\\FXServer.exe\n\n# Linux\n~/FXServer/server/run.sh",
        },
      },
      {
        id: "env-launch-port",
        type: "text",
        data: {
          content:
            "<p>The console prints a one-time <strong>PIN</strong> and a URL. txAdmin's web interface runs on TCP port <strong>40120</strong>, so open <a href=\"http://localhost:40120\" target=\"_blank\" rel=\"noopener noreferrer\">http://localhost:40120</a> on the same machine (or <code>http://your-server-ip:40120</code> remotely). Never expose port 40120 raw to the internet — tunnel it (e.g. Cloudflare/Tailscale) if you need remote access.</p>",
        },
      },
      { id: "env-d3", type: "divider", data: {} },
      { id: "env-h4", type: "heading", data: { text: "4. Create your txAdmin admin (master) account" } },
      {
        id: "env-admin-account",
        type: "text",
        data: {
          content:
            "<p>On the first-run screen, enter the PIN from the console, then <strong>link your Cfx.re account</strong> (you'll be sent to Cfx.re to authorize txAdmin). Set a strong <strong>txAdmin panel password</strong>. This master account is how you log in to manage the server, and it's separate from your Cfx.re login.</p>",
        },
      },
      { id: "env-h5", type: "heading", data: { text: "5. Deploy a framework with the Recipe Deployer" } },
      {
        id: "env-recipe",
        type: "text",
        data: {
          content:
            "<p>From the txAdmin setup, choose <strong>Popular Recipes</strong>. The official list includes a basic FiveM server plus the frameworks <strong>ESX Legacy</strong>, <strong>QBox</strong>, and <strong>QBCore</strong> (we compare these in the next lesson — pick one). Give your server a name and a deployment path (your <code>txData</code> folder), then enter the registration key you generated on the Portal and run the recipe.</p><p>The deployer does the heavy lifting: it downloads the framework, <strong>provisions your server-data folder</strong>, <strong>writes a working <code>server.cfg</code></strong>, and (for framework recipes) <strong>imports the SQL database</strong>. When it asks for a database, give it the connection details from step 6.</p>",
        },
      },
      { id: "env-d4", type: "divider", data: {} },
      { id: "env-h6", type: "heading", data: { text: "6. Get a database running (MariaDB/MySQL)" } },
      {
        id: "env-db-text",
        type: "text",
        data: {
          content:
            "<p>Every modern framework stores players, characters, money, and inventory in a SQL database, queried through the <strong>oxmysql</strong> resource. Install <strong>MariaDB</strong> (the recommended open-source MySQL drop-in) and create an empty database plus a dedicated user before — or during — the recipe deploy.</p>",
        },
      },
      {
        id: "env-db-code",
        type: "code",
        data: {
          language: "sql",
          filename: "Create the database and a user (run in the MariaDB shell)",
          code:
            "-- Create an empty database for your server\nCREATE DATABASE fivem;\n\n-- Create a dedicated user and grant it access to that database\nCREATE USER 'fivem'@'localhost' IDENTIFIED BY 'a-strong-password';\nGRANT ALL PRIVILEGES ON fivem.* TO 'fivem'@'localhost';\nFLUSH PRIVILEGES;",
        },
      },
      {
        id: "env-db-note",
        type: "text",
        data: {
          content:
            "<p>The Recipe Deployer's database step will offer to import the framework's tables into this database for you. txAdmin then writes the connection into your <code>server.cfg</code> as the <code>mysql_connection_string</code> convar — we'll look at that string's exact format in the next lesson.</p>",
        },
      },
      {
        id: "env-sop",
        type: "callout",
        data: {
          style: "sop",
          title: "Server setup — checklist",
          content:
            "<ul><li>Registration key generated on the Cfx.re Portal (with your public IP) and copied</li><li>Recommended artifacts downloaded and extracted for your OS</li><li>FXServer launched with no cfg — txAdmin opened on port 40120</li><li>PIN entered, Cfx.re account linked, txAdmin master password set</li><li>MariaDB installed; <code>fivem</code> database + user created</li><li>A framework recipe deployed (ESX / QBox / QBCore) with the key + database</li></ul>",
        },
      },
    ],
  },
  {
    title: "Configure, choose your framework & become admin",
    position: 2,
    contentType: "text",
    blocks: [
      { id: "cfg-h1", type: "heading", data: { text: "Reading your server.cfg" } },
      {
        id: "cfg-intro",
        type: "text",
        data: {
          content:
            "<p>The recipe wrote a <code>server.cfg</code> into your server-data folder. It controls everything: which port you listen on, which resources start, your server name, the database connection, and your license key. You'll rarely start from a blank file — but you must understand the lines the deployer generated. Here are the essentials, annotated.</p>",
        },
      },
      {
        id: "cfg-code",
        type: "code",
        data: {
          language: "cfg",
          filename: "server-data/server.cfg (essentials)",
          code:
            '# ── Network ──────────────────────────────────\nendpoint_add_tcp "0.0.0.0:30120"\nendpoint_add_udp "0.0.0.0:30120"\n\n# ── Database (oxmysql reads this convar) ─────\nset mysql_connection_string "mysql://fivem:a-strong-password@localhost:3306/fivem"\n\n# ── Core resources started at boot ──────────\nensure mapmanager\nensure chat\nensure spawnmanager\nensure sessionmanager\nensure hardcap\nensure rconlog\n# your framework + its resources are ensured below this line\n\n# ── Server info ──────────────────────────────\nsv_hostname "My First FiveM Server"\nsv_maxclients 48\nsets locale "en-US"\n\n# ── Registration key (from the Cfx.re Portal) ─\nsv_licenseKey "CHANGE_ME"',
        },
      },
      {
        id: "cfg-explain",
        type: "text",
        data: {
          content:
            "<p>Line by line: <code>endpoint_add_*</code> opens port <strong>30120</strong> (the FiveM default — forward it on your router/firewall for public access). <code>set mysql_connection_string</code> tells oxmysql how to reach your database. Each <code>ensure</code> starts a resource at boot. <code>sv_maxclients</code> caps players. <code>sv_licenseKey</code> holds the registration key from the Portal — without a valid key the server refuses to start. (Don't call this a &ldquo;keymaster key&rdquo; — keymaster is gone; the key comes from <a href=\"https://portal.cfx.re/\" target=\"_blank\" rel=\"noopener noreferrer\">portal.cfx.re</a>.)</p>",
        },
      },
      { id: "cfg-d1", type: "divider", data: {} },
      { id: "cfg-h2", type: "heading", data: { text: "The database connection string" } },
      {
        id: "cfg-db-text",
        type: "text",
        data: {
          content:
            "<p>oxmysql reads one convar, <code>mysql_connection_string</code>, and it accepts two equivalent formats. Always set it with <code>set</code> (not <code>sets</code>), and avoid special characters like <code>; , / ? : @ &amp; = + $ #</code> in your password — if your password contains them, use the key/value format instead of the URI.</p>",
        },
      },
      {
        id: "cfg-db-code",
        type: "code",
        data: {
          language: "cfg",
          filename: "Two valid oxmysql connection-string formats",
          code:
            '# URI format\nset mysql_connection_string "mysql://fivem:a-strong-password@localhost:3306/fivem"\n\n# Key/value format (use this if the password has special characters)\nset mysql_connection_string "user=fivem;password=a-strong-password;host=localhost;port=3306;database=fivem"',
        },
      },
      { id: "cfg-d2", type: "divider", data: {} },
      { id: "cfg-h3", type: "heading", data: { text: "Choosing your framework" } },
      {
        id: "cfg-fw-intro",
        type: "text",
        data: {
          content:
            "<p>A framework is the foundation every roleplay script builds on — it handles players, characters, jobs, money, and inventory. You picked one in the deployer; here's an honest comparison so you know what you committed to (all three are free and MIT-licensed, and all three are built-in txAdmin recipes).</p>",
        },
      },
      {
        id: "cfg-fw-list",
        type: "text",
        data: {
          content:
            "<ul><li><strong>ESX</strong> (resource <code>es_extended</code>, repo <a href=\"https://github.com/esx-framework/esx_core\" target=\"_blank\" rel=\"noopener noreferrer\">esx-framework/esx_core</a>): the oldest and most widely deployed framework, with the largest library of existing community scripts. <strong>Actively maintained</strong>. Best if you want maximum compatibility with older scripts or your team already knows ESX.</li><li><strong>QBCore</strong> (resource <code>qb-core</code>, repo <a href=\"https://github.com/qbcore-framework/qb-core\" target=\"_blank\" rel=\"noopener noreferrer\">qbcore-framework/qb-core</a>): popular for RP servers with built-in jobs and one of the largest script ecosystems. <strong>Still actively maintained</strong>, though it evolves more conservatively than QBox — many newer paid scripts now target QBox/ox first.</li><li><strong>QBox</strong> (resource <code>qbx_core</code>, repo <a href=\"https://github.com/Qbox-project/qbx_core\" target=\"_blank\" rel=\"noopener noreferrer\">Qbox-project/qbx_core</a>): the modern, <strong>actively maintained</strong> successor to QBCore, built by former QBCore contributors around the Overextended (ox) ecosystem — it depends on <code>ox_lib</code>, <code>oxmysql</code>, and <code>ox_inventory</code>, targets Lua 5.4, and keeps a bridge for backwards-compatibility with most QBCore scripts. Best for a clean, performance-focused foundation on a new server.</li></ul>",
        },
      },
      {
        id: "cfg-fw-pick",
        type: "text",
        data: {
          content:
            "<p><strong>Rule of thumb for 2026:</strong> starting fresh and want a modern base? Choose <strong>QBox</strong>. Need a specific older script that only targets ESX? Choose <strong>ESX</strong>. Already have a QBCore script library you're invested in? <strong>QBCore</strong> is still a solid, actively-maintained choice.</p>",
        },
      },
      { id: "cfg-d3", type: "divider", data: {} },
      { id: "cfg-h4", type: "heading", data: { text: "Adding yourself as admin (in txAdmin)" } },
      {
        id: "cfg-admin-text",
        type: "text",
        data: {
          content:
            "<p>You don't edit ACE permissions by hand for this. The txAdmin <strong>master account</strong> you created is already a full admin. To add more admins, log in to txAdmin, open the <strong>Admins</strong> tab, and click <strong>Add</strong> — enter the person's name and, for stronger authentication, a FiveM or Discord identifier, then choose their permissions.</p>",
        },
      },
      {
        id: "cfg-admin-ids",
        type: "text",
        data: {
          content:
            "<p>To find a player's identifiers, use txAdmin's <strong>Players</strong> panel: connect to your server, open Players, click the player, and read their <strong>IDs</strong> (you'll see entries like <code>fivem:1234567</code>, <code>license:abc…</code>, <code>discord:…</code>). Use one of those identifiers when adding the admin. Note: <code>GetPlayerIdentifiers</code> is a Lua server-side <em>native</em> for scripts — it is <strong>not</strong> a server console command, so don't try to type it into the console.</p>",
        },
      },
      {
        id: "cfg-sop",
        type: "callout",
        data: {
          style: "sop",
          title: "Configuration — checklist",
          content:
            "<ul><li><code>server.cfg</code> reviewed; you understand each <code>ensure</code> / convar line</li><li><code>mysql_connection_string</code> points at your real database (URI or key/value format)</li><li>Real registration key in <code>sv_licenseKey</code> (from the Cfx.re Portal)</li><li>Port 30120 forwarded if you want outside players</li><li>Framework chosen on purpose (ESX / QBox / QBCore) — you know why</li><li>You're a txAdmin admin; extra admins added via the Admins tab using identifiers from the Players panel</li><li>Server boots clean and shows in the FiveM server list</li></ul>",
        },
      },
    ],
  },
];

