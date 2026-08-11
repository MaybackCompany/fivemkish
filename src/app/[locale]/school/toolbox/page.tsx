import type { Metadata } from "next";
import { ArrowUpRight, Link2 } from "lucide-react";
import { schoolMemberGate } from "../gate";
import { SchoolPaywall } from "@/components/access/school-paywall";
import { localePathPrefix } from "@/i18n/config";

export const metadata: Metadata = {
  title: "Toolbox · Resources & Links · FiveM School",
  description:
    "Every tool, doc, and resource worth bookmarking, sorted for server owners, developers, mappers, and content creators, with a note on what each one is actually for.",
};

// Gating reads the session cookie, so this route is request-time dynamic.
export const dynamic = "force-dynamic";

interface ToolItem {
  label: string;
  href: string;
  use: string;
}
interface ToolGroup {
  title: string;
  items: ToolItem[];
}
interface Audience {
  id: string;
  letter: string;
  title: string;
  blurb: string;
  groups: ToolGroup[];
}

// Curated from the FiveM School reference toolbox, extended with file-transfer
// utilities, a comprehensive VS Code extension set, and a Content & capture
// section (Rockstar Editor, greenscreen item-image tools, AI media).
const AUDIENCES: Audience[] = [
  {
    id: "server-owners",
    letter: "A",
    title: "Server owners",
    blurb: "Host it, run it, secure it, and make money. Everything you reach for that is not writing code.",
    groups: [
      {
        title: "FiveM School guides",
        items: [
          { label: "Quasar Store commands", href: "/school/guides/quasar-commands", use: "Every slash command across the Quasar Store scripts, grouped by resource, with what each does and its permission." },
        ],
      },
      {
        title: "Hosting & infrastructure",
        items: [
          { label: "Goodleaf", href: "/school/server/goodleaf-hosting", use: "FiveM-optimized hosting with pre-configured txAdmin and one-click setup. Quasar partner." },
          { label: "Zap-Hosting", href: "https://zap-hosting.com", use: "Budget, instant FiveM deployment. Beginner-friendly for a first server." },
          { label: "Hetzner", href: "https://hetzner.com", use: "Best price/performance in the EU. A dedicated box for 64+ slots once you grow." },
          { label: "OVHcloud", href: "https://ovhcloud.com", use: "Enterprise dedicated servers and anti-DDoS for high player counts." },
          { label: "HostHavoc", href: "https://hosthavoc.com", use: "Game-focused hosting with FiveM support and DDoS protection." },
          { label: "Avoro", href: "https://avoro.eu/en/gameserver/", use: "EU game-server host with container isolation and strong DDoS protection." },
          { label: "G-Portal", href: "https://www.g-portal.com/en/gameserver/fivem-server-hosting", use: "Fast one-click FiveM deployment, global locations, a beginner-friendly panel." },
          { label: "Nodecraft", href: "https://nodecraft.com/games/fivem-server-hosting", use: "Simple managed FiveM hosting with easy backups and a clean panel." },
          { label: "Shockbyte", href: "https://shockbyte.com/games/fivem-server-hosting", use: "Budget FiveM plans with global locations and 24/7 support." },
        ],
      },
      {
        title: "Run & manage",
        items: [
          { label: "txAdmin", href: "https://docs.fivem.net/docs/resources/txAdmin/", use: "The panel that ships in FXServer: deploy, monitor, auto-restart, and the built-in profiler." },
          { label: "FiveM artifacts", href: "https://runtime.fivem.net/artifacts/fivem/build_server_windows/master/", use: "The server builds. Use the Recommended channel; keep them fresh (see the artifact SOP lesson)." },
          { label: "Cfx.re Portal", href: "https://portal.cfx.re/", use: "Generate your free server license key. This replaced the old Keymaster." },
          { label: "MariaDB", href: "https://mariadb.org/download/", use: "The database engine your server stores everything in. Prefer it over MySQL." },
          { label: "HeidiSQL", href: "https://www.heidisql.com/download.php", use: "Free visual client to browse, edit, and back up your database. Use this, not phpMyAdmin." },
          { label: "DBeaver", href: "https://dbeaver.io/", use: "Free universal database client. A cross-platform alternative to HeidiSQL." },
          { label: "Pterodactyl", href: "https://pterodactyl.io/", use: "Open-source game-server panel for self-managed hosts. What many providers run under the hood." },
        ],
      },
      {
        title: "File transfer & utilities",
        items: [
          { label: "WinSCP", href: "https://winscp.net/eng/download.php", use: "SFTP/SCP client for moving server files to a VPS over a secure connection." },
          { label: "FileZilla", href: "https://filezilla-project.org/download.php?type=client", use: "Cross-platform FTP/SFTP client. The classic for uploading resources to a host." },
          { label: "7-Zip", href: "https://www.7-zip.org/", use: "Free archiver. Unpack the .7z / .zip / .rar that scripts and assets ship in." },
        ],
      },
      {
        title: "Security",
        items: [
          { label: "Server commands + ACE permissions", href: "https://docs.fivem.net/docs/server-manual/server-commands/", use: "Resource permissions (ACE), admin access, and the security-relevant server commands." },
          { label: "Backdoor awareness", href: "https://forum.cfx.re/", use: "Read before installing unknown scripts: known backdoor and obfuscation patterns." },
        ],
      },
      {
        title: "Monetization",
        items: [
          { label: "Tebex docs", href: "https://docs.tebex.io/", use: "Store setup, webhooks, in-game purchases, and integrations." },
          { label: "Tebex", href: "https://www.tebex.io/", use: "The monetization platform: storefront, payments, and payouts." },
        ],
      },
    ],
  },
  {
    id: "developers",
    letter: "B",
    title: "Developers",
    blurb: "Write, debug, and ship scripts. Docs, libraries, the tools you install, and the repos worth reading.",
    groups: [
      {
        title: "FiveM School guides",
        items: [
          { label: "QBCore beginner's guide", href: "/school/guides/qbcore-guide", use: "How qb-core itself works: players, money, jobs, commands, callbacks, and the client vs server split. For anyone new to QBCore." },
          { label: "QBCore jobs guide", href: "/school/guides/qbcore-jobs-guide", use: "How jobs are defined in QBCore.Shared.Jobs, how to add or edit them, and the full current job and grade list." },
        ],
      },
      {
        title: "Official references",
        items: [
          { label: "FiveM docs", href: "https://docs.fivem.net/", use: "The source of truth for scripting, server, and networking." },
          { label: "Scripting manual", href: "https://docs.fivem.net/docs/scripting-manual/introduction/", use: "Resource lifecycle, runtimes, performance, and security patterns." },
          { label: "Native reference", href: "https://docs.fivem.net/natives/", use: "Every GTA V / FiveM function, with the CLIENT/SERVER badge." },
          { label: "cfxnatives.dev", href: "https://cfxnatives.dev/", use: "Faster, searchable native index (community, not official Cfx.re)." },
          { label: "Events reference", href: "https://docs.fivem.net/docs/scripting-reference/events/", use: "Built-in events like playerConnecting and resourceStarted." },
          { label: "Lua 5.4 manual", href: "https://www.lua.org/manual/5.4/", use: "The language under every script. FiveM runs Lua 5.4." },
          { label: "MDN Web Docs", href: "https://developer.mozilla.org/", use: "HTML/CSS/JS reference for building NUI interfaces." },
          { label: "Cfx.re forum", href: "https://forum.cfx.re/", use: "Releases, support threads, and the community knowledge base." },
          { label: "FiveM on GitHub", href: "https://github.com/citizenfx/fivem", use: "The FiveM source. Read how natives and the runtime actually work." },
          { label: "Scripting reference", href: "https://docs.fivem.net/docs/scripting-reference/", use: "Events, convars, the function reference, and runtime APIs." },
          { label: "Lua-users wiki", href: "http://lua-users.org/wiki/", use: "Community Lua patterns, idioms, and gotchas beyond the manual." },
        ],
      },
      {
        title: "Frameworks & libraries",
        items: [
          { label: "Qbox docs", href: "https://docs.qbox.re/", use: "The actively maintained, ox-native QBCore successor. Start here for new builds." },
          { label: "qbx_core (GitHub)", href: "https://github.com/Qbox-project/qbx_core", use: "Read the architecture: how a modern core is structured." },
          { label: "QBCore", href: "https://github.com/qbcore-framework", use: "The largest legacy ecosystem. Study its resources for patterns." },
          { label: "ESX docs", href: "https://docs.esx-framework.org/", use: "The largest script catalog, strong in the EU. Actively maintained." },
          { label: "Overextended docs", href: "https://overextended.dev/", use: "ox_lib, ox_inventory, ox_target, oxmysql: the 2026 standard libraries." },
          { label: "ox_lib (GitHub)", href: "https://github.com/overextended/ox_lib", use: "Reference implementation of modern FiveM utility patterns." },
        ],
      },
      {
        title: "NUI frameworks",
        items: [
          { label: "React NUI boilerplate", href: "https://github.com/project-error/fivem-react-boilerplate-lua", use: "Battle-tested React + Lua NUI boilerplate from project-error." },
          { label: "fivem-ui-lib (Jax)", href: "https://github.com/Jax-Danger/fivem-ui-lib", use: "Simplifies NUI to Lua messaging with .send() and .on()." },
        ],
      },
      {
        title: "Editor & tooling",
        items: [
          { label: "VS Code", href: "https://code.visualstudio.com/", use: "The editor. Pair with the Lua + Cfx Lua extensions (see the VS Code lesson)." },
          { label: "vehicleDebug", href: "https://github.com/kerminal/vehicleDebug", use: "Tweak vehicle handling live in-game." },
          { label: "Postman", href: "https://www.postman.com/", use: "Test webhooks and HTTP APIs your scripts call, outside the game." },
          { label: "Notepad++", href: "https://notepad-plus-plus.org/", use: "Lightweight editor for quick .cfg / .lua / .sql edits on Windows." },
        ],
      },
      {
        title: "VS Code extensions",
        items: [
          { label: "Lua (sumneko)", href: "https://marketplace.visualstudio.com/items?itemName=sumneko.lua", use: "Autocomplete and live error checking for Lua. The one extension you must install." },
          { label: "Cfx Lua IntelliSense", href: "https://marketplace.visualstudio.com/items?itemName=overextended.cfxlua-vscode", use: "Adds FiveM native definitions to the Lua language server." },
          { label: "ESLint", href: "https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint", use: "Catch JS/TS mistakes inline while writing NUI code." },
          { label: "Prettier", href: "https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode", use: "Auto-format JS/TS/CSS on save so the team's NUI code stays consistent." },
          { label: "Error Lens", href: "https://marketplace.visualstudio.com/items?itemName=usernamehw.errorlens", use: "Shows the error message right on the line, not just in the gutter." },
          { label: "GitLens", href: "https://marketplace.visualstudio.com/items?itemName=eamodio.gitlens", use: "Blame, history, and who-changed-what on every line." },
          { label: "Path Intellisense", href: "https://marketplace.visualstudio.com/items?itemName=christian-kohler.path-intellisense", use: "Autocompletes file paths in require() and fxmanifest globs." },
          { label: "indent-rainbow", href: "https://marketplace.visualstudio.com/items?itemName=oderwat.indent-rainbow", use: "Colors indentation so deeply nested Lua tables stay readable." },
          { label: "Material Icon Theme", href: "https://marketplace.visualstudio.com/items?itemName=PKief.material-icon-theme", use: "File-type icons that make a resource folder easier to scan." },
          { label: "TODO Highlight", href: "https://marketplace.visualstudio.com/items?itemName=wayou.vscode-todo-highlight", use: "Highlights TODO / FIXME so you never lose a note in a script." },
          { label: "Better Comments", href: "https://marketplace.visualstudio.com/items?itemName=aaron-bond.better-comments", use: "Color-codes comment types (alerts, queries, TODOs) for clearer code." },
          { label: "REST Client", href: "https://marketplace.visualstudio.com/items?itemName=humao.rest-client", use: "Fire HTTP requests from a .http file to test webhooks and APIs." },
          { label: "Docker", href: "https://marketplace.visualstudio.com/items?itemName=ms-azuretools.vscode-docker", use: "Manage containers if you run MariaDB or the server in Docker." },
        ],
      },
      {
        title: "Study these repos",
        items: [
          { label: "QuasarUni UI/UX course", href: "https://github.com/PhyreDevelopment/QuasarUni-UI-UX-Course", use: "RED's UI/UX course materials, all sessions." },
          { label: "ox_inventory", href: "https://github.com/overextended/ox_inventory", use: "Read a large, well-structured production resource end to end." },
        ],
      },
      {
        title: "AI dev tools",
        items: [
          { label: "Claude", href: "https://claude.ai", use: "Lua/JS/SQL debugging, script planning, config analysis, F8 error explanation." },
          { label: "GitHub Copilot", href: "https://github.com/features/copilot", use: "In-editor Lua/JS autocomplete and boilerplate." },
        ],
      },
    ],
  },
  {
    id: "mappers",
    letter: "C",
    title: "Mappers",
    blurb: "Build custom interiors and map mods. Tools only here; pair them with the MLO and map optimization lesson.",
    groups: [
      {
        title: "Mapping toolchain",
        items: [
          { label: "Blender", href: "https://www.blender.org/", use: "The free 3D editor where you model and assemble maps." },
          { label: "Sollumz", href: "https://github.com/Sollumz/Sollumz", use: "Blender addon to create and export GTA V maps (.ymap, .ytyp, .ydr)." },
          { label: "CodeWalker", href: "https://github.com/dexyfex/CodeWalker", use: "The premier 3D map viewer and editor for GTA V. Place props and check collisions." },
          { label: "OpenIV", href: "https://openiv.com/", use: "Browse and extract original GTA V files to reference or reuse." },
        ],
      },
    ],
  },
  {
    id: "content-capture",
    letter: "D",
    title: "Content & capture",
    blurb: "Record, screenshot, and produce. Trailers, item images, and the media that markets a server.",
    groups: [
      {
        title: "Recording & editing",
        items: [
          { label: "Rockstar Editor", href: "https://gta.fandom.com/wiki/Rockstar_Editor", use: "GTA V's built-in clip recorder and director mode. Capture cinematic shots for server trailers." },
          { label: "OBS Studio", href: "https://obsproject.com/", use: "Free recorder and streamer. The standard for capturing gameplay footage." },
          { label: "DaVinci Resolve", href: "https://www.blackmagicdesign.com/products/davinciresolve", use: "Pro-grade free video editor to cut trailers and promo clips." },
        ],
      },
      {
        title: "Item images & greenscreen",
        items: [
          { label: "screenshot-basic (Cfx)", href: "https://github.com/citizenfx/screenshot-basic", use: "Official Cfx resource to capture in-game screenshots. The base for image workflows." },
          { label: "fivem-greenscreener", href: "https://github.com/Bentix-cs/fivem-greenscreener", use: "Auto-screenshots every clothing, prop, and vehicle on green for ox_inventory item icons." },
        ],
      },
      {
        title: "AI media",
        items: [
          { label: "ElevenLabs", href: "https://elevenlabs.io", use: "AI voiceovers for trailers, NPC dialogue, and radio stations." },
          { label: "Higgsfield AI", href: "https://higgsfield.ai", use: "Generate server trailers and short clips for marketing." },
        ],
      },
    ],
  },
];

function faviconFor(href: string): string | null {
  try {
    return `https://www.google.com/s2/favicons?domain=${new URL(href).hostname}&sz=64`;
  } catch {
    // Internal (/school/...) links have no hostname — fall back to a lucide glyph.
    return null;
  }
}

function ToolCard({ item }: { item: ToolItem }) {
  const favicon = faviconFor(item.href);
  const external = /^https?:/.test(item.href);
  return (
    <li style={{ margin: 0 }}>
      <a
        href={item.href}
        target={external ? "_blank" : undefined}
        rel={external ? "noopener noreferrer" : undefined}
        style={{
          display: "block",
          border: "1px solid var(--hairline)",
          borderRadius: 10,
          padding: "12px 14px",
          background: "var(--surface)",
          textDecoration: "none",
          height: "100%",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {favicon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={favicon}
              alt=""
              width={18}
              height={18}
              loading="lazy"
              style={{ flex: "none", borderRadius: 4, display: "block", background: "var(--surface-2)" }}
            />
          ) : (
            <Link2 size={16} style={{ flex: "none", color: "var(--muted)" }} aria-hidden="true" />
          )}
          <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600, color: "var(--fg)", fontFamily: "var(--font-head)", fontSize: 14.5, minWidth: 0 }}>
            {item.label}
            <ArrowUpRight size={13} style={{ color: "var(--muted)", flex: "none" }} aria-hidden="true" />
          </span>
        </span>
        <span style={{ display: "block", fontSize: 13, color: "var(--muted)", lineHeight: 1.5, marginTop: 5 }}>{item.use}</span>
      </a>
    </li>
  );
}

export default async function ToolboxPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const gate = await schoolMemberGate(locale, `${localePathPrefix(locale)}/school/toolbox`);
  if (!gate.member) {
    return <SchoolPaywall locale={locale} section="The Toolbox" />;
  }

  return (
    <div className="fqs">
      <main className="wrap" style={{ paddingTop: 56, paddingBottom: 80 }}>
        <div style={{ maxWidth: 720 }}>
          <div className="eyebrow" style={{ marginBottom: 14 }}>
            TOOLBOX · RESOURCES & LINKS
          </div>
          <h1 className="fqs-h" style={{ fontSize: "clamp(30px, 4.5vw, 44px)" }}>
            Every tool worth bookmarking, and what it&apos;s for.
          </h1>
          <p style={{ fontSize: 17, color: "var(--fg-2)", margin: "16px 0 0" }}>
            Sorted for how you actually work: running a server, writing scripts, building maps, or making content.
            Each link has a one-line note on what it does so you are not guessing.
          </p>
        </div>

        {AUDIENCES.map((aud) => (
          <section key={aud.id} id={aud.id} style={{ marginTop: 48 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span
                aria-hidden="true"
                style={{
                  fontFamily: "var(--font-head)",
                  fontSize: 14,
                  fontWeight: 700,
                  color: "var(--accent-strong)",
                  border: "1px solid var(--hairline)",
                  background: "var(--surface-2)",
                  borderRadius: 9,
                  width: 36,
                  height: 36,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flex: "none",
                }}
              >
                {aud.letter}
              </span>
              <div>
                <h2 className="fqs-h" style={{ fontSize: 24, color: "var(--fg)" }}>
                  {aud.title}
                </h2>
                <p style={{ fontSize: 14.5, color: "var(--muted)", margin: "2px 0 0", maxWidth: "70ch" }}>{aud.blurb}</p>
              </div>
            </div>

            {aud.groups.map((g) => (
              <div key={g.title} style={{ marginTop: 24 }}>
                <div className="eyebrow" style={{ marginBottom: 12 }}>
                  {g.title}
                </div>
                <ul
                  style={{
                    listStyle: "none",
                    padding: 0,
                    margin: 0,
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
                    gap: 10,
                  }}
                >
                  {g.items.map((item) => (
                    <ToolCard key={item.href + item.label} item={item} />
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </main>
    </div>
  );
}

