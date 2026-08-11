// Developer track — building your own FiveM resources. Consumed via courses.ts.

import type { LessonContent } from "./types.js";

export const FIVEM_SCRIPTING_LESSONS: LessonContent[] = [
  {
    title: "Anatomy of a FiveM Resource",
    position: 0,
    contentType: "text",
    blocks: [
      { id: "scr1-h1", type: "heading", data: { text: "What a resource actually is" } },
      {
        id: "scr1-intro",
        type: "text",
        data: {
          content:
            "<p>Everything that runs on a FiveM server — a HUD, a job, an inventory — is a <strong>resource</strong>: a folder the server <code>ensure</code>s at boot. A resource is defined by one required file, <code>fxmanifest.lua</code>, which tells the server what scripts to load and where they run.</p>",
        },
      },
      { id: "scr1-h2", type: "heading", data: { text: "fxmanifest.lua" } },
      {
        id: "scr1-manifest",
        type: "code",
        data: {
          language: "lua",
          filename: "resources/[local]/hello/fxmanifest.lua",
          code:
            "fx_version 'cerulean'\ngame 'gta5'\n\nauthor 'You'\ndescription 'My first resource'\nversion '1.0.0'\n\n-- runs on every connected player (the game client)\nclient_script 'client.lua'\n\n-- runs once, on the server\nserver_script 'server.lua'\n\n-- loaded on BOTH sides (constants, config)\nshared_script 'config.lua'",
        },
      },
      {
        id: "scr1-explain",
        type: "text",
        data: {
          content:
            "<p><code>fx_version</code> and <code>game</code> are required. The three script lines decide the <em>realm</em> each file runs in — this client/server split is the single most important idea in FiveM development, and the next lesson is all about it.</p>",
        },
      },
      { id: "scr1-h3", type: "heading", data: { text: "The resource lifecycle" } },
      {
        id: "scr1-life",
        type: "text",
        data: {
          content:
            "<p>From the server console you control resources live:</p><ul><li><code>ensure hello</code> — start it (or restart if already running)</li><li><code>restart hello</code> — reload after a code change</li><li><code>stop hello</code> — shut it down</li></ul><p>During development, <code>restart</code> after every edit — there's no hot reload.</p>",
        },
      },
      {
        id: "scr1-sop",
        type: "callout",
        data: {
          style: "sop",
          title: "Build your first resource — checklist",
          content:
            "<ul><li>Make a folder under <code>resources/[local]/hello</code></li><li>Add <code>fxmanifest.lua</code> with a <code>client_script</code></li><li>In <code>client.lua</code>: <code>print('hello from the client')</code></li><li>Add <code>ensure hello</code> to <code>server.cfg</code></li><li>Restart the server and watch for your line in the client console (F8)</li></ul>",
        },
      },
    ],
  },
  {
    title: "Client, Server & Events",
    position: 1,
    contentType: "text",
    blocks: [
      { id: "scr2-h1", type: "heading", data: { text: "Two realms, one trust boundary" } },
      {
        id: "scr2-intro",
        type: "text",
        data: {
          content:
            "<p>Client scripts run on each player's machine — fast, but <strong>fully under the player's control</strong>. Server scripts run on your machine — authoritative and trusted. The cardinal rule: <strong>never trust the client</strong>. Money, items, and permissions are decided on the server, always.</p>",
        },
      },
      { id: "scr2-h2", type: "heading", data: { text: "Talking across the boundary" } },
      {
        id: "scr2-events",
        type: "code",
        data: {
          language: "lua",
          filename: "client.lua",
          code:
            "-- ask the server to give the player a reward\nRegisterCommand('reward', function()\n  TriggerServerEvent('shop:buy', 'medkit')\nend)\n\n-- listen for the server's reply\nRegisterNetEvent('shop:bought', function(item)\n  print('server granted: ' .. item)\nend)",
        },
      },
      {
        id: "scr2-server",
        type: "code",
        data: {
          language: "lua",
          filename: "server.lua",
          code:
            "RegisterNetEvent('shop:buy', function(item)\n  local src = source -- the player who fired the event\n  -- VALIDATE on the server: price, funds, item exists...\n  if item ~= 'medkit' then return end\n  -- ...deduct money, give item, then tell the client\n  TriggerClientEvent('shop:bought', src, item)\nend)",
        },
      },
      {
        id: "scr2-explain",
        type: "text",
        data: {
          content:
            "<p><code>TriggerServerEvent</code> goes client → server; <code>TriggerClientEvent</code> goes server → client (the second arg is the target player's <code>source</code>). Any event a client can fire, a cheater can fire too — so the server handler re-checks <em>everything</em> before acting.</p>",
        },
      },
      {
        id: "scr2-warn",
        type: "callout",
        data: {
          style: "warning",
          title: "The #1 beginner exploit",
          content:
            "<p>Deciding price or rewards on the client and just telling the server “give me the item” is how servers get drained. The client may <em>request</em>; the server <em>decides</em>.</p>",
        },
      },
    ],
  },
  {
    title: "Your First NUI",
    position: 2,
    contentType: "text",
    blocks: [
      { id: "scr3-h1", type: "heading", data: { text: "NUI = a browser inside the game" } },
      {
        id: "scr3-intro",
        type: "text",
        data: {
          content:
            "<p>FiveM UIs are plain web pages (HTML/CSS/JS) rendered on top of the game — this is <strong>NUI</strong>. You message between Lua and the page in both directions: Lua → page with <code>SendNUIMessage</code>, page → Lua with a <code>fetch</code> to an <code>https://resource/...</code> callback.</p>",
        },
      },
      {
        id: "scr3-manifest",
        type: "code",
        data: {
          language: "lua",
          filename: "fxmanifest.lua (add the UI page)",
          code:
            "ui_page 'html/index.html'\n\nfiles {\n  'html/index.html',\n  'html/app.js',\n  'html/style.css',\n}",
        },
      },
      { id: "scr3-h2", type: "heading", data: { text: "Show the UI from Lua" } },
      {
        id: "scr3-lua",
        type: "code",
        data: {
          language: "lua",
          filename: "client.lua",
          code:
            "RegisterCommand('menu', function()\n  SetNuiFocus(true, true)            -- give the cursor to the page\n  SendNUIMessage({ action = 'open' }) -- tell the page to show\nend)\n\n-- the page calls this back to close itself\nRegisterNUICallback('close', function(_, cb)\n  SetNuiFocus(false, false)\n  cb('ok')\nend)",
        },
      },
      { id: "scr3-h3", type: "heading", data: { text: "Receive and reply in the page" } },
      {
        id: "scr3-js",
        type: "code",
        data: {
          language: "javascript",
          filename: "html/app.js",
          code:
            "window.addEventListener('message', (e) => {\n  if (e.data.action === 'open') document.body.classList.add('show');\n});\n\ndocument.querySelector('#close').addEventListener('click', () => {\n  document.body.classList.remove('show');\n  // GetParentResourceName() is injected by FiveM at runtime\n  fetch(`https://${GetParentResourceName()}/close`, {\n    method: 'POST', body: '{}',\n  });\n});",
        },
      },
      {
        id: "scr3-sop",
        type: "callout",
        data: {
          style: "sop",
          title: "Ship a working menu — checklist",
          content:
            "<ul><li>Add <code>ui_page</code> + <code>files</code> to the manifest</li><li><code>/menu</code> opens the page and frees the cursor</li><li>A close button posts to the <code>close</code> callback and returns focus to the game</li><li>Keep gameplay logic server-side — NUI is presentation only</li></ul>",
        },
      },
    ],
  },
];

