#!/usr/bin/env node
// Permanent-redirect server for retired legacy domains (2026-08-10).
//
// quasaracademy.dev's cloudflared ingress points at localhost:3002, where the
// retired quasar-next app used to run. When that process died (pm2 flush,
// 2026-07-13 and again by 2026-08-10) the domain served 502 while STILL
// ranking for "fivem coaching" — burning link equity a redirect would
// transfer. The fivemcoach proxy already 301s these hosts when requests reach
// it (src/proxy.ts host consolidation); this server exists only so the :3002
// ingress has something answering that says the same thing.
//
// Deliberately dependency-free and tiny (~30MB RSS) — this box is the prod
// VPS and RAM is the scarce resource. pm2: `pm2 start
// scripts/legacy-redirect-server.mjs --name legacy-redirect && pm2 save`.
import http from "node:http";

const PORT = Number(process.env.LEGACY_REDIRECT_PORT ?? 3002);
const CANONICAL = "https://fivemcoach.com";

const server = http.createServer((req, res) => {
  let path = (req.url ?? "/").split(/[?#]/)[0] || "/";
  const query = (req.url ?? "").includes("?")
    ? "?" + (req.url ?? "").split("?")[1]
    : "";
  // Retired /en prefix collapses too (localePrefix "as-needed", 2026-08-10) —
  // one hop, not a chain through fivemcoach.com/en/*.
  if (path === "/en") path = "/";
  else if (path.startsWith("/en/")) path = path.slice(3);

  res.statusCode = 301;
  res.setHeader("Location", `${CANONICAL}${path === "/" ? "/" : path}${query}`);
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.end();
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[legacy-redirect] 301 -> ${CANONICAL} listening on :${PORT}`);
});

