import Link from "next/link";
import {
  ZEROTRUST_LINK_REL,
  ZEROTRUST_PRODUCT_URL,
} from "@/lib/zerotrust";
import { KeyFact, PullQuote, KISHI_AUTHOR, type BlogPost } from "./_shared";

export const HOW_TO_MAKE_A_FIVEM_SERVER_2026_POST: BlogPost = {
  slug: "how-to-make-a-fivem-server-2026",
  heroImage: "/images/blog/how-to-make-a-fivem-server-2026.webp",
  title: "How to Make a FiveM Server in 2026 (Step-by-Step Guide)",
  description:
    "The exact order to build a FiveM server in 2026: hardware, hosting, FXServer, txAdmin, ESX or QBCore, port forwarding, and your first scripts.",
  excerpt:
    "Most new owners do not fail on complexity, they fail on sequence: downloading scripts before picking a framework, or writing server.cfg before generating a license key. This guide covers hardware, hosting, FXServer, txAdmin, framework choice, ports, and scripts in the order that actually works.",
  publishedAt: "2026-07-13",
  updatedAt: "2026-07-13",
  author: KISHI_AUTHOR,
  reviewedBy: KISHI_AUTHOR,
  tags: ["fivem-server-setup", "fxserver", "txadmin", "esx-vs-qbcore", "hosting"],
  category: "Guides",
  readingTime: 8,
  primaryQueryCluster: [
    "how to make a fivem server",
    "fivem server setup guide",
    "fivem server requirements",
  ],
  aiAnswerTarget:
    "Building a FiveM server in 2026 means working through a fixed sequence: confirm hardware and hosting, generate a free license key on the Cfx.re Portal, install FXServer, link txAdmin, choose ESX or QBCore, open the required ports, then add a starting script stack one resource at a time.",
  ctaType: "membership",
  relatedLinks: [
    { label: "How to start a FiveM server: the full guide", href: "/learn/how-to-start-a-fivem-server" },
    { label: "QBCore vs QBox vs ESX: which framework fits", href: "/blog/qbcore-vs-qbox-vs-esx-framework-fit" },
    { label: "FiveM server hardware requirements by player count", href: "/blog/fivem-server-hardware-requirements-by-player-count" },
    { label: "FiveM server.cfg performance checklist", href: "/blog/fivem-server-cfg-performance-checklist" },
  ],
  faq: [
    {
      q: "What do I need before I install anything?",
      a: "A machine or VPS that meets the hardware baseline (4 cores at 3.0 GHz or better, 16 GB RAM, 100 GB NVMe SSD), a Cfx.re account, and a free license key generated on the Cfx.re Portal at portal.cfx.re. Without the key, FXServer will refuse to start.",
    },
    {
      q: "Should I start with ESX or QBCore?",
      a: "For a first build, ESX Legacy has simpler configuration and the largest library of legacy scripts. QBCore is more modular and handles higher player counts more efficiently, but expects more setup time. Never run both frameworks on the same server.",
    },
    {
      q: "Which ports does a FiveM server actually need open?",
      a: "Port 30120 on both TCP and UDP handles all game traffic and must be open. Port 40120 TCP is only needed if you want to reach txAdmin from outside your local network.",
    },
  ],
  body: () => (
    <>
      <p>
        Setup has gotten more approachable over the years. txAdmin recipes automate
        framework installation, documented walkthroughs cover every platform, and
        hosting panels handle most of the infrastructure configuration. The problem
        is not complexity. Most new owners stall out because they do things in the
        wrong order, downloading scripts before picking a framework, or configuring
        a server.cfg before generating a license key. The result is hours of
        frustration and a server that never launches.
      </p>
      <p>
        <strong>Short answer:</strong> Building a FiveM server in 2026 means working
        through a fixed sequence. Confirm your hardware and hosting, generate a
        free license key on the Cfx.re Portal, install FXServer, link txAdmin, choose ESX or QBCore,
        open the required ports, then add a starting script stack one resource at a
        time. Hardware first, software second, framework third, then ports and
        scripts. Follow the order and you will not get stuck.
      </p>

      <h2>FiveM server requirements: what your machine needs before you install anything</h2>
      <p>
        Before you touch a single file, confirm that your machine can handle the
        load. For a server up to 32 players, the recommended baseline is 4 CPU
        cores running at 3.0 GHz or better, 16 GB of RAM, a 100 GB NVMe SSD, and 100
        Mbps upload bandwidth.
      </p>
      <KeyFact label="The spec detail most guides skip">
        FiveM cares more about single-thread CPU performance than raw core count.
        Because the server runtime is largely single-threaded, a 4-core CPU at 4.5
        GHz will generally outperform an 8-core running at 2.8 GHz in most FiveM
        workloads. Use clock speed, not core count, as your filter when comparing
        hosting spec sheets.
      </KeyFact>
      <p>
        On where to run your server, the choice comes down to two paths.
        Self-hosting on a home PC is free, but you will deal with a dynamic IP that
        changes after router reboots, upload limits on most residential
        connections, and zero uptime guarantee. A VPS or a FiveM-friendly host
        addresses all three problems, with entry-level plans starting around $9 to
        $11 per month depending on the provider and resource tier. For a first
        build, paid hosting is the faster and more stable path. Providers like
        ZAP-Hosting and Nodecraft are officially approved FiveM hosting partners;
        using unapproved providers may conflict with FiveM&apos;s Terms of Service,
        so check the official{" "}
        <a href="https://cfx.re" target="_blank" rel="noopener noreferrer">Cfx.re</a>
        {" "}partner documentation for the current list.
      </p>
      <p>
        Before installing anything, generate your FiveM license key. Visit the{" "}
        <a href="https://portal.cfx.re" target="_blank" rel="noopener noreferrer">Cfx.re Portal</a>,
        sign in with your Cfx.re account, open Servers, then Registration Keys,
        click &quot;Create new key,&quot; and give it a display name. No server
        IP is required, so you can generate the key before you have picked a
        host. Copy the key immediately. Without it, FXServer will refuse to
        start, and this is the step most beginners overlook until they are already
        deep into the install. The Portal replaced the old Keymaster site; if
        you last built a server in the Keymaster era, our{" "}
        <Link href="/blog/cfx-keymaster-portal-guide">Cfx.re Portal guide</Link>{" "}
        covers what changed and how to migrate an existing key.
      </p>

      <h2>FXServer installation</h2>
      <p>
        FXServer is the server runtime that powers every FiveM server. You download
        it from the official FiveM artifacts page, linked from{" "}
        <a href="https://fivem.net" target="_blank" rel="noopener noreferrer">fivem.net</a>,
        and your first decision is which build to grab. The artifacts page lists
        three channels: Recommended, Optional, and Latest. Always pick Recommended.
        The Latest build gets updates faster but can introduce instability; the
        Recommended build is tested and production-ready. Check the artifacts page
        directly for the current recommended build number, since it updates
        regularly.
      </p>
      <h3>Installation steps</h3>
      <p>
        On Windows, create two separate folders before you do anything else: one
        for the server binary (for example D:\FXServer\server) and one for the
        server data (D:\FXServer\server-data). Extract the artifact into the
        binary folder, then clone the cfx-server-data repository from{" "}
        <a href="https://github.com" target="_blank" rel="noopener noreferrer">GitHub</a>
        {" "}into the server-data folder. Keeping these two folders separate
        prevents confusion during updates, where you replace binary files without
        touching your resources or configuration.
      </p>
      <h3>Start command</h3>
      <p>
        To run the server, navigate to your server-data folder and execute:
        D:\FXServer\server\FXServer.exe +exec server.cfg. On Ubuntu, the process
        follows the same logic with different commands. Download the .tar.xz
        artifact using wget, extract it into /home/fivem/server, set execute
        permissions on the FXServer binary with chmod +x, and start the server
        pointing to your server.cfg. Linux hosting is the standard for production
        FiveM servers because most VPS providers run Ubuntu and the OS handles
        long-running game server processes more efficiently.
      </p>

      <h2>Linking txAdmin and configuring your server</h2>
      <p>
        txAdmin is not a separate tool you install. It comes bundled with FXServer
        and runs automatically when the server starts. When FXServer first
        launches, it prints a local URL (typically on port 40120) and a one-time
        PIN in the console. Open that URL in your browser, enter the PIN, and log
        in with your Cfx.re account to link and authorize the panel. If you are on
        a hosted panel, you may need to enable txAdmin in the startup or network
        settings tab and allocate the txAdmin port manually before it appears.
      </p>
      <p>
        Once linked, txAdmin walks you through a setup wizard. You will enter your
        server name, select a deployment recipe, and provide database credentials.
        The recipe options include CFX Default, ESX Legacy, and QBCore.{" "}
        <strong>Do not skip the recipe.</strong> It automates framework
        installation, database import, and basic resource configuration; skipping
        it means manually handling SQL imports and dependency wiring, which adds
        significant troubleshooting time for no real benefit, especially if you are
        new to the process.
      </p>
      <p>After the recipe runs, configure your server.cfg. Five settings matter immediately:</p>
      <ul>
        <li><strong>sv_hostname</strong>, the name players see in the server list</li>
        <li><strong>sv_licenseKey</strong>, must match the key you generated on the Cfx.re Portal</li>
        <li><strong>sv_maxclients</strong>, controls your player cap</li>
        <li><strong>sv_endpointprivacy true</strong>, hides your server IP from the public list</li>
        <li><strong>add_ace commands</strong>, defines your admin permissions</li>
      </ul>
      <p>
        Save the file and restart the server after making changes. Most
        server.cfg settings are not applied live by FiveM and require a full
        restart to take effect.
      </p>

      <h2>ESX or QBCore: picking your framework and installing it</h2>
      <p>
        Your framework is the engine that powers your economy, jobs, inventory,
        and player data. You must choose one before adding any roleplay scripts,
        because everything else is built on top of it. ESX has been around longer,
        carries a library of over 2,000 pre-made scripts, and has simpler
        configuration for beginners. It is the right choice for new server owners
        who want to launch fast and stay under 64 players. QBCore is more modular,
        ships with modern systems like a built-in inventory and phone, and handles
        128 or more players more efficiently, but it requires more setup time and a
        working understanding of Lua callbacks. For a full breakdown of the
        tradeoffs, see our{" "}
        <Link href="/blog/qbcore-vs-qbox-vs-esx-framework-fit">framework fit guide</Link>.
      </p>
      <p>
        For first-time builders, <strong>start with ESX Legacy.</strong> It has
        the largest support community, the most script compatibility, and the
        least configuration overhead. You can find it on the official ESX
        Framework{" "}
        <a href="https://github.com" target="_blank" rel="noopener noreferrer">GitHub</a>
        {" "}organization. Keep in mind that migrating between frameworks later
        takes one to two weeks of rebuild work, so make the call now and commit to
        it.
      </p>
      <p>
        Installing either framework follows the same sequence. Download the files
        from GitHub, place them in your resources directory, import the SQL file
        into your MySQL database, update the config file with your database
        credentials, and add the ensure line to server.cfg.{" "}
        <strong>One rule that cannot be broken:</strong> never run ESX and QBCore
        on the same server simultaneously. They conflict at the core level and
        will crash your server on startup.
      </p>

      <h2>Making your server visible: port forwarding and the server list</h2>
      <p>
        FiveM uses port 30120 on both TCP and UDP for all game traffic, player
        connections, resource downloads, and game data. Port 40120 on TCP is only
        needed if you want to access txAdmin from outside your local network. On
        Windows, open both ports using the netsh advfirewall command. On Linux, use
        UFW: ufw allow 30120/tcp and ufw allow 30120/udp, then reload. Skip these
        firewall rules and players on other machines will not be able to connect,
        even if the server appears to start correctly.
      </p>
      <p>
        For home hosting, you also need to configure port forwarding on your
        router. Log into the router admin panel, find the Port Forwarding or
        Virtual Servers section, and create a rule forwarding external port 30120
        on TCP and UDP to your server machine&apos;s local IP address.{" "}
        <strong>Before you do this, assign a static local IP or DHCP reservation
        to your server machine.</strong> If the machine&apos;s local IP changes
        after a router reboot, the forwarding rule silently breaks and players
        lose the ability to connect. After setting everything up, verify your
        server is public by searching for it in the FiveM{" "}
        <a href="https://servers.fivem.net" target="_blank" rel="noopener noreferrer">server browser</a>
        {" "}or running a port check on 30120.
      </p>

      <h2>Scripts, basic troubleshooting, and your next move</h2>
      <p>
        Before you open your server to players, you need a working core stack.
        Every new RP server needs proximity voice chat, an inventory system, an
        interaction system, a database layer, and an anticheat resource like our
        partner{" "}
        <a href={ZEROTRUST_PRODUCT_URL} target="_blank" rel={ZEROTRUST_LINK_REL}>ZeroTrust</a>{" "}
        for public servers. On top of those, you will want job scripts for police and EMS, a
        housing resource, and a HUD. Do not install everything at once.{" "}
        <strong>Add one resource at a time, restart the server, and check for
        console errors before adding the next one.</strong> Script conflicts crash
        fresh installs constantly, and adding resources one by one makes the
        culprit obvious.
      </p>
      <p>
        When something goes wrong, start with the console. Missing manifest errors
        almost always mean a typo in the ensure line in server.cfg or a missing
        fxmanifest.lua inside the resource folder. Connection failures usually
        point to a firewall rule that did not apply or sv_lan set to 1 in
        server.cfg. RAM crashes happen when your hosting plan is too small for the
        resource stack you have loaded. The license key error means the value in
        sv_licenseKey is wrong or no longer valid; regenerate the key on the
        Cfx.re Portal and paste the new value into server.cfg. For a deeper diagnostic pass once your server is live, see our
        guide on{" "}
        <Link href="/blog/how-to-troubleshoot-fivem-resource-conflicts">troubleshooting FiveM resource conflicts</Link>.
      </p>
      <PullQuote>
        Hardware and hosting come first because they define what is possible.
        The framework comes before scripts because scripts depend on it. Following
        the sequence is what separates a server that launches from one that sits
        half-built for weeks.
      </PullQuote>

      <h2>Build in order, not in circles</h2>
      <p>
        Now you know how to make a FiveM server from scratch: hosting decision,
        FXServer installation, txAdmin setup, framework selection, port
        configuration, and a starting script stack. If you want to skip the
        trial-and-error phase and build with a structured roadmap instead,{" "}
        <Link href="/learn-fivem">Learn FiveM: how to run and build a server</Link>
        {" "}maps out exactly what your server needs and in what order. Take what
        you have learned here, follow the sequence, and get your server online.
      </p>
    </>
  ),
};

