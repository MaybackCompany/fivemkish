// IndexNow submission CLI. Uses the shared, validated client in
// src/lib/indexnow.ts so manual runs and the post-deploy trigger apply the
// exact same normalization, exclusion, batching, and retry rules.
//
// Usage:
//   pnpm indexnow:submit -- <url> [<url> ...]   # submit specific URLs
//   pnpm indexnow:submit -- --sitemap           # submit every /en sitemap URL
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
  sitemapEntriesFromXml,
  submitUrls,
} from "../src/lib/indexnow";

const MANIFEST_PATH = resolve(process.cwd(), ".indexnow-manifest.json");

interface Manifest {
  generatedAt: string;
  urls: Record<string, string>; // canonical url -> lastmod (or "" if none)
}

/** Fetch every canonical URL advertised by the live sitemap. */
async function sitemapEntries(): Promise<Array<[string, string]>> {
  const res = await fetch(`${SITE_ORIGIN}/sitemap.xml`);
  if (!res.ok) throw new Error(`sitemap fetch failed: ${res.status}`);
  // The sitemap is the authority: this parser accepts bare English plus every
  // live localized row, while the shared canonicalizer rejects foreign/private
  // URLs and maps any accidental retired `/en` row onto its bare twin.
  return sitemapEntriesFromXml(await res.text());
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

  if (flags.has("--changed")) {
    source = "sitemap";
    const entries = await sitemapEntries();
    const current: Record<string, string> = {};
    for (const [loc, lastmod] of entries) current[loc] = lastmod;

    const prev = readManifest();
    if (!prev) {
      // First run: establish a baseline, submit nothing (avoid a mass re-ping).
      writeManifest(current);
      console.info(
        `[indexnow] no baseline manifest found — wrote baseline of ${entries.length} URLs, submitted nothing. Run --sitemap once for a full ping.`,
      );
      return;
    }

    const changed: string[] = [];
    for (const [loc, lastmod] of Object.entries(current)) {
      if (!(loc in prev.urls) || prev.urls[loc] !== lastmod) changed.push(loc);
    }
    // Removed URLs: submit so engines recrawl and see the 404/410.
    for (const loc of Object.keys(prev.urls)) {
      if (!(loc in current)) changed.push(loc);
    }

    writeManifest(current);
    urls = filterSitemapUrls(changed);
    if (urls.length === 0) {
      console.info("[indexnow] no changed URLs since last snapshot — nothing to submit.");
      return;
    }
    console.info(`[indexnow] ${urls.length} changed URL(s) since last snapshot.`);
  } else if (flags.has("--sitemap") || positional.length === 0) {
    source = "sitemap";
    const entries = await sitemapEntries();
    urls = filterSitemapUrls(entries.map(([loc]) => loc));
    // Refresh the baseline so a later --changed run diffs against this ping.
    writeManifest(Object.fromEntries(entries));
    console.info(`[indexnow] submitting ${urls.length} sitemap URL(s).`);
  } else {
    urls = filterUrls(positional);
    console.info(`[indexnow] submitting ${urls.length} URL(s) from arguments.`);
  }

  // Explicit CLI invocation = intent to submit; force past the NODE_ENV guard.
  const result = await submitUrls(urls, { force: true, dryRun, source });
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

