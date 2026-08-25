#!/usr/bin/env node

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { verifyRuntimeBuild } from "./lib/runtime-build.mjs";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const label = process.argv[3] ?? "after";
const productionOrigin = "https://fivemcoach.com";
const qaHostname = new URL(base).hostname;
const outputPrefix = `artifacts/seo-crawl-${label}`;

await mkdir("artifacts", { recursive: true });
const buildEvidence = await verifyRuntimeBuild(base);
console.log(
  `[seo:crawl] build ${buildEvidence.buildId} ${buildEvidence.localManifestFingerprint} (${buildEvidence.distDir})`,
);

function decode(value = "") {
  return value
    .replace(/&#x27;|&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function textContent(value = "") {
  return decode(value.replace(/<script\b[\s\S]*?<\/script>/gi, " ").replace(/<style\b[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function attr(tag, name) {
  return decode(tag.match(new RegExp(`\\b${name}=["']([^"']*)["']`, "i"))?.[1] ?? "");
}

function hasAttr(tag, name) {
  return new RegExp(`\\b${name}(?:\\s*=|\\s|>)`, "i").test(tag);
}

function tags(html, name) {
  return html.match(new RegExp(`<${name}\\b[^>]*>`, "gi")) ?? [];
}

function meta(html, name) {
  for (const tag of tags(html, "meta")) {
    if (attr(tag, "name").toLowerCase() === name.toLowerCase()) return attr(tag, "content");
  }
  return "";
}

function canonical(html) {
  return attr(tags(html, "link").find((tag) => attr(tag, "rel").toLowerCase() === "canonical") ?? "", "href");
}

function allSchemaTypes(value, found = new Set()) {
  if (!value || typeof value !== "object") return found;
  if (Array.isArray(value)) {
    for (const item of value) allSchemaTypes(item, found);
    return found;
  }
  const types = Array.isArray(value["@type"]) ? value["@type"] : [value["@type"]];
  for (const type of types) if (typeof type === "string") found.add(type);
  for (const child of Object.values(value)) allSchemaTypes(child, found);
  return found;
}

function jsonLd(html) {
  const types = new Set();
  const errors = [];
  const re = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(html))) {
    try {
      allSchemaTypes(JSON.parse(match[1]), types);
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  return { types: [...types], errors };
}

function productionUrl(value) {
  try {
    const parsed = new URL(value, productionOrigin);
    if (!["fivemcoach.com", "www.fivemcoach.com", "localhost", qaHostname].includes(parsed.hostname)) return "";
    parsed.protocol = "https:";
    parsed.hostname = "fivemcoach.com";
    parsed.port = "";
    parsed.hash = "";
    parsed.search = "";
    return parsed.pathname === "/" ? `${productionOrigin}/` : parsed.href.replace(/\/$/, "");
  } catch {
    return "";
  }
}

function localUrl(url) {
  const parsed = new URL(url);
  return `${base}${parsed.pathname}${parsed.search}`;
}

function xmlLocs(xml) {
  return [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => decode(match[1]));
}

async function mapLimit(items, limit, task) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index], index);
    }
  }));
  return results;
}

const before = await readFile("artifacts/seo-crawl-before.json", "utf8")
  .then((value) => {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : (parsed.results ?? []);
  })
  .catch((error) => {
    if (error?.code === "ENOENT") return [];
    throw error;
  });
const beforeByUrl = new Map(before.map((row) => [row.url, row]));
const sitemapResponse = await fetch(`${base}/sitemap.xml`);
if (!sitemapResponse.ok) throw new Error(`sitemap.xml returned ${sitemapResponse.status}`);
const sitemapUrls = [...new Set(xmlLocs(await sitemapResponse.text()))];
const sitemapSet = new Set(sitemapUrls);

const crawlConcurrency = Math.max(1, Math.min(6, Number(process.env.SEO_CRAWL_CONCURRENCY ?? 3)));
const rows = await mapLimit(sitemapUrls, crawlConcurrency, async (url) => {
  const prior = beforeByUrl.get(url);
  try {
    const first = await fetch(localUrl(url), { redirect: "manual" });
    const redirectTarget = first.headers.get("location") ?? "";
    const final = redirectTarget ? await fetch(new URL(redirectTarget, base), { redirect: "follow" }) : first;
    const html = (final.headers.get("content-type") ?? "").includes("text/html") ? await final.text() : "";
    const linkValues = tags(html, "a").map((tag) => attr(tag, "href")).filter(Boolean);
    const outlinks = [...new Set(linkValues.map(productionUrl).filter((item) => item && sitemapSet.has(item)))];
    const duplicates = linkValues.length - new Set(linkValues).size;
    const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((match) => textContent(match[1]));
    const images = tags(html, "img");
    const schema = jsonLd(html);
    const robots = meta(html, "robots");
    return {
      url,
      status: first.status,
      redirectTarget,
      finalStatus: final.status,
      finalUrl: productionUrl(final.url),
      error: "",
      contentType: final.headers.get("content-type") ?? "",
      cacheControl: final.headers.get("cache-control") ?? "",
      xRobotsTag: final.headers.get("x-robots-tag") ?? "",
      htmlLang: attr(html.match(/<html\b[^>]*>/i)?.[0] ?? "", "lang"),
      title: decode(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? ""),
      metaDescription: meta(html, "description"),
      robots,
      canonical: canonical(html),
      hreflang: tags(html, "link")
        .filter((tag) => attr(tag, "rel").toLowerCase() === "alternate" && attr(tag, "hreflang"))
        .map((tag) => ({ lang: attr(tag, "hreflang"), href: attr(tag, "href") })),
      h1Count: h1s.length,
      h1s,
      wordCount: textContent(html).split(/\s+/).filter(Boolean).length,
      structuredDataTypes: schema.types,
      structuredDataErrors: schema.errors,
      outlinks,
      outlinkCount: outlinks.length,
      duplicateLinkOccurrences: duplicates,
      imageCount: images.length,
      imagesMissingAlt: images.filter((tag) => !hasAttr(tag, "alt")).length,
      imagesEmptyAlt: images.filter((tag) => hasAttr(tag, "alt") && !attr(tag, "alt").trim()).length,
      initialHtmlBytes: Buffer.byteLength(html),
      loadingPlaceholder: /Loading\.\.\.|data-loading|aria-busy=["']true/i.test(html),
      appShellLabelHits: /aria-label=["']Member navigation["']/i.test(html) ? 1 : 0,
      sitemap: true,
      sourceFile: prior?.sourceFile ?? "database:course",
      locale: ["es", "fr", "de", "pt-BR"].includes(new URL(url).pathname.split("/")[1] ?? "")
        ? new URL(url).pathname.split("/")[1]
        : "en",
      purpose: prior?.purpose ?? "Public course preview",
      indexable: first.status === 200 && !robots.toLowerCase().includes("noindex"),
      internalInlinks: [],
      inlinkCount: 0,
      crawlDepth: null,
      orphan: false,
      recommendedIndexationState: prior?.recommendedIndexationState ?? "index",
    };
  } catch (error) {
    return { url, status: 0, redirectTarget: "", finalStatus: 0, finalUrl: "", error: error instanceof Error ? error.message : String(error), sitemap: true };
  }
});

const rowByUrl = new Map(rows.map((row) => [row.url, row]));
for (const source of rows) {
  for (const target of source.outlinks ?? []) {
    const targetRow = rowByUrl.get(target);
    if (targetRow) targetRow.internalInlinks.push(source.url);
  }
}

const root = `${productionOrigin}/`;
const depths = new Map([[root, 0]]);
const queue = [root];
while (queue.length) {
  const source = queue.shift();
  for (const target of rowByUrl.get(source)?.outlinks ?? []) {
    if (!depths.has(target)) {
      depths.set(target, depths.get(source) + 1);
      queue.push(target);
    }
  }
}
for (const row of rows) {
  row.inlinkCount = row.internalInlinks?.length ?? 0;
  row.crawlDepth = depths.get(row.url) ?? null;
  row.orphan = row.url !== root && row.inlinkCount === 0;
}

const linkReport = {
  generatedAt: new Date().toISOString(),
  base: productionOrigin,
  buildEvidence,
  nodes: rows.map((row) => ({
    url: row.url,
    inlinks: row.internalInlinks ?? [],
    outlinks: row.outlinks ?? [],
    depth: row.crawlDepth,
    orphan: row.orphan,
  })),
};

const csvColumns = ["buildId", "manifestFingerprint", "url", "status", "finalStatus", "title", "metaDescription", "robots", "canonical", "h1Count", "wordCount", "outlinkCount", "inlinkCount", "crawlDepth", "orphan", "imageCount", "imagesMissingAlt", "imagesEmptyAlt", "sourceFile", "purpose"];
const csv = [csvColumns.join(","), ...rows.map((row) => csvColumns.map((key) => {
  const value = key === "buildId"
    ? buildEvidence.buildId
    : key === "manifestFingerprint"
      ? buildEvidence.localManifestFingerprint
      : Array.isArray(row[key]) ? row[key].join("|") : (row[key] ?? "");
  return `"${String(value).replaceAll('"', '""')}"`;
}).join(","))].join("\n");

await writeFile(`${outputPrefix}.json`, `${JSON.stringify({
  generatedAt: new Date().toISOString(),
  baseUrl: base,
  buildEvidence,
  results: rows,
}, null, 2)}\n`);
await writeFile(`${outputPrefix}.csv`, `${csv}\n`);
await writeFile(`artifacts/internal-links-${label}.json`, `${JSON.stringify(linkReport, null, 2)}\n`);
console.log(`[seo:crawl] wrote ${rows.length} URLs to ${outputPrefix}.{json,csv} and artifacts/internal-links-${label}.json`);

const failures = rows.filter((row) =>
  row.error ||
  row.status !== 200 ||
  row.finalStatus !== 200 ||
  row.h1Count !== 1 ||
  row.structuredDataErrors?.length ||
  row.imagesMissingAlt > 0 ||
  row.orphan ||
  row.finalUrl !== row.url ||
  row.canonical?.replace(/\/$/, "") !== row.url.replace(/\/$/, "")
);
if (failures.length) {
  console.error(`[seo:crawl] ${failures.length} release-gate failures (concurrency=${crawlConcurrency})`);
  console.error(JSON.stringify(failures.map((row) => ({
    url: row.url,
    status: row.status,
    finalStatus: row.finalStatus,
    error: row.error,
    h1Count: row.h1Count,
    structuredDataErrors: row.structuredDataErrors,
    imagesMissingAlt: row.imagesMissingAlt,
    orphan: row.orphan,
    finalUrl: row.finalUrl,
    canonical: row.canonical,
  })), null, 2));
  process.exitCode = 1;
} else {
  console.log(`[seo:crawl] release gate passed (concurrency=${crawlConcurrency})`);
}
