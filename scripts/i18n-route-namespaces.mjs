/**
 * P0: transitive route -> message-namespace map.
 *
 *   node scripts/i18n-route-namespaces.mjs            # table
 *   node scripts/i18n-route-namespaces.mjs --json     # machine-readable
 *
 * Answers the question the i18n parity test (P6) has to ask: "which
 * namespaces does THIS route actually render?" Walking the import graph is the
 * only honest way — a route's own page.tsx is usually not where the
 * translations are; the homepage pulls 19 namespaces through 187 files.
 *
 * Without this, "is /es/pricing fully translated?" degrades to "is es.json the
 * same size as en.json?", which is how de/pt-BR ended up registered while
 * still serving English.
 *
 * SOUNDNESS: literal-argument extraction is exact ONLY while no call site
 * passes a computed namespace. That invariant holds today (0 hits for
 * useTranslations(<expr>), useMessages, t.raw) and this script re-checks it on
 * every run — see the `dynamic` field. If it ever becomes non-empty the map is
 * a lower bound and the parity test must fail loudly rather than under-check.
 *
 * Dependency-free (node:fs only): runs in prebuild, in CI, and on the prod box
 * without a build, a dev server, or a browser.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "src");
const APP_LOCALE_DIR = join(SRC, "app", "[locale]");
const EXTS = [".tsx", ".ts", ".jsx", ".js"];

/* ── module resolution ────────────────────────────────────────────────── */

function resolveModule(spec, fromFile) {
  let base;
  if (spec.startsWith("@/")) base = join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = resolve(dirname(fromFile), spec);
  else return null; // bare package import: not ours to walk

  for (const ext of EXTS) {
    const candidate = base + ext;
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  if (existsSync(base) && statSync(base).isDirectory()) {
    for (const ext of EXTS) {
      const candidate = join(base, `index${ext}`);
      if (existsSync(candidate)) return candidate;
    }
  }
  if (existsSync(base) && statSync(base).isFile()) return base;
  return null;
}

const IMPORT_RE = /(?:import|export)\s(?:[\s\S]*?)\sfrom\s*["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|import\s*["']([^"']+)["']/g;

function importsOf(source) {
  const out = [];
  for (const m of source.matchAll(IMPORT_RE)) {
    out.push(m[1] ?? m[2] ?? m[3]);
  }
  return out.filter(Boolean);
}

/* ── namespace extraction ─────────────────────────────────────────────── */

// useTranslations("ns") / getTranslations("ns")
const LITERAL_RE = /\b(?:useTranslations|getTranslations)\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/g;
// getTranslations({ locale, namespace: "ns" })
const OBJECT_RE = /\b(?:useTranslations|getTranslations)\s*\(\s*\{[^}]*?namespace\s*:\s*["'`]([^"'`]+)["'`]/g;
// anything else passed as the first argument = computed namespace
const CALL_RE = /\b(?:useTranslations|getTranslations)\s*\(\s*([^)]*)/g;

function namespacesIn(source) {
  const literal = new Set();
  const dynamic = [];

  for (const m of source.matchAll(LITERAL_RE)) literal.add(m[1]);
  for (const m of source.matchAll(OBJECT_RE)) literal.add(m[1]);

  for (const m of source.matchAll(CALL_RE)) {
    const arg = m[1].trim();
    if (arg === "" || arg.startsWith(")")) continue; // useTranslations()
    if (/^["'`]/.test(arg)) continue; // literal, already captured
    if (arg.startsWith("{")) {
      // object form: namespace either literal (captured) or computed
      if (!/namespace\s*:\s*["'`]/.test(arg)) dynamic.push(arg.replace(/\s+/g, " ").slice(0, 60));
      continue;
    }
    dynamic.push(arg.replace(/\s+/g, " ").slice(0, 60));
  }
  return { literal, dynamic };
}

/* ── transitive walk ──────────────────────────────────────────────────── */

const fileCache = new Map();
function readSource(file) {
  if (!fileCache.has(file)) fileCache.set(file, readFileSync(file, "utf8"));
  return fileCache.get(file);
}

function walk(entryFiles) {
  const seen = new Set();
  const namespaces = new Set();
  const dynamic = [];
  const queue = [...entryFiles];

  while (queue.length) {
    const file = queue.pop();
    if (!file || seen.has(file)) continue;
    seen.add(file);

    const source = readSource(file);
    const found = namespacesIn(source);
    for (const ns of found.literal) namespaces.add(ns);
    for (const d of found.dynamic) dynamic.push(`${relative(ROOT, file)}: ${d}`);

    for (const spec of importsOf(source)) {
      const target = resolveModule(spec, file);
      if (target && !seen.has(target)) queue.push(target);
    }
  }
  return { files: seen.size, namespaces: [...namespaces].sort(), dynamic };
}

/* ── route discovery ──────────────────────────────────────────────────── */

/** URL path for an app-router page file, with (route groups) stripped. */
function urlPathFor(pageFile) {
  const rel = relative(APP_LOCALE_DIR, dirname(pageFile)).split(/[\\/]/);
  const segments = rel.filter((s) => s && !(s.startsWith("(") && s.endsWith(")")));
  return segments.length ? `/${segments.join("/")}` : "/";
}

/** Ancestor layout.tsx files, outermost first. Layouts render on every child
 *  route, so their namespaces belong to the route's set. */
function layoutChain(pageFile) {
  const chain = [];
  let dir = dirname(pageFile);
  const stop = dirname(APP_LOCALE_DIR);
  while (dir.startsWith(stop) && dir !== stop) {
    for (const ext of EXTS) {
      const candidate = join(dir, `layout${ext}`);
      if (existsSync(candidate)) { chain.unshift(candidate); break; }
    }
    dir = dirname(dir);
  }
  const rootLayout = join(SRC, "app", "layout.tsx");
  if (existsSync(rootLayout)) chain.unshift(rootLayout);
  return chain;
}

function findPages(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) findPages(full, out);
    else if (/^page\.(tsx|ts|jsx|js)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function buildMap() {
  const map = {};
  for (const pageFile of findPages(APP_LOCALE_DIR)) {
    const path = urlPathFor(pageFile);
    if (path.includes("[")) continue; // dynamic segments: not a fixed registry path
    const entries = [...layoutChain(pageFile), pageFile];
    const { files, namespaces, dynamic } = walk(entries);
    map[path] = { page: relative(ROOT, pageFile), files, namespaces, dynamic };
  }
  return map;
}

/* ── main ─────────────────────────────────────────────────────────────── */

const map = buildMap();

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(map, null, 2));
} else {
  const TARGETS = [
    "/", "/pricing", "/for/server-owners", "/for/developers", "/services",
    "/about", "/compare", "/custom-fivem-scripts", "/hire-fivem-developer",
    "/contact", "/quiz", "/audit",
  ];
  console.log("path                      files  namespaces");
  console.log("------------------------  -----  ----------");
  for (const path of TARGETS) {
    const row = map[path];
    if (!row) { console.log(`${path.padEnd(24)}  MISSING`); continue; }
    const list = row.namespaces.length ? row.namespaces.join(", ") : "(none)";
    console.log(`${path.padEnd(24)}  ${String(row.files).padStart(5)}  ${row.namespaces.length}: ${list}`);
  }

  const allDynamic = Object.values(map).flatMap((r) => r.dynamic);
  console.log(`\nroutes mapped: ${Object.keys(map).length}`);
  if (allDynamic.length) {
    console.log(`\nWARNING: ${allDynamic.length} computed namespace argument(s) found.`);
    console.log("The map is a LOWER BOUND while these exist:");
    for (const d of [...new Set(allDynamic)]) console.log(`  ${d}`);
    process.exitCode = 1;
  } else {
    console.log("computed namespace arguments: 0 (map is exact)");
  }
}

export { buildMap };

