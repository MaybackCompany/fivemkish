#!/usr/bin/env node

import { access } from "node:fs/promises";
import path from "node:path";

const base = (process.argv[2] ?? process.env.SEO_AUDIT_BASE ?? "http://localhost:3001").replace(/\/$/, "");
const productionOrigin = "https://fivemcoach.com";
const crawler = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
const failures = [];
const warnings = [];
let checks = 0;

// Length budgets: report-only. Google truncates titles ~60 and descriptions
// ~160 chars, but a slightly-long title that reads well beats a truncated-to-fit
// one, so these WARN (surface the offender) rather than fail the gate.
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 160;

// www URLs Google has indexed that must 301 to apex. Tested against the REAL
// www host (the redirect is Caddy/Cloudflare edge infra, independent of `base`),
// so this check is meaningful only against production; network errors are a skip.
const wwwRedirectPaths = ["/", "/en/blog/fivem-cfx-monetization-rules"];

const corePaths = [
  "/en",
  "/en/services",
  "/en/services/digital",
  "/en/pricing",
  "/en/hire-fivem-developer",
  "/en/custom-fivem-scripts",
  "/en/tools",
  "/en/checkup",
  "/en/blog",
];

const utilityPaths = [
  "/en/sign-in",
  "/en/sign-up",
  "/en/forgot-password",
  "/en/reset-password",
  "/en/claim-access",
  "/en/booked",
  "/en/checkout",
  "/en/checkout/return",
  "/en/checkout/success",
  "/en/checkout/upsell",
  "/en/classroom",
  "/en/classroom/preview",
  "/en/services/tickets",
];

const legacyPaths = [
  "/en/blog/qbcore-server-setup-guide",
  "/en/blog/how-to-install-txadmin-fivem",
  "/en/blog/fivem-anticheat-guide",
  "/en/about-us",
  "/en/about/fivemcoach",
  "/en/store",
];

const requiredNavPaths = [
  "/en/services",
  "/en/pricing",
  "/en/hire-fivem-developer",
  "/en/custom-fivem-scripts",
  "/en/learn",
  "/en/tools",
];

function fail(message) {
  failures.push(message);
}

function warn(message) {
  warnings.push(message);
}

function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map((match) => match[0]);
}

function attr(tag, name) {
  return tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`, "i"))?.[1] ?? "";
}

function meta(html, name) {
  const tag = tags(html, "meta").find((value) => attr(value, "name").toLowerCase() === name);
  return tag ? attr(tag, "content") : "";
}

function canonical(html) {
  const tag = tags(html, "link").find((value) => attr(value, "rel").toLowerCase() === "canonical");
  return tag ? attr(tag, "href") : "";
}

function hreflangs(html) {
  return tags(html, "link")
    .filter((value) => attr(value, "rel").toLowerCase() === "alternate" && attr(value, "hreflang"))
    .map((value) => ({ language: attr(value, "hreflang"), href: attr(value, "href") }));
}

function jsonLdBlocks(html, url) {
  const blocks = [];
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      blocks.push(JSON.parse(match[1].replaceAll("&quot;", '"').replaceAll("&amp;", "&")));
    } catch (error) {
      fail(`${url}: malformed JSON-LD (${error.message})`);
    }
  }
  return blocks;
}

function walk(value, visit) {
  if (Array.isArray(value)) return value.forEach((item) => walk(item, visit));
  if (!value || typeof value !== "object") return;
  visit(value);
  for (const child of Object.values(value)) walk(child, visit);
}

function localUrl(url) {
  const parsed = new URL(url, productionOrigin);
  return `${base}${parsed.pathname}${parsed.search}`;
}

async function request(url, redirect = "manual") {
  return fetch(url, { redirect, headers: { "user-agent": crawler } });
}

async function fetchHtml(pathname) {
  checks += 1;
  const response = await request(`${base}${pathname}`);
  const html = response.status === 200 ? await response.text() : "";
  return { response, html };
}

async function inBatches(items, size, run) {
  for (let index = 0; index < items.length; index += size) {
    await Promise.all(items.slice(index, index + size).map(run));
  }
}

// Render-sensitive per-page checks, as a PURE function returning messages so a
// failing page can be re-evaluated on a calm sequential re-fetch before its
// failures are recorded. The concurrent crawl (batches) occasionally streams a
// partially-rendered page — missing canonical, extra H1, half a JSON-LD graph —
// which tripped phantom failures; confirming anomalies sequentially removes them.
function evaluatePageRender(url, html) {
  const failures = [];
  const pageWarnings = [];
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "";
  const description = meta(html, "description");
  const robots = meta(html, "robots").toLowerCase();
  const pageCanonical = canonical(html);
  const h1Count = (html.match(/<h1\b/gi) ?? []).length;
  if (!title) failures.push(`${url}: missing title`);
  if (!description) failures.push(`${url}: missing meta description`);
  if (title && title.length > TITLE_MAX) pageWarnings.push(`${url}: title ${title.length} chars (>${TITLE_MAX}): ${title}`);
  if (description && description.length > DESCRIPTION_MAX) {
    pageWarnings.push(`${url}: description ${description.length} chars (>${DESCRIPTION_MAX})`);
  }
  if (robots.includes("noindex")) failures.push(`${url}: sitemap page is noindex`);
  if (h1Count !== 1) failures.push(`${url}: ${h1Count} H1 elements (want exactly 1)`);
  if (pageCanonical !== url) failures.push(`${url}: canonical ${pageCanonical || "(missing)"} (want self)`);
  if (/localhost|undefined|placeholder/i.test(`${title} ${description} ${pageCanonical}`)) {
    failures.push(`${url}: placeholder/local metadata detected`);
  }

  const idCounts = new Map();
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let block;
    try {
      block = JSON.parse(match[1].replaceAll("&quot;", '"').replaceAll("&amp;", "&"));
    } catch (error) {
      failures.push(`${url}: malformed JSON-LD (${error.message})`);
      continue;
    }
    walk(block, (node) => {
      const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
      const definitionFields = Object.keys(node).filter((key) => !["@context", "@type", "@id"].includes(key));
      if (node["@id"] && definitionFields.length > 0 && types.some((type) => type === "WebSite" || type === "Organization")) {
        const key = `${types.join("+")}:${node["@id"]}`;
        idCounts.set(key, (idCounts.get(key) ?? 0) + 1);
      }
    });
  }
  for (const [id, count] of idCounts) if (count > 1) failures.push(`${url}: duplicate entity node ${id} (${count})`);
  return { failures, warnings: pageWarnings };
}

async function main() {
  try {
    await access(path.join(process.cwd(), ".next", "BUILD_ID"));
  } catch {
    fail("production build missing: .next/BUILD_ID does not exist; run pnpm build first");
  }

  const sitemapResponse = await request(`${base}/sitemap.xml`, "follow");
  checks += 1;
  if (sitemapResponse.status !== 200) {
    fail(`/sitemap.xml -> ${sitemapResponse.status} (want 200)`);
    return finish();
  }
  const xml = await sitemapResponse.text();
  if (!/^<\?xml[\s\S]*<urlset\b/.test(xml)) fail("sitemap XML has no urlset root");
  const sitemapUrls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
  const duplicateUrls = [...new Set(sitemapUrls.filter((url, index) => sitemapUrls.indexOf(url) !== index))];
  if (duplicateUrls.length) fail(`duplicate sitemap URLs: ${duplicateUrls.join(", ")}`);
  if (!sitemapUrls.length) fail("sitemap contains zero URLs");

  const sitemapSet = new Set(sitemapUrls);
  for (const pathValue of [...utilityPaths, ...legacyPaths]) {
    if (sitemapSet.has(`${productionOrigin}${pathValue}`)) fail(`non-indexable/redirect URL in sitemap: ${pathValue}`);
  }

  // Phase 1 — concurrent crawl. Record deterministic length warnings now, but
  // only STAGE render-sensitive failures (they may be partial-render artifacts).
  const pages = new Map();
  const suspectFailures = new Map();
  await inBatches([...new Set(sitemapUrls)], 6, async (url) => {
    checks += 1;
    const response = await request(localUrl(url));
    if (response.status !== 200) {
      suspectFailures.set(url, [`${url}: first hop ${response.status} (want 200)`]);
      return;
    }
    const html = await response.text();
    pages.set(url, html);
    const { failures, warnings: pageWarnings } = evaluatePageRender(url, html);
    pageWarnings.forEach(warn);
    if (failures.length) suspectFailures.set(url, failures);
  });

  // Phase 2 — confirm each suspect sequentially (no crawl contention). A failure
  // is real only if it reproduces on the calm re-fetch; transient concurrent
  // partial-renders drop out here instead of failing the gate.
  for (const [url, firstFailures] of suspectFailures) {
    checks += 1;
    const response = await request(localUrl(url));
    if (response.status !== 200) {
      fail(`${url}: first hop ${response.status} (want 200)`);
      continue;
    }
    const html = await response.text();
    pages.set(url, html);
    const persistent = new Set(evaluatePageRender(url, html).failures);
    for (const failure of firstFailures) if (persistent.has(failure)) fail(failure);
  }

  // Canonical and hreflang targets must be sitemap URLs, live, and reciprocal.
  for (const [source, html] of pages) {
    for (const alternate of hreflangs(html)) {
      if (!sitemapSet.has(alternate.href)) fail(`${source}: hreflang target absent from sitemap: ${alternate.href}`);
      const targetHtml = pages.get(alternate.href);
      if (!targetHtml) continue;
      const reciprocal = hreflangs(targetHtml).some((candidate) => candidate.href === source);
      if (!reciprocal) fail(`${source}: hreflang target is not reciprocal: ${alternate.href}`);
    }
  }

  const coreTitles = new Map();
  for (const pathname of corePaths) {
    const url = `${productionOrigin}${pathname}`;
    const html = pages.get(url) ?? (await fetchHtml(pathname)).html;
    if (!html) {
      fail(`${pathname}: core page missing or non-200`);
      continue;
    }
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "";
    if (coreTitles.has(title)) fail(`${pathname}: duplicate core title also used by ${coreTitles.get(title)}`);
    coreTitles.set(title, pathname);
  }

  for (const pathname of utilityPaths) {
    const { response, html } = await fetchHtml(pathname);
    if (response.status >= 300 && response.status < 400) continue;
    if (response.status !== 200) continue;
    if (!meta(html, "robots").toLowerCase().includes("noindex")) fail(`${pathname}: utility/auth page lacks noindex`);
  }

  for (const pathname of legacyPaths) {
    const { response } = await fetchHtml(pathname);
    if (![301, 308].includes(response.status)) fail(`${pathname}: legacy route is ${response.status} (want permanent redirect)`);
    const location = response.headers.get("location");
    if (!location) continue;
    const target = await request(localUrl(location), "follow");
    checks += 1;
    if (target.status !== 200) fail(`${pathname}: redirect target ${location} -> ${target.status}`);
  }

  // www -> apex: hit the REAL www host (edge redirect, not `base`). Skip on
  // network error so a local/offline run doesn't fail on unreachable prod.
  for (const pathname of wwwRedirectPaths) {
    const wwwUrl = `https://www.fivemcoach.com${pathname}`;
    let response;
    try {
      response = await request(wwwUrl);
      checks += 1;
    } catch {
      warn(`${wwwUrl}: unreachable (www->apex check skipped)`);
      continue;
    }
    if (![301, 308].includes(response.status)) {
      fail(`${wwwUrl}: ${response.status} (want 301 -> apex)`);
      continue;
    }
    const location = response.headers.get("location") ?? "";
    if (!/^https:\/\/fivemcoach\.com/.test(location)) {
      fail(`${wwwUrl}: redirects to ${location || "(none)"} (want apex host)`);
    }
  }

  for (const pathname of ["/en/services", "/en/services/digital"]) {
    const html = pages.get(`${productionOrigin}${pathname}`) ?? "";
    if (/aria-label=["']Member navigation["']/i.test(html)) {
      fail(`${pathname}: public page renders the member application shell`);
    }
    if (!/FiveM Coach/.test(html) || !/<footer\b/i.test(html)) fail(`${pathname}: public navigation/footer shell missing`);
  }

  const home = pages.get(`${productionOrigin}/en`) ?? "";
  const homeHrefs = new Set(tags(home, "a").map((tag) => attr(tag, "href")));
  for (const pathname of requiredNavPaths) if (!homeHrefs.has(pathname)) fail(`/en: primary navigation missing ${pathname}`);

  for (const [source, html] of pages) {
    for (const tag of tags(html, "a")) {
      const href = attr(tag, "href");
      if (!href || href.startsWith("#") || /^(?:mailto:|tel:)/i.test(href)) continue;
      const parsed = new URL(href, productionOrigin);
      if (parsed.hostname !== "fivemcoach.com" && parsed.hostname !== "www.fivemcoach.com") continue;
      const pathValue = parsed.pathname;
      if (legacyPaths.includes(pathValue)) fail(`${source}: internal link points through legacy redirect ${pathValue}`);
      const englishTarget = `${productionOrigin}/en${pathValue === "/" ? "" : pathValue}`;
      if (!/^\/(?:en|es|fr|de|pt-BR|ru|nl|hu|ar)(?:\/|$)/.test(pathValue) && sitemapSet.has(englishTarget)) {
        fail(`${source}: internal link points through locale redirect ${pathValue}`);
      }
    }
  }

  finish(sitemapUrls.length);
}

function finish(urlCount = 0) {
  console.log(`[seo:audit] ${checks} checks; ${urlCount} sitemap URLs; base ${base}`);
  if (warnings.length) {
    console.warn(`[seo:audit] WARN (${warnings.length}) — report-only, non-failing:`);
    for (const warning of [...new Set(warnings)]) console.warn(`  ~ ${warning}`);
  }
  if (failures.length) {
    console.error(`[seo:audit] FAIL (${failures.length})`);
    for (const failure of [...new Set(failures)]) console.error(`  - ${failure}`);
    process.exitCode = 1;
  } else {
    console.log("[seo:audit] PASS");
  }
}

main().catch((error) => {
  console.error(`[seo:audit] fatal: ${error.stack ?? error.message}`);
  process.exit(1);
});

