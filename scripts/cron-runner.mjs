// Self-hosted cron runner (pm2 app "fmc-cron"). The host is pm2 + cloudflared,
// NOT Vercel, so vercel.json crons never fire. This process pings the internal
// cron endpoints on a schedule with the CRON_SECRET bearer.
//
// Enabled jobs include the revenue/lifecycle endpoints below plus a daily
// public SEO integrity crawl. SEO failures are logged and forwarded to the
// configured operations webhook.
import { readFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readProductionEnv() {
  try {
    const env = readFileSync(path.join(ROOT, ".env.production"), "utf8");
    return Object.fromEntries(
      env
        .split(/\r?\n/)
        .map((line) => line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/))
        .filter(Boolean)
        .map((match) => [
          match[1],
          match[2].trim().replace(/^["']|["']$/g, ""),
        ]),
    );
  } catch {
    return {};
  }
}

const PRODUCTION_ENV = readProductionEnv();
const BASE =
  process.env.CRON_BASE ||
  PRODUCTION_ENV.CRON_BASE ||
  "http://127.0.0.1:3001";
const SECRET = process.env.CRON_SECRET || PRODUCTION_ENV.CRON_SECRET || "";
const OPS_WEBHOOK_URL =
  process.env.DISCORD_OPS_WEBHOOK_URL ||
  PRODUCTION_ENV.DISCORD_OPS_WEBHOOK_URL ||
  "";
const HOUR = 60 * 60 * 1000;

// Each job: hourly (everyHours) or daily at a local hour (dailyAtHour). All
// endpoints dedup (EmailLog) or are idempotent, so re-running is safe.
const JOBS = [
  { path: "/api/cron/abandoned-cart", everyHours: 1, enabled: true }, // resume emails (deduped by emailsSent)
  { path: "/api/cron/event-reminders", everyHours: 1, enabled: true }, // future events only, EmailLog-deduped
  { path: "/api/cron/publish-scheduled-blog", everyHours: 1, enabled: true }, // promote due drafts transactionally
  { path: "/api/cron/check-triggers", dailyAtHour: 0, enabled: true }, // Day-1 activation email, deduped per user
  { path: "/api/cron/health-score", dailyAtHour: 3, enabled: true }, // internal recalc, no outbound
  { path: "/api/cron/refresh-discord-roles", dailyAtHour: 4, enabled: true }, // nightly role re-pull, idempotent
  { path: "/api/cron/soro-rss-sync", dailyAtHour: 5, enabled: true }, // pull Soro RSS -> Blog OS drafts, deduped by slug
];

const SCRIPT_JOBS = [
  {
    name: "seo-health",
    script: "scripts/check-seo-urls.mjs",
    args: ["https://fivemcoach.com"],
    dailyAtHour: 2,
    enabled: true,
  },
];

async function notifyOps(message) {
  if (!OPS_WEBHOOK_URL) return;
  try {
    const res = await fetch(OPS_WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: message.slice(0, 1900) }),
    });
    if (!res.ok) console.error(`[cron] ops webhook -> ${res.status}`);
  } catch (error) {
    console.error(`[cron] ops webhook -> ERR ${error?.message ?? error}`);
  }
}

async function ping(p) {
  const started = new Date().toISOString();
  try {
    const res = await fetch(`${BASE}${p}`, {
      headers: { Authorization: `Bearer ${SECRET}` },
    });
    const body = (await res.text()).slice(0, 200);
    const summary = `[cron] ${started} ${p} -> ${res.status} ${body}`;
    if (!res.ok) {
      console.error(summary);
      await notifyOps(`Scheduled job failed\n\`\`\`\n${summary}\n\`\`\``);
      return;
    }
    console.log(summary);
  } catch (e) {
    const summary = `[cron] ${started} ${p} -> ERR ${e?.message ?? e}`;
    console.error(summary);
    await notifyOps(`Scheduled job failed\n\`\`\`\n${summary}\n\`\`\``);
  }
}

function runScript(job) {
  const started = new Date().toISOString();
  execFile(
    process.execPath,
    [path.join(ROOT, job.script), ...job.args],
    { cwd: ROOT, timeout: 10 * 60 * 1000, maxBuffer: 2 * 1024 * 1024 },
    (error, stdout, stderr) => {
      const output = `${stdout}\n${stderr}`.trim();
      if (!error) {
        console.log(`[cron] ${started} ${job.name} -> 0 ${output.slice(-1000)}`);
        return;
      }
      const summary = `[cron] ${started} ${job.name} -> ERR ${error.message}\n${output.slice(-1200)}`;
      console.error(summary);
      void notifyOps(`SEO health check failed\n\`\`\`\n${summary}\n\`\`\``);
    },
  );
}

let lastDailyHour = -1;

function tick() {
  const hour = new Date().getHours();
  for (const job of JOBS) {
    if (!job.enabled) continue;
    if (job.everyHours) {
      ping(job.path);
    } else if (job.dailyAtHour != null && hour === job.dailyAtHour && lastDailyHour !== hour) {
      ping(job.path);
    }
  }
  for (const job of SCRIPT_JOBS) {
    if (!job.enabled) continue;
    if (job.dailyAtHour != null && hour === job.dailyAtHour && lastDailyHour !== hour) {
      runScript(job);
    }
  }
  lastDailyHour = hour;
}

if (!SECRET) {
  console.error("[cron] CRON_SECRET not found in .env.production; refusing to start");
  process.exit(1);
}
console.log(`[cron] fmc-cron started; base=${BASE}; SEO health daily at 02:00`);
tick();
setInterval(tick, HOUR);
