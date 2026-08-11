// ---------------------------------------------------------------------------
// Resource Content Database
// Rich block-based content for all 9 quick-win manuals
// ---------------------------------------------------------------------------

interface ContentBlock {
  type: "text" | "list" | "code" | "tip" | "warning" | "expected";
  content?: string;
  items?: string[];
  label?: string; // for code blocks: filename or language
}

interface ResourceSection {
  heading: string;
  blocks: ContentBlock[];
}

interface Resource {
  title: string;
  emoji: string;
  path: string;
  pathLabel: string;
  intro: string;
  duration?: string;
  difficulty?: string;
  prerequisites?: string[];
  sections: ResourceSection[];
  completion?: { title: string; summary: string };
  nextAction?: { label: string; href: string };
  related?: Array<{ title: string; slug: string }>;
}

export const RESOURCES: Record<string, Resource> = {
  // ═══════════════════════════════════════════════════════════════
  // SERVER OWNER PATH
  // ═══════════════════════════════════════════════════════════════

  "server-launch-checklist": {
    title: "FiveM Server Setup Checklist: VPS to First Boot",
    emoji: "\u{1F680}",
    path: "server_owner",
    pathLabel: "Server Owner",
    duration: "2-4 hours",
    difficulty: "Beginner",
    intro: "The complete step-by-step setup checklist for your FiveM server, from a fresh VPS to first boot and go-live. Follow each step in order. Most servers that fail skip steps in the middle.",
    prerequisites: [
      "A VPS or dedicated server (min 8GB RAM, 4 CPU cores)",
      "A domain or Cloudflare tunnel (optional but recommended)",
      "A Cfx.re account (forum.cfx.re)",
      "Basic command line knowledge (cd, ls, mkdir)",
    ],
    sections: [
      {
        heading: "Server Infrastructure",
        blocks: [
          { type: "text", content: "Before installing any FiveM software, you need a proper server. A VPS (Virtual Private Server) from providers like OVH, Contabo, or Hetzner works well for starting out. You need at least 8GB RAM and 4 CPU cores for 32 players." },
          { type: "list", items: [
            "Purchase a VPS with Ubuntu 22.04 LTS (recommended) or Windows Server",
            "SSH into your server and update packages: sudo apt update && sudo apt upgrade -y",
            "Create a dedicated user for FiveM (don't run as root)",
            "Install required dependencies: git, curl, wget, xz-utils, mariadb-server",
            "Set up a firewall (ufw) and open ports 30120 (TCP+UDP) and 40120 (TCP)",
          ]},
          { type: "code", label: "Terminal", content: `# Create FiveM user and directory
sudo adduser fivem --disabled-password
sudo mkdir -p /home/fivem/server
sudo chown fivem:fivem /home/fivem/server

# Open required ports
sudo ufw allow 30120/tcp
sudo ufw allow 30120/udp
sudo ufw allow 40120/tcp
sudo ufw enable` },
          { type: "expected", content: "You should be able to SSH into your server and have a clean directory at /home/fivem/server ready for FiveM artifacts." },
        ],
      },
      {
        heading: "FiveM Server Artifacts",
        blocks: [
          { type: "text", content: "FiveM server artifacts are the core server binaries. You need to download the latest recommended build from the Cfx.re build server." },
          { type: "code", label: "Terminal", content: `# Download a recommended artifact (Linux)
# Get the current recommended build URL from:
#   https://runtime.fivem.net/artifacts/fivem/build_proot_linux/master/
cd /home/fivem/server
wget https://runtime.fivem.net/artifacts/fivem/build_proot_linux/master/<BUILD_ID>/fx.tar.xz
tar xf fx.tar.xz

# Verify installation
./run.sh --version` },
          { type: "tip", content: "Copy the latest 'recommended' build link from the artifacts page above (not 'latest' / optional) and paste it in place of the placeholder. Latest builds may have breaking changes that crash your server." },
          { type: "list", items: [
            "Download artifacts from runtime.fivem.net",
            "Extract to your server directory",
            "Run the server once to generate initial configs",
            "The first run will start txAdmin setup wizard at http://YOUR_IP:40120",
          ]},
          { type: "expected", content: "Visiting http://YOUR_SERVER_IP:40120 in a browser shows the txAdmin setup wizard." },
        ],
      },
      {
        heading: "txAdmin Setup",
        blocks: [
          { type: "text", content: "txAdmin is the web-based management panel for your FiveM server. It handles monitoring, restarts, player management, and more." },
          { type: "list", items: [
            "Navigate to http://YOUR_IP:40120 in your browser",
            "Create your admin account with a strong password",
            "Link your Cfx.re account (required for server listing)",
            "Choose a deployment template: QBCore, ESX, or clean base",
            "Set your server name and configure the data path",
            "Wait for the template to download and database to initialize",
          ]},
          { type: "warning", content: "Never share your txAdmin password. It has full control over your server including file access and console commands." },
          { type: "expected", content: "txAdmin dashboard is accessible, server starts without errors, and you can connect via FiveM client using connect YOUR_IP:30120." },
        ],
      },
      {
        heading: "server.cfg Configuration",
        blocks: [
          { type: "text", content: "The server.cfg file is the main configuration for your FiveM server. Every setting matters for performance and player experience." },
          { type: "code", label: "server.cfg", content: `# FiveM Coach by Quasar - Recommended server.cfg template

endpoint_add_tcp "0.0.0.0:30120"
endpoint_add_udp "0.0.0.0:30120"

sv_hostname "Your Server Name | Custom Framework | Active Staff"
sv_maxclients 48
sv_licenseKey "your_cfx_license_key_here"

set steam_webApiKey "your_steam_api_key"
set sv_projectName "Your Server Name"
set sv_projectDesc "Brief description of your server"

# OneSync (required for 48+ players)
set onesync on
set onesync_population true

# Performance
# Pick a current build number from the Cfx.re "enforceGameBuild" docs;
# 3258+ is the modern range. Don't pin to old 2022-era builds like 2699.
set sv_enforceGameBuild 3258
set mysql_slow_query_warning 200

# Anti-cheat basics
sv_scriptHookAllowed 0
sv_enableNetworkedPhoneExplosions 0

# Resources
ensure mapmanager
ensure chat
ensure spawnmanager
ensure sessionmanager
ensure basic-gamemode
ensure hardcap
ensure baseevents` },
          { type: "tip", content: "Generate your free license key from the Cfx.re Portal (portal.cfx.re) — it replaced the old Keymaster in late 2025. One key per server, required even for local testing. If you change servers, re-activate the key in the Portal." },
        ],
      },
      {
        heading: "Database Setup",
        blocks: [
          { type: "text", content: "Most FiveM frameworks require a MySQL or MariaDB database. Set this up before installing your framework." },
          { type: "code", label: "Terminal", content: `# Install MariaDB
sudo apt install mariadb-server -y
sudo mysql_secure_installation

# Create database and user
sudo mysql -u root -p
> CREATE DATABASE fivem;
> CREATE USER 'fivem'@'localhost' IDENTIFIED BY 'YOUR_STRONG_PASSWORD';
> GRANT ALL PRIVILEGES ON fivem.* TO 'fivem'@'localhost';
> FLUSH PRIVILEGES;
> EXIT;` },
          { type: "code", label: "server.cfg", content: `# MySQL connection string
set mysql_connection_string "mysql://fivem:YOUR_STRONG_PASSWORD@localhost/fivem?charset=utf8mb4"` },
          { type: "warning", content: "Never use 'root' as your database user for FiveM. Create a dedicated user with limited permissions." },
        ],
      },
      {
        heading: "Framework Installation",
        blocks: [
          { type: "text", content: "If you used a txAdmin template, your framework is already installed. If not, follow the framework-specific guide:" },
          { type: "list", items: [
            "ESX: Clone es_extended and dependencies, import esx.sql",
            "QBCore: Use the qb-core installer (installs all core resources automatically)",
            "QBox: Fork from QBox GitHub, similar to QBCore but with improvements",
          ]},
          { type: "tip", content: "For your first server, use a txAdmin deployment template. It handles all dependencies automatically and saves hours of troubleshooting." },
        ],
      },
      {
        heading: "Essential Scripts",
        blocks: [
          { type: "text", content: "After framework setup, install these core scripts. This is the minimum for a playable server:" },
          { type: "list", items: [
            "Inventory: ox_inventory (ESX/QB) or qb-inventory (QB) \u2014 handles items, weapons",
            "Phone: qb-phone or npwd \u2014 communication, banking app",
            "Housing: qb-houses or esx_property \u2014 own/rent properties",
            "Vehicles: garage + dealer + keys \u2014 buy, store, lock vehicles",
            "Jobs: police, EMS, mechanic, taxi at minimum \u2014 gives players things to do",
            "HUD: ps-hud or ox_hud \u2014 health, armor, hunger, minimap",
            "Clothing: illenium-appearance \u2014 character customization",
            "Banking: qb-banking or renewed-banking \u2014 deposits, ATMs",
          ]},
          { type: "tip", content: "Install ONE script at a time. Start the server, verify it works, then add the next. Batch installing causes cascading errors that are impossible to debug." },
        ],
      },
      {
        heading: "Economy Configuration",
        blocks: [
          { type: "text", content: "A broken economy kills servers faster than bugs. Players quit when money is too easy or too hard to earn." },
          { type: "list", items: [
            "Set starting cash: $5,000-$10,000 (enough to eat and travel, not enough to buy everything)",
            "Starter jobs: $200-$500/cycle (trucker, miner, garbage collector)",
            "Mid-tier jobs: $500-$1,500/cycle (mechanic, taxi, fishing)",
            "High-tier jobs: $1,500-$5,000/cycle (police, EMS, lawyer) \u2014 require whitelist",
            "Vehicle prices: cheapest car $5,000, mid-range $50,000, luxury $200,000+",
            "Money sinks: fuel ($5-$20/fill), food/drink ($10-$30), repairs ($100-$500), fines",
          ]},
          { type: "tip", content: "Test your economy: create a new character and play for 2 hours. Can you afford a starter car? If not, jobs pay too little. Can you afford a mansion? Jobs pay too much." },
        ],
      },
      {
        heading: "Admin Tools & Permissions",
        blocks: [
          { type: "list", items: [
            "txAdmin is your primary admin tool (already installed)",
            "Install qb-admin or ox_admin for in-game administration",
            "Configure ACE permissions in server.cfg for staff roles",
            "Create staff ranks: Admin, Moderator, Trial Moderator",
            "Set up logging: txAdmin logs all commands and connections",
            "Anti-cheat: consider a basic anti-cheat resource (not required for small servers)",
          ]},
          { type: "code", label: "server.cfg", content: `# ACE Permissions
add_ace group.admin command allow
add_ace group.moderator command.kick allow
add_ace group.moderator command.ban allow

add_principal identifier.discord:YOUR_DISCORD_ID group.admin` },
        ],
      },
      {
        heading: "Go Live Checklist",
        blocks: [
          { type: "text", content: "Before opening your server to the public, complete every item on this final checklist:" },
          { type: "list", items: [
            "Stress test with 5-10 friends for 2+ hours",
            "Check server performance: resmon in F8, target all scripts under 5ms total",
            "Set up Discord server with rules, applications, and support channels",
            "Create loading screen with your server branding",
            "Add server to FiveM server list (automatic via license key)",
            "Write a compelling server description with keywords",
            "Take promotional screenshots (in-game, HUD hidden)",
            "Post in 5+ FiveM community Discord servers",
            "Monitor txAdmin for the first 24 hours (crashes, errors, player reports)",
            "Set up automatic restarts every 6 hours via txAdmin scheduler",
          ]},
          { type: "expected", content: "Your server appears in the FiveM server list, players can connect and play all core features (jobs, housing, vehicles), and no critical errors in txAdmin console." },
          { type: "tip", content: "Planning your public opening day? The 14-day launch countdown at fivemcoach.com/launch-checklist paces these go-live steps across the two weeks before launch." },
        ],
      },
    ],
    completion: {
      title: "Your Server Is Live",
      summary: "You now have a fully configured FiveM server with a framework, essential scripts, balanced economy, and admin tools. The next step is getting players and building your community.",
    },
    nextAction: { label: "Back to Dashboard", href: "/dashboard" },
    related: [
      { title: "Framework Setup Guide", slug: "framework-setup-guide" },
      { title: "Essential Scripts Pack", slug: "essential-scripts-pack" },
    ],
  },

  "framework-setup-guide": {
    title: "Framework Setup Guide",
    emoji: "\u{1F527}",
    path: "server_owner",
    pathLabel: "Server Owner",
    duration: "30 minutes",
    difficulty: "Beginner",
    intro: "The three main FiveM frameworks compared. This guide helps you pick the right one and install it correctly.",
    sections: [
      {
        heading: "ESX (ExtendedMode)",
        blocks: [
          { type: "text", content: "ESX is the original and most widely-used FiveM framework. It has the largest ecosystem of free scripts and the most community tutorials." },
          { type: "list", items: [
            "Largest script ecosystem (90%+ of free scripts support ESX)",
            "Most tutorials and documentation available",
            "Heavier on server resources compared to QB/QBox",
            "Best for: servers wanting maximum free script compatibility",
            "Learning curve: moderate (good documentation but older code patterns)",
          ]},
          { type: "code", label: "Terminal", content: `# ESX Installation
cd resources
git clone https://github.com/esx-framework/esx_core [esx]
git clone https://github.com/esx-framework/es_extended [esx]/es_extended

# Import database
mysql -u fivem -p fivem < [esx]/es_extended/sql/legacy.sql` },
        ],
      },
      {
        heading: "QBCore",
        blocks: [
          { type: "text", content: "QBCore is a modern framework focused on clean architecture and performance. Most new paid scripts target QBCore." },
          { type: "list", items: [
            "Modern codebase with better performance than ESX",
            "Growing ecosystem (most new premium scripts support QB)",
            "Better organized file structure and API",
            "Best for: new servers that want modern patterns",
            "Learning curve: moderate (active Discord community for help)",
          ]},
          { type: "code", label: "Terminal", content: `# QBCore Installation (recommended: use txAdmin recipe)
# In txAdmin setup wizard, select "QBCore Framework" template
# This installs everything automatically including dependencies

# Manual installation:
cd resources
git clone https://github.com/qbcore-framework/qb-core [qb]
# Follow qbcore-framework GitHub README for full dependency list` },
        ],
      },
      {
        heading: "QBox",
        blocks: [
          { type: "text", content: "QBox is a community-maintained fork of QBCore with bug fixes, performance improvements, and better code quality." },
          { type: "list", items: [
            "Compatible with most QBCore scripts (drop-in replacement)",
            "Faster bug fixes and more active maintenance",
            "Better code quality and type safety",
            "Best for: developers who want QB ecosystem with improvements",
            "Learning curve: same as QBCore (identical API surface)",
          ]},
          { type: "tip", content: "If you're choosing between QBCore and QBox, go with QBox. It's the same API with fewer bugs." },
        ],
      },
      {
        heading: "Which Should You Choose?",
        blocks: [
          { type: "list", items: [
            "Want maximum free scripts and tutorials? \u2192 ESX",
            "Want modern code + growing paid ecosystem? \u2192 QBCore",
            "Want best code quality + QB compatibility? \u2192 QBox",
            "Building your first ever server? \u2192 QBCore (best balance of ecosystem + code quality)",
            "Planning to develop custom scripts? \u2192 QBox (cleanest codebase to learn from)",
          ]},
          { type: "warning", content: "Pick one framework and commit to it. Switching frameworks after launch means rebuilding your entire server from scratch." },
        ],
      },
    ],
    completion: {
      title: "Framework Selected",
      summary: "You've chosen your framework. Now install it using the steps above and move on to setting up your essential scripts.",
    },
    nextAction: { label: "Next: Essential Scripts", href: "/resources/essential-scripts-pack" },
    related: [
      { title: "FiveM Server Setup Checklist: VPS to First Boot", slug: "server-launch-checklist" },
      { title: "Essential Scripts Pack", slug: "essential-scripts-pack" },
    ],
  },

  "essential-scripts-pack": {
    title: "Essential Scripts Pack",
    emoji: "\u{1F4E6}",
    path: "server_owner",
    pathLabel: "Server Owner",
    duration: "1-2 hours",
    difficulty: "Beginner",
    intro: "The 15 scripts every FiveM server needs on day one. Organized by priority. Install them in this order.",
    sections: [
      {
        heading: "Tier 1: Core Framework Dependencies",
        blocks: [
          { type: "text", content: "These are required by almost every other script. Install them first." },
          { type: "list", items: [
            "oxmysql \u2014 database wrapper (required by 90% of scripts)",
            "ox_lib \u2014 shared utility library (UI elements, callbacks, zones)",
            "ox_target / qb-target \u2014 targeting system (interact with world objects)",
          ]},
          { type: "tip", content: "ox_lib is becoming the universal standard. Even if you use QBCore, install ox_lib \u2014 most modern scripts depend on it." },
        ],
      },
      {
        heading: "Tier 2: Player Systems",
        blocks: [
          { type: "list", items: [
            "ox_inventory / qb-inventory \u2014 item management, weapon attachments, shops",
            "illenium-appearance / qb-clothing \u2014 character creation and outfit system",
            "qb-phone / npwd \u2014 phone with contacts, messages, banking app, GPS",
            "ps-hud / ox_hud \u2014 health, armor, hunger, thirst, vehicle speedometer",
          ]},
          { type: "text", content: "These four scripts handle everything a player interacts with minute-to-minute. Bad inventory or phone = players leave." },
        ],
      },
      {
        heading: "Tier 3: Economy & Housing",
        blocks: [
          { type: "list", items: [
            "qb-banking / renewed-banking \u2014 bank accounts, ATMs, transfers",
            "qb-houses / esx_property \u2014 purchase and furnish properties",
            "qb-vehicleshop \u2014 buy vehicles (dealer NPC or menu)",
            "qb-garages \u2014 store and retrieve owned vehicles",
            "qb-vehiclekeys \u2014 lock/unlock your vehicles",
          ]},
        ],
      },
      {
        heading: "Tier 4: Jobs & Activities",
        blocks: [
          { type: "list", items: [
            "qb-policejob / esx_policejob \u2014 law enforcement (cuffs, evidence, MDT)",
            "qb-ambulancejob / esx_ambulancejob \u2014 medical (revive, hospital, stretcher)",
            "qb-mechanicjob \u2014 vehicle repairs and upgrades",
            "At least 2-3 civilian jobs (trucker, garbage, fishing, mining) for new players",
          ]},
          { type: "tip", content: "Don't install 50 jobs on day one. Start with 5-7 and add more as your player base grows and requests them." },
        ],
      },
      {
        heading: "Performance Monitoring",
        blocks: [
          { type: "text", content: "After installing each script, check performance immediately:" },
          { type: "code", label: "FiveM Console (F8)", content: `resmon 1
-- Look at the resource monitor
-- Green = good (under 0.5ms)
-- Yellow = watch (0.5-1ms)
-- Red = problem (over 1ms)
-- Any single script over 2ms should be replaced or optimized
resmon 0  -- disable when done` },
          { type: "warning", content: "Total server-side resource usage should stay under 8ms. Total client-side under 12ms. If you exceed this, your server will lag at 32+ players." },
        ],
      },
    ],
    completion: {
      title: "Essential Scripts Installed",
      summary: "Your server now has all core systems. Players can create characters, work jobs, earn money, buy vehicles and houses, and interact with the world.",
    },
    nextAction: { label: "Back to Dashboard", href: "/dashboard" },
    related: [
      { title: "FiveM Server Setup Checklist: VPS to First Boot", slug: "server-launch-checklist" },
      { title: "Framework Setup Guide", slug: "framework-setup-guide" },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // DEVELOPER PATH
  // ═══════════════════════════════════════════════════════════════

  "lua-starter-template": {
    title: "Lua Starter Template",
    emoji: "\u{1F4DD}",
    path: "developer",
    pathLabel: "Developer",
    duration: "20 minutes",
    difficulty: "Beginner",
    intro: "The standard FiveM resource structure explained with a complete working template. Start every script with this foundation.",
    prerequisites: [
      "VS Code installed with Lua extension",
      "A local or remote FiveM server running",
      "Basic understanding of any programming language",
    ],
    sections: [
      {
        heading: "Resource Folder Structure",
        blocks: [
          { type: "text", content: "Every FiveM resource follows the same structure. The manifest file tells FiveM what to load and how." },
          { type: "code", label: "Directory Structure", content: `my-script/
\u251C\u2500\u2500 fxmanifest.lua       # Resource manifest (required)
\u251C\u2500\u2500 client/
\u2502   \u2514\u2500\u2500 main.lua         # Client-side code (runs on player's PC)
\u251C\u2500\u2500 server/
\u2502   \u2514\u2500\u2500 main.lua         # Server-side code (runs on server)
\u251C\u2500\u2500 shared/
\u2502   \u2514\u2500\u2500 config.lua       # Shared configuration
\u2514\u2500\u2500 html/                    # NUI files (optional, for UI)
    \u251C\u2500\u2500 index.html
    \u251C\u2500\u2500 style.css
    \u2514\u2500\u2500 script.js` },
        ],
      },
      {
        heading: "fxmanifest.lua",
        blocks: [
          { type: "text", content: "The manifest is the first file FiveM reads. It tells the server what files to load, in what order, and what features your resource uses." },
          { type: "code", label: "fxmanifest.lua", content: `fx_version 'cerulean'
game 'gta5'

name 'my-script'
description 'A template FiveM resource'
author 'Your Name'
version '1.0.0'

shared_scripts {
    'shared/*.lua',
}

client_scripts {
    'client/*.lua',
}

server_scripts {
    'server/*.lua',
}

-- Uncomment if using NUI:
-- ui_page 'html/index.html'
-- files { 'html/index.html', 'html/style.css', 'html/script.js' }` },
          { type: "tip", content: "The lua54 'yes' flag is deprecated as of June 2025 — all FiveM scripts now run Lua 5.4 by default, so you no longer need to set it." },
        ],
      },
      {
        heading: "Client Script Template",
        blocks: [
          { type: "code", label: "client/main.lua", content: `-- Client-side code runs on each player's machine
-- Use for: rendering UI, handling input, visual effects, animations

local Config = Config or {}

-- Example: Register a command
RegisterCommand('hello', function()
    -- Show notification to player
    SetNotificationTextEntry('STRING')
    AddTextComponentString('Hello from my first script!')
    DrawNotification(false, false)
end, false)

-- Example: Listen for a server event
RegisterNetEvent('my-script:client:notify', function(message)
    SetNotificationTextEntry('STRING')
    AddTextComponentString(message)
    DrawNotification(false, false)
end)

print('[my-script] Client loaded successfully')` },
        ],
      },
      {
        heading: "Server Script Template",
        blocks: [
          { type: "code", label: "server/main.lua", content: `-- Server-side code runs once on the server
-- Use for: database operations, validation, cross-player logic

local Config = Config or {}

-- Example: Server command with player validation
RegisterCommand('announce', function(source, args)
    -- source = 0 means console, otherwise it's a player ID
    if source > 0 then
        -- Check if player has permission
        if not IsPlayerAceAllowed(source, 'command.announce') then
            TriggerClientEvent('my-script:client:notify', source, 'No permission')
            return
        end
    end

    local message = table.concat(args, ' ')
    -- Send to ALL players
    TriggerClientEvent('my-script:client:notify', -1, message)
    print(('[my-script] Announcement: %s'):format(message))
end, false)

print('[my-script] Server loaded successfully')` },
        ],
      },
      {
        heading: "Shared Config Template",
        blocks: [
          { type: "code", label: "shared/config.lua", content: `Config = {}

Config.Debug = false          -- Enable debug prints
Config.CommandPrefix = 'my'   -- Prefix for commands

-- Add your configurable values here
-- These are accessible from both client and server scripts` },
          { type: "tip", content: "Put ALL configurable values in shared/config.lua. Users of your script should never need to edit client or server files." },
        ],
      },
      {
        heading: "Event System",
        blocks: [
          { type: "text", content: "FiveM uses events for client-server communication. Understanding events is the most important concept in FiveM development." },
          { type: "list", items: [
            "TriggerEvent(name, ...) \u2014 trigger a local event (same side only)",
            "TriggerServerEvent(name, ...) \u2014 client sends to server",
            "TriggerClientEvent(name, playerId, ...) \u2014 server sends to specific client",
            "TriggerClientEvent(name, -1, ...) \u2014 server sends to ALL clients",
            "RegisterNetEvent(name, handler) \u2014 listen for network events",
          ]},
          { type: "warning", content: "Always use RegisterNetEvent for events that cross the network. Never trust client-sent data on the server \u2014 validate everything." },
        ],
      },
    ],
    completion: {
      title: "Template Ready",
      summary: "You now have a working FiveM resource template. Copy this structure for every new script you build. Next, follow the First Script Walkthrough to build something useful.",
    },
    nextAction: { label: "Next: Build Your First Script", href: "/resources/first-script-walkthrough" },
    related: [
      { title: "First Script Walkthrough", slug: "first-script-walkthrough" },
      { title: "Dev Environment Setup", slug: "dev-environment-setup" },
    ],
  },

  "first-script-walkthrough": {
    title: "First Script Walkthrough",
    emoji: "\u{1F4BB}",
    path: "developer",
    pathLabel: "Developer",
    duration: "45 minutes",
    difficulty: "Beginner",
    intro: "Build a complete, useful FiveM script from scratch: a teleport waypoint command. Every line explained.",
    prerequisites: [
      "Lua Starter Template completed (or understood)",
      "A running FiveM server with your test resource",
      "VS Code with Lua extension",
    ],
    sections: [
      {
        heading: "What We're Building",
        blocks: [
          { type: "text", content: "A /tp command that teleports you to your map waypoint. Simple, useful, and teaches core FiveM concepts: commands, natives, player ped, coordinates, and validation." },
          { type: "expected", content: "Player sets a waypoint on the map, types /tp, and instantly teleports to that location." },
        ],
      },
      {
        heading: "Step 1: Create the Resource",
        blocks: [
          { type: "code", label: "Terminal", content: `mkdir -p resources/[local]/tp-waypoint/client
mkdir -p resources/[local]/tp-waypoint/shared` },
          { type: "code", label: "fxmanifest.lua", content: `fx_version 'cerulean'
game 'gta5'

name 'tp-waypoint'
description 'Teleport to map waypoint'
author 'Your Name'
version '1.0.0'

shared_scripts { 'shared/*.lua' }
client_scripts { 'client/*.lua' }` },
        ],
      },
      {
        heading: "Step 2: Configuration",
        blocks: [
          { type: "code", label: "shared/config.lua", content: `Config = {}
Config.Command = 'tp'
Config.RequirePermission = true    -- Require admin ACE?
Config.AcePermission = 'command.tp'
Config.CooldownSeconds = 5
Config.FadeEffect = true           -- Fade screen during teleport?` },
        ],
      },
      {
        heading: "Step 3: Client Script",
        blocks: [
          { type: "code", label: "client/main.lua", content: `local lastTeleport = 0

RegisterCommand(Config.Command, function()
    -- Cooldown check
    local now = GetGameTimer()
    if now - lastTeleport < Config.CooldownSeconds * 1000 then
        local remaining = math.ceil((Config.CooldownSeconds * 1000 - (now - lastTeleport)) / 1000)
        ShowNotification(('Wait %d seconds'):format(remaining))
        return
    end

    -- Check if waypoint is set
    if not IsWaypointActive() then
        ShowNotification('Set a waypoint on the map first!')
        return
    end

    -- Get waypoint coordinates
    local waypointBlip = GetFirstBlipInfoId(8) -- 8 = waypoint blip
    local coords = GetBlipInfoIdCoord(waypointBlip)

    -- Get ground Z coordinate (height)
    local ped = PlayerPedId()
    local found, groundZ = false, coords.z

    -- Try to find ground level
    for z = 1000.0, 0.0, -25.0 do
        SetEntityCoordsNoOffset(ped, coords.x, coords.y, z, false, false, false)
        Wait(50)
        found, groundZ = GetGroundZFor_3dCoord(coords.x, coords.y, z, false)
        if found then break end
    end

    -- Fade effect
    if Config.FadeEffect then
        DoScreenFadeOut(250)
        Wait(300)
    end

    -- Teleport
    SetEntityCoords(ped, coords.x, coords.y, groundZ + 1.0, false, false, false, true)
    lastTeleport = now

    if Config.FadeEffect then
        Wait(200)
        DoScreenFadeIn(250)
    end

    ShowNotification('Teleported to waypoint!')
end, false)

-- Helper function for notifications
function ShowNotification(text)
    SetNotificationTextEntry('STRING')
    AddTextComponentString(text)
    DrawNotification(false, false)
end

print('[tp-waypoint] Loaded successfully')` },
        ],
      },
      {
        heading: "Step 4: Test It",
        blocks: [
          { type: "list", items: [
            "Add 'ensure tp-waypoint' to your server.cfg",
            "Restart the server or type 'refresh' then 'restart tp-waypoint' in console",
            "In-game: open map, set a waypoint, type /tp",
            "You should teleport to the waypoint location with a fade effect",
            "Try without a waypoint set \u2014 should show error message",
            "Try spamming the command \u2014 cooldown should prevent rapid use",
          ]},
          { type: "expected", content: "Command works, cooldown works, error handling works, no errors in F8 console." },
        ],
      },
      {
        heading: "Step 5: Improve It",
        blocks: [
          { type: "text", content: "Now that the basic script works, here are improvements to practice more FiveM concepts:" },
          { type: "list", items: [
            "Add ACE permission check (if Config.RequirePermission, check IsPlayerAceAllowed)",
            "Add a loading spinner NUI while finding ground Z",
            "Add server-side logging (who teleported where)",
            "Add a /tpc command that teleports to coordinates instead of waypoint",
            "Package it for release: add README, LICENSE, screenshots",
          ]},
        ],
      },
    ],
    completion: {
      title: "First Script Complete",
      summary: "You built a working FiveM script with commands, natives, validation, cooldowns, and visual effects. You now understand the core patterns used in every FiveM resource.",
    },
    nextAction: { label: "Continue Your Developer Path", href: "/dashboard" },
    related: [
      { title: "Lua Starter Template", slug: "lua-starter-template" },
      { title: "Dev Environment Setup", slug: "dev-environment-setup" },
    ],
  },

  "dev-environment-setup": {
    title: "Dev Environment Setup",
    emoji: "\u2699\uFE0F",
    path: "developer",
    pathLabel: "Developer",
    duration: "20 minutes",
    difficulty: "Beginner",
    intro: "Set up your FiveM development environment from scratch. VS Code, extensions, local server, and debugging workflow.",
    prerequisites: [
      "A computer with at least 8GB RAM",
      "Windows 10/11 or Linux",
      "Internet connection for downloads",
    ],
    sections: [
      {
        heading: "Install VS Code",
        blocks: [
          { type: "text", content: "VS Code is the standard editor for FiveM development. It's free, fast, and has the best Lua support." },
          { type: "list", items: [
            "Download from code.visualstudio.com",
            "Install with default settings",
            "Open VS Code after installation",
          ]},
        ],
      },
      {
        heading: "Essential Extensions",
        blocks: [
          { type: "list", items: [
            "Lua by sumneko \u2014 syntax highlighting, IntelliSense, linting (REQUIRED)",
            "FiveM Natives \u2014 autocomplete for all FiveM native functions",
            "Prettier \u2014 auto-format your code on save",
            "GitLens \u2014 git blame, history, and diff tools",
            "Error Lens \u2014 show errors inline next to the code",
          ]},
          { type: "code", label: ".vscode/settings.json", content: `{
  "Lua.diagnostics.globals": [
    "Config", "RegisterNetEvent", "TriggerEvent",
    "TriggerServerEvent", "TriggerClientEvent",
    "RegisterCommand", "GetPlayerPed", "PlayerPedId",
    "exports", "MySQL", "lib"
  ],
  "Lua.runtime.version": "Lua 5.4",
  "editor.formatOnSave": true,
  "editor.tabSize": 4
}` },
        ],
      },
      {
        heading: "Local FiveM Server",
        blocks: [
          { type: "text", content: "You need a local server for testing. This runs on the same machine as your FiveM client." },
          { type: "list", items: [
            "Download server artifacts from runtime.fivem.net/artifacts/fivem/build_server_windows/master/",
            "Extract to C:\\FXServer\\ (or any path without spaces)",
            "Run FXServer.exe \u2014 txAdmin opens in browser",
            "Complete txAdmin setup with a framework template",
            "Your resources go in: C:\\FXServer\\server-data\\resources\\[local]\\",
          ]},
          { type: "tip", content: "Keep your development resources in a [local] subfolder. This keeps them separate from framework resources and makes it easy to copy them to your production server later." },
        ],
      },
      {
        heading: "Development Workflow",
        blocks: [
          { type: "list", items: [
            "1. Edit code in VS Code and save",
            "2. In txAdmin or F8 console: /refresh then /restart [resource-name]",
            "3. Check F8 console for client errors (red text)",
            "4. Check txAdmin console for server errors",
            "5. Use print() for debugging (shows in F8 or txAdmin)",
            "6. Use resmon 1 in F8 to check performance impact",
          ]},
          { type: "tip", content: "You don't need to restart the entire server for most changes. Just restart the specific resource you're working on." },
        ],
      },
      {
        heading: "Database Tools",
        blocks: [
          { type: "text", content: "For scripts that use a database, you'll need a GUI tool to view and edit data:" },
          { type: "list", items: [
            "HeidiSQL (Windows) \u2014 lightweight, fast, free",
            "DBeaver (cross-platform) \u2014 feature-rich, supports all databases",
            "Connect to: localhost:3306 with your FiveM database credentials",
            "Use this to inspect tables, run queries, and debug data issues",
          ]},
        ],
      },
    ],
    completion: {
      title: "Dev Environment Ready",
      summary: "Your development environment is set up with VS Code, Lua IntelliSense, a local FiveM server, and database tools. You're ready to start building scripts.",
    },
    nextAction: { label: "Next: Lua Starter Template", href: "/resources/lua-starter-template" },
    related: [
      { title: "Lua Starter Template", slug: "lua-starter-template" },
      { title: "First Script Walkthrough", slug: "first-script-walkthrough" },
    ],
  },

  // ═══════════════════════════════════════════════════════════════
  // SCRIPT CREATOR - TEBEX MONETIZATION MODULE
  // ═══════════════════════════════════════════════════════════════

  "tebex-store-setup": {
    title: "Tebex Store Setup Guide",
    emoji: "\u{1F3EA}",
    path: "developer",
    pathLabel: "Script Creator",
    duration: "1 hour",
    difficulty: "Beginner",
    intro: "Set up your Tebex store from zero to first product listed. This guide covers everything: account, branding, categories, payments, and your first listing.",
    prerequisites: [
      "A Tebex account (sign up at tebex.io)",
      "A PayPal or bank account for payouts",
      "A product idea (script, resource, or service)",
      "3-5 screenshots or a demo video of your product",
    ],
    sections: [
      {
        heading: "Account & Store Setup",
        blocks: [
          { type: "list", items: [
            "Go to tebex.io and create a free account",
            "Select 'Game Server' as your store type",
            "Choose FiveM as your platform",
            "Set your store URL carefully (e.g., yourname.tebex.io) \u2014 hard to change later",
            "Enable 2FA immediately (required before you can receive payouts)",
            "Add your payout method: PayPal for fast payouts, bank transfer for lower fees",
          ]},
          { type: "tip", content: "Choose a professional store URL. 'coolscripts.tebex.io' is better than 'xXgamer2005Xx.tebex.io'. This URL goes on every receipt and listing." },
        ],
      },
      {
        heading: "Store Branding",
        blocks: [
          { type: "list", items: [
            "Upload a logo (minimum 200x200px, transparent PNG works best)",
            "Set your store name to something professional and memorable",
            "Write a store description with keywords: FiveM, scripts, QBCore, ESX, server",
            "Configure currency (USD recommended for global audience)",
            "Set your timezone for analytics",
            "Add a custom domain if you have one (builds trust)",
          ]},
        ],
      },
      {
        heading: "Categories",
        blocks: [
          { type: "text", content: "Organize your products into categories so buyers can find what they need. Even if you only have one product, set up categories for future growth." },
          { type: "list", items: [
            "Scripts \u2014 standalone resources and systems",
            "Vehicles \u2014 custom vehicle models and packs",
            "Maps \u2014 MLO interiors and custom locations",
            "Bundles \u2014 grouped products at a discount",
            "Services \u2014 custom development, setup, consulting",
          ]},
        ],
      },
      {
        heading: "Payment Configuration",
        blocks: [
          { type: "list", items: [
            "Enable PayPal checkout (widest compatibility, buyers trust it)",
            "Enable Stripe checkout (credit/debit cards)",
            "Enable crypto payments if relevant for your audience",
            "Configure tax settings based on your country",
            "Set refund policy (recommended: 7-day refund, builds buyer trust)",
          ]},
          { type: "tip", content: "7-day refund policy dramatically increases conversion. Most buyers never refund \u2014 but knowing they CAN makes them more likely to buy." },
        ],
      },
      {
        heading: "Your First Product Listing",
        blocks: [
          { type: "list", items: [
            "Click 'Create Package' in Tebex dashboard",
            "Title: clear and searchable (e.g., 'Advanced Police MDT | QBCore | ESX')",
            "Description: what problem it solves, full feature list, framework compatibility",
            "Price: research competitors first (see Script Pricing Guide)",
            "Add 3-5 high-quality screenshots showing the product in action",
            "Add a preview video if possible (30-60 seconds, shows key features)",
            "Category: assign to the correct category",
            "Delivery: set to 'Instant' for digital downloads",
          ]},
          { type: "warning", content: "Your product description is your sales page. Spend 30 minutes writing it well. Include: what it does, screenshots, requirements, installation steps, and support information." },
          { type: "expected", content: "Your product is live on your Tebex store, visible to buyers, with professional images and a clear description." },
        ],
      },
      {
        heading: "Post-Setup Checklist",
        blocks: [
          { type: "list", items: [
            "Test the full purchase flow yourself (Tebex has test mode)",
            "Verify download delivery works",
            "Set up a Discord server or channel for customer support",
            "Add a 'Join our Discord' link on your store page",
            "Create a welcome message for new customers",
            "Set up Tebex Discord webhooks for sale notifications",
          ]},
        ],
      },
    ],
    completion: {
      title: "Store Is Live",
      summary: "Your Tebex store is configured with branding, payments, categories, and your first product. Now focus on driving traffic and getting your first sale.",
    },
    nextAction: { label: "Next: Pricing Strategy", href: "/resources/script-pricing-guide" },
    related: [
      { title: "Script Pricing Guide", slug: "script-pricing-guide" },
      { title: "First Sale Blueprint", slug: "first-sale-blueprint" },
    ],
  },

  "script-pricing-guide": {
    title: "Script Pricing Guide",
    emoji: "\u{1F4B2}",
    path: "developer",
    pathLabel: "Script Creator",
    duration: "30 minutes",
    difficulty: "Beginner",
    intro: "How to price FiveM scripts and digital products. Based on analysis of top Tebex stores. Most sellers underprice by 40-60%.",
    sections: [
      {
        heading: "Market Research First",
        blocks: [
          { type: "text", content: "Before setting any price, spend 20 minutes researching. This prevents the #1 mistake: pricing based on feelings instead of data." },
          { type: "list", items: [
            "Visit the top 10 FiveM Tebex stores (search 'fivem scripts' on Tebex)",
            "Note price ranges for scripts similar to yours",
            "Check Quasar Store, London Studios, and Renewed Scripts for benchmarks",
            "Count reviews as a proxy for sales volume",
            "Document: what features justify premium pricing?",
          ]},
        ],
      },
      {
        heading: "Pricing Tiers",
        blocks: [
          { type: "list", items: [
            "Basic scripts (single feature, minimal UI): $5\u2013$15",
            "Standard scripts (multi-feature, config, good UI): $15\u2013$30",
            "Premium scripts (full system, advanced UI, API integration): $30\u2013$60",
            "Enterprise scripts (complete framework module, docs, support): $60\u2013$150",
            "Custom development services: $50\u2013$150/hour",
          ]},
          { type: "tip", content: "If your script took 40+ hours to build and does something unique, price it at $30+. If you price a 40-hour script at $5, you're valuing your time at $0.12/hour." },
        ],
      },
      {
        heading: "Price Optimization Tactics",
        blocks: [
          { type: "list", items: [
            "Use .99 pricing ($14.99 not $15) \u2014 psychologically effective even for digital",
            "Offer bundles at 25% discount \u2014 increases average order value",
            "Create a 'Starter Pack' for new server owners ($29.99 \u2014 3-5 scripts)",
            "Never compete on price alone \u2014 compete on quality, docs, and support",
            "Raise prices 10% every quarter \u2014 test if sales volume holds",
            "Make 1-2 scripts free to build reputation, then sell premium versions",
          ]},
        ],
      },
      {
        heading: "Revenue Maximizers",
        blocks: [
          { type: "list", items: [
            "Premium support tier: +$5\u2013$10 per script for priority help",
            "Customization services: $25\u2013$50 per custom request",
            "Update subscription: $5/mo for guaranteed updates (controversial but profitable)",
            "Cross-sell: recommend related scripts on each product page",
            "Seasonal sales: 20% off during holidays (not more \u2014 protect brand value)",
          ]},
          { type: "warning", content: "Don't discount more than 30% ever. Deep discounts train buyers to wait for sales instead of buying at full price." },
        ],
      },
    ],
    completion: {
      title: "Pricing Strategy Set",
      summary: "You now have a data-driven pricing strategy. Remember: you can always lower prices, but raising them is harder. Start higher than you think.",
    },
    nextAction: { label: "Next: First Sale Blueprint", href: "/resources/first-sale-blueprint" },
    related: [
      { title: "Tebex Store Setup", slug: "tebex-store-setup" },
      { title: "First Sale Blueprint", slug: "first-sale-blueprint" },
    ],
  },

  "first-sale-blueprint": {
    title: "First Sale Blueprint",
    emoji: "\u{1F4B8}",
    path: "developer",
    pathLabel: "Script Creator",
    duration: "3 days",
    difficulty: "Beginner",
    intro: "10 steps to get your first Tebex sale within 72 hours. Follow in order. Do not skip any step.",
    sections: [
      {
        heading: "Step 1-3: Product Ready",
        blocks: [
          { type: "list", items: [
            "1. Product is listed on Tebex with clear, keyword-rich title",
            "2. You have 3+ screenshots showing the product working in-game",
            "3. Price is set based on market research (see Script Pricing Guide)",
          ]},
          { type: "expected", content: "Your Tebex product page looks professional and has all information a buyer needs to make a decision." },
        ],
      },
      {
        heading: "Step 4-6: Get Visible",
        blocks: [
          { type: "list", items: [
            "4. Post in 3+ FiveM community Discord servers (showcase channels)",
            "5. Create a thread on FiveM forums (forum.cfx.re) with screenshots and description",
            "6. Record a 60-second demo video and upload to YouTube with FiveM tags",
          ]},
          { type: "tip", content: "When posting in Discord servers, don't just drop a link. Show a screenshot, explain what the script does, and ask for feedback. People buy from people, not link dumps." },
        ],
      },
      {
        heading: "Step 7-8: Social Proof",
        blocks: [
          { type: "list", items: [
            "7. Give 2-3 free copies to active community members in exchange for honest reviews",
            "8. Ask each reviewer to leave a rating on your Tebex store page",
          ]},
          { type: "text", content: "Reviews are the single biggest conversion factor on Tebex. A product with 3 five-star reviews sells 5x better than the same product with zero reviews." },
        ],
      },
      {
        heading: "Step 9-10: Close the Sale",
        blocks: [
          { type: "list", items: [
            "9. Respond to every question within 1 hour (speed = trust = sales)",
            "10. After your first sale: send a personal thank-you DM and ask for a review",
          ]},
          { type: "expected", content: "You have at least 1 sale within 72 hours of completing all 10 steps." },
        ],
      },
      {
        heading: "After Your First Sale",
        blocks: [
          { type: "list", items: [
            "Celebrate in the Quasar community (share your win!)",
            "Document what channel/post drove the sale",
            "Ask your first customer what other scripts they need",
            "Start building your second product based on that feedback",
            "Set your next goal: 10 sales in 30 days",
          ]},
        ],
      },
    ],
    completion: {
      title: "First Sale Complete",
      summary: "You've made your first Tebex sale. The hardest sale is the first one. Now you have proof of concept, a review, and momentum to keep building.",
    },
    nextAction: { label: "Back to Dashboard", href: "/dashboard" },
    related: [
      { title: "Tebex Store Setup", slug: "tebex-store-setup" },
      { title: "Script Pricing Guide", slug: "script-pricing-guide" },
    ],
  },
};

// ---------------------------------------------------------------------------
// Helpers for the index page
// ---------------------------------------------------------------------------

export type ResourcePathValue = "server_owner" | "developer";

export interface ResourceSummary {
  slug: string;
  title: string;
  emoji: string;
  path: ResourcePathValue;
  pathLabel: string;
  intro: string;
  duration?: string;
  difficulty?: string;
}

// Fixed display order: server creators first, then script creators.
// Within each path, original RESOURCES order is preserved.
const PATH_ORDER: ResourcePathValue[] = ["server_owner", "developer"];

export function getAllResources(): ResourceSummary[] {
  const out: ResourceSummary[] = [];
  for (const [slug, r] of Object.entries(RESOURCES)) {
    out.push({
      slug,
      title: r.title,
      emoji: r.emoji,
      path: r.path as ResourcePathValue,
      pathLabel: r.pathLabel,
      intro: r.intro,
      duration: r.duration,
      difficulty: r.difficulty,
    });
  }
  // Sort by path order, then by insertion order (already preserved by Object.entries)
  out.sort((a, b) => PATH_ORDER.indexOf(a.path) - PATH_ORDER.indexOf(b.path));
  return out;
}
