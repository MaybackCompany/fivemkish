#!/usr/bin/env node
/**
 * SEO URL integrity check — run against a built app (local port or live).
 *
 *   node scripts/check-seo-urls.mjs [baseUrl]   (default http://localhost:3001)
 *
 * Fails (exit 1) when:
 *  1. any sitemap.xml URL does not return 200 on the FIRST hop (a redirecting
 *     sitemap URL is a defect even when its target 200s — Google treats it as
 *     a wasted, non-canonical entry)
 *  2. any /blog/ URL in public/llms.txt does not return 200
 *  3. a garbage blog slug does not return 404 (soft-404 regression guard)
 *  4. a known legacy slug does not 301 directly to its 200 final owner
 *  5. retired non-legacy /en URLs do not 308 to their bare canonical twins
 *  6. the sitemap silently shrinks below known production floors
 *  7. explicit gone routes do not return 410 + noindex in old locale spaces
 *
 * Origin: docs/growth/KEYWORD-MARKET-RESEARCH-2026-07.md P0 (indexed legacy
 * slugs were dying on a streamed "Not found" shell served as HTTP 200).
 */

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { verifyRuntimeBuild } from "./lib/runtime-build.mjs";

const base = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const SITE_HOSTS = /^https?:\/\/(www\.)?fivemcoach\.com/;
const CANONICAL_ORIGIN = "https://fivemcoach.com";
function configuredFloor(name, fallback) {
  const value = Number(process.env[name] ?? fallback);
  return Number.isInteger(value) && value >= 0 ? value : fallback;
}

const SITEMAP_MIN_URLS = configuredFloor("SITEMAP_MIN_URLS", 48);
const SITEMAP_PREFIX_FLOORS = [
  ["blog", "/blog/", configuredFloor("SITEMAP_MIN_BLOG_URLS", 8)],
  ["audience", "/for/", configuredFloor("SITEMAP_MIN_AUDIENCE_URLS", 4)],
  ["plan", "/plans/", configuredFloor("SITEMAP_MIN_PLAN_URLS", 3)],
];
const RETIRED_EN_REDIRECTS = [
  ["/en", "/"],
  ["/en/plans/membership?x=1", "/plans/membership?x=1"],
  ["/en/server-xray", "/server-xray"],
];

// Paths that must 301 — derived directly from src/lib/legacy-redirects.ts so
// a new redirect row is gate-covered the moment it lands and a removed row
// fails here instead of silently dropping coverage. The source file is plain
// data (edge-safe, no imports), so a key-extraction parse is reliable.
function extractMap(source, exportName) {
  const block = source.split(`export const ${exportName}`)[1]?.split("};")[0];
  if (!block) throw new Error(`legacy-redirects.ts: export ${exportName} not found`);
  return [...block.matchAll(/"([^"]+)":\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]);
}

async function loadLegacy301() {
  const src = await readFile(
    path.join(process.cwd(), "src", "lib", "legacy-redirects.ts"),
    "utf8",
  );
  const localizedSources = (source, target) => [
    { source, target },
    { source: `/en${source}`, target },
    { source: `/es${source}`, target },
  ];
  const blogSlugs = extractMap(src, "LEGACY_BLOG_SLUGS").flatMap(([source, target]) =>
    localizedSources(`/blog/${source}`, `/blog/${target}`),
  );
  const pagePaths = extractMap(src, "LEGACY_PAGE_PATHS").flatMap(([source, target]) =>
    localizedSources(source, target),
  );
  return [...blogSlugs, ...pagePaths];
}

async function loadLegacyGone() {
  const src = await readFile(
    path.join(process.cwd(), "src", "lib", "legacy-redirects.ts"),
    "utf8",
  );
  const block = src.split("export const LEGACY_GONE_PATHS")[1]?.split("]);", 1)[0];
  if (!block) throw new Error("legacy-redirects.ts: LEGACY_GONE_PATHS not found");
  const exact = [...block.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  const prefixBlock = src
    .split("export const LEGACY_GONE_PREFIXES")[1]
    ?.split("];", 1)[0];
  if (!prefixBlock) throw new Error("legacy-redirects.ts: LEGACY_GONE_PREFIXES not found");
  const prefixProbes = [...prefixBlock.matchAll(/"([^"]+)"/g)].map(
    (match) => match[1] + "seo-check-retired",
  );
  return [...new Set([...exact, ...prefixProbes])].flatMap((source) => [
    source,
    "/en" + source,
    "/es" + source,
  ]);
}

const GARBAGE_404 = "/en/blog/zzz-seo-check-nonexistent-slug";

const failures = [];
let checked = 0;

async function status(
  url,
  {
    redirect = "manual",
    userAgent = "fivemcoach-seo-check/1.0",
    method = "GET",
  } = {},
) {
  const res = await fetch(url, {
    method,
    redirect,
    headers: { "user-agent": userAgent },
    signal: AbortSignal.timeout(20_000),
  });
  return res;
}

function toLocal(url) {
  // Rewrite production URLs onto the base under test.
  return url.replace(SITE_HOSTS, base);
}

async function expect200(url, label) {
  checked += 1;
  try {
    const res = await status(url, { redirect: "manual" });
    if (res.status !== 200) failures.push(`${label}: ${url} -> ${res.status} (want direct 200)`);
    await res.body?.cancel();
  } catch (err) {
    failures.push(`${label}: ${url} -> fetch failed (${err.message})`);
  }
}

async function expectDiscoverySurface(pathname, validate) {
  checked += 1;
  const response = await status(`${base}${pathname}`, { redirect: "manual" });
  if (response.status !== 200) {
    failures.push(`discovery: ${pathname} -> ${response.status} (want direct 200)`);
    await response.body?.cancel();
    return;
  }
  const body = await response.text();
  const error = validate(body, response.headers);
  if (error) failures.push(`discovery: ${pathname} ${error}`);
}

// Sitemap URLs must be 200 on the FIRST hop — a redirect means the sitemap
// advertises a non-canonical URL (e.g. a republished legacy slug the proxy
// 301s). redirect:"manual" so a 3xx surfaces instead of being followed.
async function expect200NoRedirect(url, label) {
  checked += 1;
  try {
    const res = await status(url, { redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location") ?? "?";
      failures.push(
        `${label}: ${url} -> ${res.status} redirect to ${loc} (sitemap URLs must be 200 without redirecting; drop or fix the entry)`,
      );
    } else if (res.status !== 200) {
      failures.push(`${label}: ${url} -> ${res.status} (want 200)`);
    }
    await res.body?.cancel();
  } catch (err) {
    failures.push(`${label}: ${url} -> fetch failed (${err.message})`);
  }
}

async function run() {
  const buildEvidence = await verifyRuntimeBuild(base);
  const releasePublicDir = path.join(process.cwd(), buildEvidence.releasePublicDir);
  console.log(
    `build proof: ${buildEvidence.buildId} ${buildEvidence.localManifestFingerprint} (${buildEvidence.distDir})`,
  );
  let sitemapUrls = [];
  let sitemapSummary = "unavailable";
  // 1. sitemap URLs
  const sitemapRes = await status(`${base}/sitemap.xml`, {
    redirect: "follow",
    method: "GET",
  });
  if (sitemapRes.status !== 200) {
    failures.push(`sitemap: ${base}/sitemap.xml -> ${sitemapRes.status}`);
  } else {
    const xml = await sitemapRes.text();
    const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    sitemapUrls = urls;
    const localeCounts = Object.fromEntries(
      ["es", "fr"].map((locale) => [
        locale,
        urls.filter((url) => url.startsWith(`${CANONICAL_ORIGIN}/${locale}`)).length,
      ]),
    );
    const prefixCounts = SITEMAP_PREFIX_FLOORS.map(([label, prefix, floor]) => ({
      label,
      floor,
      count: urls.filter((url) => new URL(url).pathname.startsWith(prefix)).length,
    }));
    sitemapSummary = [
      `total=${urls.length}`,
      ...Object.entries(localeCounts).map(([locale, count]) => `${locale}=${count}`),
      ...prefixCounts.map(({ label, count }) => `${label}=${count}`),
    ].join(", ");
    if (urls.length === 0) failures.push("sitemap: 0 <loc> entries parsed");
    if (urls.length < SITEMAP_MIN_URLS) {
      failures.push(
        `sitemap: ${urls.length} <loc> entries (floor ${SITEMAP_MIN_URLS}; possible source outage)`,
      );
    }
    const retired = urls.filter((url) => /^https:\/\/fivemcoach\.com\/en(?:\/|$)/.test(url));
    if (retired.length > 0) {
      failures.push(`sitemap: ${retired.length} retired /en URL(s) emitted`);
    }
    for (const locale of ["es", "fr"]) {
      const count = localeCounts[locale];
      if (count !== 0) {
        failures.push(`sitemap: ${count} incomplete ${locale} URL(s) emitted`);
      }
    }
    for (const { label, floor, count } of prefixCounts) {
      if (count < floor) {
        failures.push(
          `sitemap: ${count} ${label} URL(s) (floor ${floor}; source may be degraded)`,
        );
      }
    }
    // Batch to keep the run fast without hammering the server.
    const BATCH = 10;
    for (let i = 0; i < urls.length; i += BATCH) {
      await Promise.all(
        urls.slice(i, i + BATCH).map((u) => expect200NoRedirect(toLocal(u), "sitemap")),
      );
    }
  }

  // 2. the canonical homepage itself must be a direct 200 whose canonical and
  // English/x-default alternates all use the bare URL space.
  checked += 1;
  const home = await status(`${base}/`, { redirect: "manual", method: "GET" });
  if (home.status !== 200) {
    failures.push(`homepage: ${base}/ -> ${home.status} (want direct 200)`);
  } else {
    const html = await home.text();
    if (!html.includes(`<link rel="canonical" href="${CANONICAL_ORIGIN}"`)) {
      failures.push("homepage: canonical is not the bare production origin");
    }
    if (/rel="(?:canonical|alternate)"[^>]+href="https:\/\/fivemcoach\.com\/en(?:[\/?\"])/i.test(html)) {
      failures.push("homepage: canonical/hreflang advertises retired /en");
    }
    for (const hreflang of ["en-US", "x-default"]) {
      const pattern = new RegExp(
        `<link rel="alternate" hrefLang="${hreflang}" href="${CANONICAL_ORIGIN}"`,
      );
      if (!pattern.test(html)) failures.push(`homepage: ${hreflang} is not the bare origin`);
    }
  }

  // 3. rendered structured data on representative commercial/content surfaces
  // must parse, use the page's canonical, and never reintroduce `/en`. Visible
  // offer-claim parity remains a human release check; this catches URL/language
  // graph drift automatically between those reviews.
  const representativePrefixes = ["/for/", "/plans/", "/blog/"];
  const representativePaths = representativePrefixes
    .map((prefix) => {
      const match = sitemapUrls.find((url) => new URL(url).pathname.startsWith(prefix));
      return match ? new URL(match).pathname : null;
    })
    .filter(Boolean);
  const structuredPaths = ["/", "/mistakes", ...representativePaths];
  for (const pagePath of [...new Set(structuredPaths)]) {
    checked += 1;
    const res = await status(`${base}${pagePath}`, { redirect: "follow", method: "GET" });
    if (res.status !== 200) {
      failures.push(`structured data: ${pagePath} -> ${res.status} (want 200)`);
      await res.body?.cancel();
      continue;
    }
    const html = await res.text();
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    const lang = html.match(/<html[^>]+lang="([^"]+)"/)?.[1];
    const scripts = [...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
    if (scripts.length === 0) {
      failures.push(`structured data: ${pagePath} emits no JSON-LD`);
      continue;
    }
    for (const [index, script] of scripts.entries()) {
      try {
        const value = JSON.parse(script[1]);
        const serialized = JSON.stringify(value);
        if (/https:\/\/fivemcoach\.com\/en(?:\/|["#?])/i.test(serialized)) {
          failures.push(`structured data: ${pagePath} script ${index + 1} advertises retired /en`);
        }
        const stack = [value];
        while (stack.length > 0) {
          const node = stack.pop();
          if (Array.isArray(node)) {
            stack.push(...node);
            continue;
          }
          if (!node || typeof node !== "object") continue;
          const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
          if (types.includes("WebPage")) {
            if (canonical && node.url !== canonical) {
              failures.push(
                `structured data: ${pagePath} WebPage url ${node.url ?? "<missing>"} != canonical ${canonical}`,
              );
            }
            if (lang && node.inLanguage && !String(node.inLanguage).toLowerCase().startsWith(lang.toLowerCase())) {
              failures.push(
                `structured data: ${pagePath} WebPage language ${node.inLanguage} != html ${lang}`,
              );
            }
          }
          stack.push(...Object.values(node));
        }
      } catch (error) {
        failures.push(
          `structured data: ${pagePath} script ${index + 1} is invalid JSON (${error.message})`,
        );
      }
    }
  }

  // 4. llms.txt URLs
  const llmsPath = path.join(releasePublicDir, "llms.txt");
  const llms = await readFile(llmsPath, "utf8");
  const llmsUrls = [...llms.matchAll(/https?:\/\/[^\s)>\]]+/g)]
    .map((m) => m[0].replace(/[.,;:!?]+$/, ""))
    .filter((u) => SITE_HOSTS.test(u));
  for (const u of llmsUrls) {
    await expect200(toLocal(u), "llms.txt");
  }

  // Every machine-readable discovery surface must be a direct, parseable 200.
  // Static files are byte-compared with the selected release snapshot.
  await expectDiscoverySurface("/robots.txt", (body) =>
    /User-agent:/i.test(body) && /Sitemap:\s*https:\/\/fivemcoach\.com\/sitemap\.xml/i.test(body)
      ? ""
      : "is missing User-agent or canonical Sitemap directives",
  );
  await expectDiscoverySurface("/rss.xml", (body) =>
    /<rss\b[\s\S]*<channel>/i.test(body) ? "" : "is not an RSS channel",
  );
  const staticDiscovery = [
    ["/llms.txt", "llms.txt"],
    ["/llms-full.txt", "llms-full.txt"],
    ["/.well-known/ai.txt", ".well-known/ai.txt"],
  ];
  const aiFiles = (await readdir(path.join(releasePublicDir, "ai")))
    .filter((file) => file.endsWith(".json"))
    .sort();
  if (aiFiles.length === 0) failures.push("discovery: no public/ai/*.json files found");
  for (const file of aiFiles) staticDiscovery.push([`/ai/${file}`, `ai/${file}`]);
  for (const [pathname, localFile] of staticDiscovery) {
    const expected = await readFile(path.join(releasePublicDir, localFile), "utf8");
    await expectDiscoverySurface(pathname, (body) => {
      if (body !== expected) return `does not match ${localFile}`;
      if (localFile.endsWith(".json")) {
        try {
          JSON.parse(body);
        } catch (error) {
          return `is invalid JSON (${error.message})`;
        }
      }
      return "";
    });
  }

  // 5. retired English URLs must be permanent one-hop redirects for humans and
  // crawlers. A 404 would discard the old URL's canonical/link signals.
  for (const [source, expected] of RETIRED_EN_REDIRECTS) {
    for (const [label, userAgent] of [
      ["human", "Mozilla/5.0 fivemcoach-seo-check/1.0"],
      ["crawler", "Googlebot/2.1 (+http://www.google.com/bot.html)"],
    ]) {
      checked += 1;
      const res = await status(`${base}${source}`, { userAgent, method: "HEAD" });
      const location = res.headers.get("location");
      if (res.status !== 308 || location !== expected) {
        failures.push(
          `retired /en (${label}): ${source} -> ${res.status} ${location ?? "<no Location>"} (want 308 ${expected})`,
        );
      }
    }
  }

  // 6. garbage slug must be a hard 404 for crawlers. Crawler UA matters:
  // htmlLimitedBots (next.config) serves bots a blocking render whose
  // notFound() resolves to a real 404; human UAs may still stream a 200
  // shell with a noindex not-found body, which is acceptable.
  checked += 1;
  const garbage = await fetch(`${base}${GARBAGE_404}`, {
    redirect: "follow",
    headers: { "user-agent": "Googlebot/2.1 (+http://www.google.com/bot.html)" },
  });
  if (garbage.status !== 404) {
    failures.push(
      `soft-404 guard (crawler UA): ${GARBAGE_404} -> ${garbage.status} (want 404; htmlLimitedBots regression?)`,
    );
  }
  await garbage.body?.cancel();

  // 7. Every public-acquisition registry row preserves its query, redirects in
  // one hop, and names a target that itself returns a direct 200.
  const legacy301 = await loadLegacy301();
  if (legacy301.length < 10) failures.push(`legacy 301: only ${legacy301.length} rows parsed from legacy-redirects.ts (parse regression?)`);
  for (const { source, target: expectedTarget } of legacy301) {
    checked += 1;
    const query = "?seo-check=1&source=legacy";
    const res = await status(`${base}${source}${query}`, { method: "HEAD" });
    if (res.status !== 301) {
      failures.push(`legacy 301: ${source} -> ${res.status} (want 301)`);
      continue;
    }
    const loc = res.headers.get("location");
    if (!loc) {
      failures.push(`legacy 301: ${source} -> no Location header`);
      continue;
    }
    const location = new URL(loc, base);
    const expected = new URL(expectedTarget, base);
    for (const [key, value] of new URLSearchParams(query)) {
      expected.searchParams.append(key, value);
    }
    const expectedLocation = `${expected.pathname}${expected.search}${expected.hash}`;
    if (`${location.pathname}${location.search}${location.hash}` !== expectedLocation) {
      failures.push(
        `legacy 301: ${source} -> ${location.pathname}${location.search}${location.hash} (want ${expectedLocation})`,
      );
      continue;
    }
    const target = loc.startsWith("http") ? toLocal(loc) : `${base}${loc}`;
    const final = await status(target, { redirect: "manual" });
    if (final.status !== 200) {
      failures.push(`legacy 301 target: ${source} -> ${loc} -> ${final.status} (want direct 200, no chain)`);
    }
    await final.body?.cancel();
  }

  // 8. retired routes without an approved owner return 410 directly in every
  // old locale URL space and expose noindex at the HTTP boundary.
  for (const source of await loadLegacyGone()) {
    checked += 1;
    const res = await status(`${base}${source}?seo-check=1&source=gone`, { method: "HEAD" });
    if (res.status !== 410) {
      failures.push(`legacy gone: ${source} -> ${res.status} (want 410)`);
    }
    if (!res.headers.get("x-robots-tag")?.includes("noindex")) {
      failures.push(`legacy gone: ${source} is missing X-Robots-Tag noindex`);
    }
    await res.body?.cancel();
  }

  console.log(`checked ${checked} URLs against ${base}`);
  console.log(`sitemap counts: ${sitemapSummary}`);
  if (failures.length > 0) {
    console.error(`\nFAIL (${failures.length}):`);
    for (const f of failures) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log("PASS: build-bound canonical, sitemap, discovery, redirect, gone, and soft-404 checks");
}

run().catch((err) => {
  console.error(`fatal: ${err.message}`);
  process.exit(1);
});
