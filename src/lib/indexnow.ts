// IndexNow client — notify participating search engines (Bing, Yandex, and the
// api.indexnow.org aggregator) when public pages are created, updated, or
// removed. IndexNow does NOT guarantee indexing; engines still decide whether
// to crawl and index. See docs/indexnow.md.
//
// Server/CLI only. Never import this from a client component: it reads the
// INDEXNOW_KEY secret and performs outbound POSTs. There is intentionally no
// NEXT_PUBLIC_ mirror of the key.
//
// Canonical rules (must match seo-meta.ts + the sitemap): one host, non-www,
// https only, no trailing slash except root, bare English, and prefixes only
// for live non-default locales.

import { LOCALES, stripDefaultLocalePrefix } from "@/i18n/config";
import {
  isIndexableAcquisitionPath,
  isNoindexRoutePath,
  liveLocalesForPath,
  resolveRouteDisposition,
} from "@/lib/public-routes";
import { SITE_URL } from "@/lib/seo-meta";

/** Canonical production origin, e.g. "https://fivemcoach.com" (no trailing slash). */
export const SITE_ORIGIN = SITE_URL;

/** Canonical hostname, e.g. "fivemcoach.com". Every submitted URL must match this. */
export const INDEXNOW_HOST = new URL(SITE_ORIGIN).hostname;

export type IndexNowUrlSource = "manual" | "sitemap" | "previous-manifest";

/**
 * IndexNow key. Sourced from INDEXNOW_KEY; falls back to the key already hosted
 * at /<key>.txt so a missing env var never silently breaks a working deploy.
 * Managed as config (not a password), but kept out of client bundles.
 */
export const INDEXNOW_KEY: string =
  process.env.INDEXNOW_KEY?.trim() || "a3f8d7e2b9c4516027f8d3a9b2e5c841";

/** Public URL of the hosted key file. Must return 200 with exactly the key. */
export function keyLocation(): string {
  return `${SITE_ORIGIN}/${INDEXNOW_KEY}.txt`;
}

// IndexNow accepts a batch of up to 10000 URLs per request; we chunk smaller so
// a single failure re-tries less work and logs stay readable.
const DEFAULT_BATCH_SIZE = 1000;
const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_RETRIES = 3;

// Aggregator first (forwards to all participating engines); Bing + Yandex are
// pinged directly too for redundancy and clearer per-engine status.
const ENDPOINTS = [
  "https://api.indexnow.org/indexnow",
  "https://www.bing.com/indexnow",
  "https://yandex.com/indexnow",
] as const;

// Query params stripped before submission. Canonical content URLs carry none;
// this guards against tracking-tagged links leaking in.
const TRACKING_PARAM_PREFIXES = ["utm_", "mc_", "_hs"];
const TRACKING_PARAM_EXACT = new Set([
  "gclid",
  "fbclid",
  "msclkid",
  "yclid",
  "igshid",
  "ref",
  "ref_src",
  "mkt_tok",
  "vero_id",
]);

function isTrackingParam(name: string): boolean {
  const lower = name.toLowerCase();
  if (TRACKING_PARAM_EXACT.has(lower)) return true;
  return TRACKING_PARAM_PREFIXES.some((p) => lower.startsWith(p));
}

const LOCALE_SET = new Set<string>(LOCALES as readonly string[]);

/** Remove a leading `/en` (or other live locale) segment; return "" for a bare locale root. */
function stripLocale(pathname: string): string {
  const seg = pathname.split("/"); // ["", "en", "blog", ...]
  if (seg.length > 1 && LOCALE_SET.has(seg[1])) {
    const rest = "/" + seg.slice(2).join("/");
    return rest === "/" ? "" : rest.replace(/\/$/, "");
  }
  return pathname.replace(/\/$/, "");
}

function isAssetPath(pathname: string): boolean {
  const last = pathname.split("/").pop() ?? "";
  return /\.[a-z0-9]{1,6}$/i.test(last);
}

/** Routes that are never valid submissions, even when sourced from sitemap XML. */
function isNeverSubmittablePath(pathname: string): boolean {
  const unprefixed = stripLocale(pathname) || "/";
  return isNoindexRoutePath(unprefixed) || isAssetPath(unprefixed);
}

/** True when the (locale-stripped) path is a public, indexable content route. */
export function isSubmittablePath(pathname: string): boolean {
  const unprefixed = stripLocale(pathname) || "/";
  // Never submit private, auth, checkout, account, admin, api, or dashboard routes.
  if (isNeverSubmittablePath(unprefixed)) return false;
  return isIndexableAcquisitionPath(unprefixed);
}

/**
 * Canonicalize a URL for submission, or return null if it can never be a valid
 * submission target: non-https, wrong host (www or foreign), unparseable, or a
 * non-submittable path. Strips fragments + tracking params and normalizes the
 * trailing slash to match the site canonical.
 */
export function canonicalizeUrl(raw: string): string | null {
  return canonicalizeUrlInternal(raw, "manual");
}

function canonicalizeUrlInternal(raw: string, source: IndexNowUrlSource): string | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  if (u.hostname !== INDEXNOW_HOST) return null;

  u.hash = "";
  for (const name of [...u.searchParams.keys()]) {
    if (isTrackingParam(name)) u.searchParams.delete(name);
  }
  // `/en` is a retired redirect source, never an IndexNow destination. Accept
  // old/manual inputs but submit their bare canonical twin.
  u.pathname = stripDefaultLocalePrefix(u.pathname);
  const localeSegment = u.pathname.split("/")[1];
  if (localeSegment && LOCALE_SET.has(localeSegment) && localeSegment !== "en") {
    const unprefixed = stripLocale(u.pathname) || "/";
    if (!liveLocalesForPath(unprefixed).includes(localeSegment)) {
      u.pathname = unprefixed;
    }
  }
  // Normalize trailing slash (canonical = none, except the bare root).
  if (u.pathname !== "/" && u.pathname.endsWith("/")) {
    u.pathname = u.pathname.replace(/\/+$/, "");
  }
  // Sitemap provenance can expand the direct allowlist for content-qualified
  // dynamic routes (for example category archives), but it must never override
  // the shared noindex policy or submit a static asset.
  if (isNeverSubmittablePath(u.pathname)) return null;
  const sitemapEvidence = source === "sitemap"
    ? /^\/blog\/category\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(u.pathname)
      ? "qualified-category-archive"
      : /^\/blog\/[^/]+$/.test(u.pathname)
        ? "approved-dynamic-blog"
        : undefined
    : undefined;
  const disposition = resolveRouteDisposition(u.pathname, {
    indexEvidence: sitemapEvidence,
  }).disposition;
  const allowedDisposition = source === "previous-manifest"
    ? disposition === "index" || disposition === "redirect" || disposition === "gone"
    : disposition === "index";
  if (!allowedDisposition) {
    return null;
  }

  const query = u.searchParams.toString();
  return `https://${INDEXNOW_HOST}${u.pathname}${query ? `?${query}` : ""}`;
}

/** Parse canonical, submittable sitemap rows for the IndexNow CLI. */
export function sitemapEntriesFromXml(xml: string): Array<[string, string]> {
  const invalid = (reason: string): never => {
    throw new Error(`Invalid sitemap XML: ${reason}`);
  };
  const decodeXmlText = (value: string): string => {
    if (/&(?!(?:amp|lt|gt|quot|apos);)/.test(value)) {
      return invalid("unsupported or malformed entity");
    }
    return value
      .replaceAll("&amp;", "&")
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&quot;", '"')
      .replaceAll("&apos;", "'");
  };

  let document = xml.trim();
  if (!document) invalid("document is empty");
  if (document.startsWith("<?xml")) {
    const declaration = document.match(/^<\?xml\b[^?]*\?>/);
    if (!declaration) invalid("XML declaration is unclosed");
    document = document.slice(declaration![0].length).trim();
  }
  const root = document.match(/^<urlset(?:\s+[^<>]*)?>([\s\S]*)<\/urlset>$/);
  if (!root) invalid("expected one closed urlset root");

  const body = root![1];
  const urlPattern = /<url(?:\s+[^<>]*)?>([\s\S]*?)<\/url>/g;
  const entries = new Map<string, string>();
  let recordCount = 0;
  let cursor = 0;
  for (const block of body.matchAll(urlPattern)) {
    if (body.slice(cursor, block.index).trim()) {
      invalid("malformed content between URL records");
    }
    cursor = block.index + block[0].length;
    recordCount += 1;

    const locOpenCount = block[1].match(/<loc(?:\s+[^<>]*)?>/g)?.length ?? 0;
    const locCloseCount = block[1].match(/<\/loc>/g)?.length ?? 0;
    const locMatch = block[1].match(/<loc(?:\s+[^<>]*)?>([^<]+)<\/loc>/);
    if (locOpenCount !== 1 || locCloseCount !== 1 || !locMatch) {
      invalid("each URL record must contain one closed loc element");
    }
    const lastmodOpenCount = block[1].match(/<lastmod(?:\s+[^<>]*)?>/g)?.length ?? 0;
    const lastmodCloseCount = block[1].match(/<\/lastmod>/g)?.length ?? 0;
    if (lastmodOpenCount !== lastmodCloseCount || lastmodOpenCount > 1) {
      invalid("lastmod element is malformed");
    }

    const loc = decodeXmlText(locMatch![1].trim());
    // Sitemap rows are already the app's indexability authority. Dynamic
    // category archives are admitted only after the sitemap proves their
    // content threshold, so reapplying the direct/manual allowlist here would
    // incorrectly discard an authoritative row.
    const canonical = canonicalizeUrlInternal(loc, "sitemap");
    if (!canonical || entries.has(canonical)) continue;
    const lastmod = block[1].match(/<lastmod(?:\s+[^<>]*)?>([^<]+)<\/lastmod>/)?.[1]?.trim() ?? "";
    entries.set(canonical, lastmod);
  }
  if (body.slice(cursor).trim()) invalid("malformed or unclosed URL record");
  if (recordCount === 0) invalid("urlset contains no URL records");
  if (entries.size === 0) invalid("no canonical public URL entries");
  return [...entries.entries()];
}

/** Canonicalize, drop invalid/non-submittable, and de-duplicate a URL list. */
export function filterUrls(urls: readonly string[]): string[] {
  const out = new Set<string>();
  for (const raw of urls) {
    const c = canonicalizeUrl(raw);
    if (c) out.add(c);
  }
  return [...out];
}

/** Canonicalize URLs previously sourced from the app's authoritative sitemap. */
export function filterSitemapUrls(urls: readonly string[]): string[] {
  const out = new Set<string>();
  for (const raw of urls) {
    const canonical = canonicalizeUrlInternal(raw, "sitemap");
    if (canonical) out.add(canonical);
  }
  return [...out];
}

/** Validate URLs retained from a previously accepted sitemap snapshot. */
export function filterPreviousManifestUrls(urls: readonly string[]): string[] {
  const out = new Set<string>();
  for (const raw of urls) {
    const canonical = canonicalizeUrlInternal(raw, "previous-manifest");
    if (canonical) out.add(canonical);
  }
  return [...out];
}

function chunk<T>(arr: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export interface SubmitOptions {
  /** Submit even when NODE_ENV !== "production" (explicit CLI/manual intent). */
  force?: boolean;
  /** Build + log the payload but perform no network calls. */
  dryRun?: boolean;
  timeoutMs?: number;
  batchSize?: number;
  /** Endpoints to hit; defaults to the aggregator + Bing + Yandex. */
  endpoints?: readonly string[];
  /** Sitemap provenance uses its authoritative PDP/indexability policy. */
  source?: IndexNowUrlSource;
}

export interface EndpointResult {
  endpoint: string;
  status: number | null;
  ok: boolean;
  attempts: number;
  error?: string;
}

export interface SubmitResult {
  submitted: number;
  skipped?: "empty" | "non-production" | "dry-run";
  batches: number;
  results: EndpointResult[];
}

/** A sitemap snapshot advances only after every real endpoint call succeeds. */
export function shouldPersistIndexNowManifest(
  result: SubmitResult | null,
  dryRun: boolean,
): boolean {
  if (dryRun) return false;
  if (result === null) return true;
  return (
    result.skipped === undefined &&
    result.results.length > 0 &&
    result.results.every((entry) => entry.ok)
  );
}

/** Classify an HTTP status for retry + logging. */
function classify(status: number): "ok" | "permanent" | "temporary" {
  if (status === 200 || status === 202) return "ok";
  if (status === 429 || status >= 500) return "temporary";
  return "permanent"; // 400 invalid, 403 bad/inaccessible key, 422 host/schema
}

async function postBatch(
  endpoint: string,
  body: string,
  timeoutMs: number,
): Promise<EndpointResult> {
  let lastStatus: number | null = null;
  let lastError: string | undefined;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body,
        signal: controller.signal,
      });
      lastStatus = res.status;
      const kind = classify(res.status);
      if (kind === "ok") {
        return { endpoint, status: res.status, ok: true, attempts: attempt };
      }
      if (kind === "permanent") {
        // 400/403/422 will not improve on retry — stop and surface.
        return {
          endpoint,
          status: res.status,
          ok: false,
          attempts: attempt,
          error: `permanent ${res.status}`,
        };
      }
      lastError = `temporary ${res.status}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(timer);
    }
    if (attempt < MAX_RETRIES) {
      // Exponential backoff: 500ms, 1000ms.
      await sleep(500 * 2 ** (attempt - 1));
    }
  }
  return {
    endpoint,
    status: lastStatus,
    ok: false,
    attempts: MAX_RETRIES,
    error: lastError,
  };
}

/**
 * Submit URLs to IndexNow. Never throws: a transient IndexNow failure must not
 * break content publishing or a deploy. Returns a structured result.
 */
export async function submitUrls(
  urls: readonly string[],
  opts: SubmitOptions = {},
): Promise<SubmitResult> {
  const {
    force = false,
    dryRun = false,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    batchSize = DEFAULT_BATCH_SIZE,
    endpoints = ENDPOINTS,
    source = "manual",
  } = opts;

  const clean = source === "sitemap"
    ? filterSitemapUrls(urls)
    : source === "previous-manifest"
      ? filterPreviousManifestUrls(urls)
      : filterUrls(urls);
  if (clean.length === 0) {
    return { submitted: 0, skipped: "empty", batches: 0, results: [] };
  }
  if (!force && process.env.NODE_ENV !== "production") {
    console.info(
      `[indexnow] skipped ${clean.length} URLs (NODE_ENV=${process.env.NODE_ENV ?? "undefined"}, pass force to override)`,
    );
    return { submitted: 0, skipped: "non-production", batches: 0, results: [] };
  }

  const batches = chunk(clean, batchSize);
  if (dryRun) {
    console.info(
      `[indexnow] dry-run: would submit ${clean.length} URLs in ${batches.length} batch(es) to ${endpoints.length} endpoint(s)`,
    );
    return { submitted: clean.length, skipped: "dry-run", batches: batches.length, results: [] };
  }

  const results: EndpointResult[] = [];
  for (const batch of batches) {
    const body = JSON.stringify({
      host: INDEXNOW_HOST,
      key: INDEXNOW_KEY,
      keyLocation: keyLocation(),
      urlList: batch,
    });
    for (const endpoint of endpoints) {
      const r = await postBatch(endpoint, body, timeoutMs);
      results.push(r);
      const tag = r.ok ? "ok" : `FAIL(${r.error ?? "unknown"})`;
      console.info(
        `[indexnow] ${endpoint} <- ${batch.length} URLs -> ${r.status ?? "no-response"} ${tag} (${r.attempts} attempt${r.attempts === 1 ? "" : "s"})`,
      );
    }
  }
  return { submitted: clean.length, batches: batches.length, results };
}
