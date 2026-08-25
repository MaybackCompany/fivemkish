// IndexNow submission CLI. Uses the shared, validated client in
// src/lib/indexnow.ts so manual runs and the post-deploy trigger apply the
// exact same normalization, exclusion, batching, and retry rules.
//
// Usage:
//   pnpm indexnow:submit -- <url> [<url> ...]   # submit specific URLs
//   pnpm indexnow:submit -- --sitemap           # submit every canonical sitemap URL
//   pnpm indexnow:submit -- --changed           # submit only URLs changed vs the last snapshot
//   add --dry-run to log the payload without calling IndexNow
//
// `seo:indexnow` maps to `--sitemap` for backward compatibility.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  SITE_ORIGIN,
  filterSitemapUrls,
  filterUrls,
  shouldPersistIndexNowManifest,
  sitemapEntriesFromXml,
  submitUrls,
} from "../src/lib/indexnow";
import { runChangedSitemap } from "./lib/indexnow-changed";

const MANIFEST_PATH = resolve(process.cwd(), ".indexnow-manifest.json");

interface Manifest {
  generatedAt: string;
  urls: Record<string, string>; // canonical url -> lastmod (or "" if none)
}

/** Fetch every canonical URL advertised by the live sitemap. */
async function sitemapXml(): Promise<string> {
  const res = await fetch(`${SITE_ORIGIN}/sitemap.xml`);
  if (!res.ok) throw new Error(`sitemap fetch failed: ${res.status}`);
  return res.text();
}

async function sitemapEntries(): Promise<Array<[string, string]>> {
  // The sitemap is the authority: this parser accepts bare English plus every
  // live localized row, while the shared canonicalizer rejects foreign/private
  // URLs and maps any accidental retired `/en` row onto its bare twin.
  return sitemapEntriesFromXml(await sitemapXml());
}

function readManifest(): Manifest | null {
  if (!existsSync(MANIFEST_PATH)) return null;
  try {
    return JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as Manifest;
  } catch {
    return null;
  }
}

function writeManifest(urls: Record<string, string>): void {
  // Date.now via ISO is fine here (a real CLI run, not a resumable workflow).
  const manifest: Manifest = { generatedAt: new Date().toISOString(), urls };
  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const flags = new Set(args.filter((a) => a.startsWith("--")));
  const positional = args.filter((a) => !a.startsWith("--"));

  let urls: string[];
  let source: "manual" | "sitemap" = "manual";
  let pendingManifest: Record<string, string> | null = null;

  if (flags.has("--changed")) {
    const result = await runChangedSitemap({
      xml: await sitemapXml(),
      previous: readManifest()?.urls ?? null,
      dryRun,
      persist: writeManifest,
    });
    if (result.exitCode !== 0) process.exitCode = result.exitCode;
    return;
  } else if (flags.has("--sitemap") || positional.length === 0) {
    source = "sitemap";
    const entries = await sitemapEntries();
    urls = filterSitemapUrls(entries.map(([loc]) => loc));
    // Refresh the baseline so a later --changed run diffs against this ping.
    pendingManifest = Object.fromEntries(entries);
    console.info(`[indexnow] submitting ${urls.length} sitemap URL(s).`);
  } else {
    urls = filterUrls(positional);
    console.info(`[indexnow] submitting ${urls.length} URL(s) from arguments.`);
  }

  // Explicit CLI invocation = intent to submit; force past the NODE_ENV guard.
  const result = await submitUrls(urls, { force: true, dryRun, source });
  if (
    pendingManifest &&
    shouldPersistIndexNowManifest(result, dryRun)
  ) {
    writeManifest(pendingManifest);
  }
  const failed = result.results.filter((r) => !r.ok);
  if (failed.length > 0 && !dryRun) {
    console.error(`[indexnow] ${failed.length} endpoint call(s) failed.`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("[indexnow] fatal:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
