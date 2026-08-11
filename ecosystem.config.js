// PM2 process config for FiveM Coach production (native pm2, Windows).
// Runs `next start -p 3001` in fork mode. Next.js loads .env.production at
// runtime because NODE_ENV=production. Keep OLD app (quasar-academy:3002)
// untouched for rollback. Do NOT touch quasar-university.
module.exports = {
  apps: [
    {
      name: "fivemcoach",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3001",
      interpreter: "node",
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
        // Live build dir. Deploys build to a fresh dir and flip this, since
        // Windows keeps the in-use .next locked (AV/indexer) and it can't be
        // renamed/removed while served. next.config reads NEXT_DIST_DIR.
        NEXT_DIST_DIR: ".next-build477"
      }
    },
    {
      // Internal cron scheduler — pings /api/cron/* with CRON_SECRET. Needed
      // because the host is pm2 + cloudflared, so vercel.json crons never run.
      name: "fmc-cron",
      script: "scripts/cron-runner.mjs",
      interpreter: "node",
      cwd: __dirname,
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      min_uptime: 20000,
      max_restarts: 100,
      restart_delay: 10000,
      env: { NODE_ENV: "production" }
    }
  ]
};

