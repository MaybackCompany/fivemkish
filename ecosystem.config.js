// PM2 process config for the canonical self-hosted FiveMCoach deployment.
// Runs the selected release root in fork mode behind the configured Cloudflare
// tunnel. Node loads the checkout's .env.production explicitly, while the
// selected build supplies its serialized Next runtime config.
//
// The active build is runtime state, not source state. scripts/deploy.sh writes
// the ignored `.deploy/live-build` pointer and then asks PM2 to re-evaluate this
// file. A missing pointer is supported only for migration: the newest complete
// rotated build is selected. An invalid/stale pointer fails closed.
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");
const { inspectCompleteBuild, isCompleteBuildDir } = require("./scripts/lib/build-contract.js");

const statePointer = path.join(__dirname, ".deploy", "live-build");

function isCompleteBuild(name) {
  return isCompleteBuildDir(__dirname, name);
}

function resolveLiveBuild() {
  if (fs.existsSync(statePointer)) {
    const selected = fs.readFileSync(statePointer, "utf8").trim();
    if (!isCompleteBuild(selected)) {
      throw new Error(`Invalid or incomplete deployment pointer in ${statePointer}`);
    }
    return selected;
  }

  const fallback = fs
    .readdirSync(__dirname)
    .filter((name) => isCompleteBuild(name))
    .sort((a, b) => Number(b.slice(11)) - Number(a.slice(11)))[0];

  if (!fallback) {
    throw new Error("No complete .next-build<N> deployment is available");
  }
  return fallback;
}

const liveBuild = resolveLiveBuild();
const liveReleaseRoot = path.join(liveBuild, "release");
const { runtimeConfig } = inspectCompleteBuild(__dirname, liveBuild);
const standaloneConfig = JSON.stringify({
  ...runtimeConfig,
  distDir: ".next",
  distDirRoot: ".next",
});

module.exports = {
  apps: [
    {
      name: "fivemcoach",
      script: "node_modules/next/dist/bin/next",
      args: `start ${liveReleaseRoot} -p 3001`,
      interpreter: "node",
      node_args: "--env-file=.env.production",
      cwd: __dirname,
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      // Resilience: a process that stays up >=20s is "healthy" and resets the
      // restart counter, so rare transient crashes (DB optimistic-lock 1020,
      // Discord 429) can't accumulate to pm2's limit and leave the app STOPPED
      // (which is what caused the 502 — tunnel up, no upstream). Backoff between
      // restarts avoids a hot loop; the cap is high enough to ride out a blip.
      min_uptime: 20000,
      max_restarts: 100,
      restart_delay: 4000,
      max_memory_restart: "1200M",
      env: {
        NODE_ENV: "production",
        __NEXT_PRIVATE_STANDALONE_CONFIG: standaloneConfig,
      }
    },
    {
      // Internal cron scheduler — pings /api/cron/* with CRON_SECRET. Needed
      // because the host is pm2 + cloudflared, so vercel.json crons never run.
      name: "fmc-cron",
      script: path.join(liveReleaseRoot, "scripts", "cron-runner.mjs"),
      interpreter: "node",
      node_args: "--env-file=.env.production",
      cwd: __dirname,
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      min_uptime: 20000,
      max_restarts: 100,
      restart_delay: 10000,
      env: { NODE_ENV: "production", QA_DIST_DIR: ".." }
    }
  ]
};
