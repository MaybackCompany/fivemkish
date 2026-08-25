/**
 * Build gate: every internal link target actually exists.
 *
 *   node scripts/check-route-links.mjs
 *
 * Runs in `prebuild`, so it blocks `next build` rather than reporting after a
 * deploy.
 *
 * The failure this prevents, observed live on 2026-08-06: next.config.ts kept a
 * permanent redirect from /members/* to /community long after that route was
 * deleted. `tsc --noEmit` exited 0 and all 380 tests passed, because neither
 * knows what a route is — a redirect destination and an href are just strings.
 * Signed-out visitors bounced to sign-in and the redirect looked healthy; a
 * signed-in visitor landed on a 404. The same blind spot left the blog-wide
 * "Start Server X-Ray" CTA pointing at /#audit, an anchor id that exists
 * nowhere, on every post that did not match an earlier branch.
 *
 * Five assertions:
 *   1. any redirect destinations still declared in next.config.ts resolve
 *   2. internal <Link href> / href="" targets resolve to a real route
 *   3. #anchors resolve to an id rendered somewhere in src/
 *   4. navigation-like object fields used by emails, seeds, and CTAs resolve
 *   5. every destination in the legacy redirect registry resolves
 *
 * Dependency-free regex-over-source, same approach as check-localized-routes.mjs:
 * this has to run in prebuild without importing the TS app graph.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

/* ── walk ─────────────────────────────────────────────────────────────── */

const SKIP_DIRS = new Set(["node_modules", ".next", ".git", "generated"]);

function walk(dir, out = []) {
  for (const entry of readdirSync(join(ROOT, dir))) {
    if (SKIP_DIRS.has(entry) || entry.startsWith(".next-")) continue;
    const rel = `${dir}/${entry}`;
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

/* ── 1. enumerate real routes from the App Router tree ────────────────── */

/**
 * A route pattern is the page's directory path with route groups removed and
 * dynamic segments turned into matchers. `[locale]` is dropped: locale prefixes
 * are validated by check-localized-routes.mjs, and links are written both with
 * and without one.
 */
/** Next's file-convention routes, which emit a URL with no page.tsx. */
const SPECIAL_FILE_ROUTES = {
  "src/app/sitemap.ts": "/sitemap.xml",
  "src/app/robots.ts": "/robots.txt",
  "src/app/manifest.ts": "/manifest.webmanifest",
};

function routePatterns() {
  const patterns = new Set();
  for (const file of walk("src/app")) {
    if (SPECIAL_FILE_ROUTES[file]) {
      patterns.add(SPECIAL_FILE_ROUTES[file]);
      continue;
    }
    const name = file.split("/").pop();
    if (name !== "page.tsx" && name !== "page.ts" && name !== "route.ts") continue;
    const segments = file
      .replace(/^src\/app\//, "")
      .replace(/\/(page|route)\.tsx?$/, "")
      .split("/")
      .filter((s) => s && !/^\(.+\)$/.test(s) && s !== "[locale]");
    patterns.add("/" + segments.join("/"));
  }
  patterns.add("/"); // src/app/[locale]/page.tsx collapses to ""
  patterns.delete("");
  return [...patterns];
}

const PATTERNS = routePatterns();

/**
 * Does `path` match a route pattern?
 *   [slug]      one segment
 *   [...slug]   one or more segments
 *   [[...slug]] zero or more segments
 */
function routeExists(path) {
  const want = path.replace(/\/+$/, "").split("/").filter(Boolean);
  return PATTERNS.some((pattern) => {
    const have = pattern.split("/").filter(Boolean);
    for (let i = 0; i < have.length; i += 1) {
      const seg = have[i];
      if (/^\[\[\.\.\..+\]\]$/.test(seg)) return want.length >= i; // optional catch-all
      if (/^\[\.\.\..+\]$/.test(seg)) return want.length > i; // required catch-all
      if (i >= want.length) return false;
      if (/^\[.+\]$/.test(seg)) continue; // dynamic: matches any one segment
      if (seg !== want[i]) return false;
    }
    return have.length === want.length;
  });
}

/** Static assets are served from public/ and have no route file. */
const PUBLIC_FILES = new Set(walk("public").map((f) => "/" + relative("public", f).split(sep).join("/")));

/* ── 2. collect every id="..." rendered anywhere in src ───────────────── */

const SOURCE_FILES = walk("src").filter((f) => /\.(tsx?|mdx?)$/.test(f));

const ANCHOR_IDS = new Set();
for (const file of SOURCE_FILES) {
  const src = read(file);
  for (const m of src.matchAll(/\bid=["']([\w-]+)["']/g)) ANCHOR_IDS.add(m[1]);
  for (const m of src.matchAll(/\bid=\{["']([\w-]+)["']\}/g)) ANCHOR_IDS.add(m[1]);
}

/* ── 3. paths rewritten or redirected before routing ──────────────────── */

/**
 * src/proxy.ts is the live middleware and rewrites some paths before the App
 * Router sees them, so a link to one of those is valid even with no page file.
 * Parsed rather than hardcoded so the exemption cannot rot.
 */
function proxyHandledPaths() {
  const src = read("src/proxy.ts");
  const out = new Set();
  for (const m of src.matchAll(/["'](\/[a-z0-9-]+(?:\/[a-z0-9-]+)*)["']\s*(?:,|\)|\])/gi)) {
    out.add(m[1]);
  }
  return out;
}

const PROXY_PATHS = proxyHandledPaths();

/* ── assertions ───────────────────────────────────────────────────────── */

const failures = [];
let checkedRedirects = 0;
let checkedLinks = 0;
let checkedObjectTargets = 0;
let checkedAnchors = 0;

const LOCALE_PREFIX = /^\/(?:en|es|fr|de|pt-BR)(?=\/|$)/;

/** Strip a locale prefix, the :locale placeholder used in next.config rules, and any query. */
function normalize(path) {
  return path
    .replace(/\?.*$/, "")
    .replace(/^\/:locale/, "")
    .replace(LOCALE_PREFIX, "")
    .replace(/:path\*?/g, "")
    .replace(/\/+$/, "") || "/";
}

function checkTarget(raw, where, kind) {
  const [pathPart, hash] = raw.split("#");
  const path = normalize(pathPart);

  if (path !== "/" && !routeExists(path) && !PROXY_PATHS.has(path) && !PUBLIC_FILES.has(path)) {
    failures.push(`${where}\n      ${kind} -> "${raw}" but no route matches "${path}"`);
    return;
  }
  if (hash) {
    checkedAnchors += 1;
    if (!ANCHOR_IDS.has(hash)) {
      failures.push(`${where}\n      ${kind} -> "${raw}" but no id="${hash}" is rendered anywhere in src/`);
    }
  }
}

/* 1. Optional redirect destinations in next.config.ts. The canonical legacy
 * redirect registry now owns launch redirects, so no redirects hook is valid. */
{
  const src = read("next.config.ts");
  if (/\basync\s+redirects\s*\(\)/.test(src)) {
    const block = src.match(/async redirects\(\)[\s\S]*?\n {2}\},/);
    if (!block) {
      console.error("check-route-links: could not parse redirects() from next.config.ts");
      process.exit(1);
    }
    for (const m of block[0].matchAll(/destination:\s*["'](\/[^"']*)["']/g)) {
      checkedRedirects += 1;
      checkTarget(m[1], "next.config.ts redirects()", "destination");
    }
  }
}

/* 2 + 3. internal hrefs across the source tree */
for (const file of SOURCE_FILES) {
  if (file.startsWith("src/app/api/")) continue; // JSON payloads, not navigation
  const src = read(file);
  // Both the JSX attribute (href="/x") and the object property (href: "/x").
  // The blog-wide default CTA is the latter, and it is exactly the one that
  // shipped pointing at /#audit on every post.
  for (const m of src.matchAll(/href\s*[=:]\s*(?:\{)?["'`](\/[^"'`{}\s]*)["'`]/g)) {
    const raw = m[1];
    if (raw.startsWith("//")) continue; // protocol-relative external
    if (/\$\{/.test(raw)) continue; // interpolated: not statically checkable
    checkedLinks += 1;
    checkTarget(raw, `${file}`, "href");
  }
}

/* 4. navigation-like object fields outside JSX, including email/seed CTAs. */
const CONTRACT_FILES = [
  ...SOURCE_FILES,
  ...walk("scripts").filter((f) => /\.(?:[cm]?js|tsx?)$/.test(f)),
  ...walk("prisma").filter((f) => /\.(?:[cm]?js|tsx?)$/.test(f)),
];
for (const file of CONTRACT_FILES) {
  const src = read(file);
  for (const m of src.matchAll(
    /\b(?:actionUrl|ctaHref|ctaUrl|returnUrl|successUrl|cancelUrl)\s*:\s*["'`](\/[^"'`{}\s]*)["'`]/g,
  )) {
    const raw = m[1];
    if (raw.startsWith("//") || /\$\{/.test(raw)) continue;
    checkedObjectTargets += 1;
    checkTarget(raw, file, "object target");
  }
}

/* 5. destinations in the exact and prefix legacy redirect registries. */
{
  const src = read("src/lib/legacy-redirects.ts");
  for (const m of src.matchAll(/(?:target\s*:|["'][^"']+["']\s*:)\s*["'`](\/[^"'`{}\s]*)["'`]/g)) {
    checkedRedirects += 1;
    checkTarget(m[1], "src/lib/legacy-redirects.ts", "legacy destination");
  }
}

/* ── report ───────────────────────────────────────────────────────────── */

if (failures.length) {
  console.error("check-route-links: FAILED\n");
  for (const f of failures) console.error(`  ${f}`);
  console.error(
    `\n${failures.length} broken internal target(s).` +
      "\nA redirect or href pointing at a deleted route still typechecks and still" +
      "\npasses the test suite — nothing else in this repo knows what a route is." +
      "\nEither restore the target, repoint the link, or drop the rule.",
  );
  process.exit(1);
}

console.log(
  `check-route-links: ${PATTERNS.length} route(s), ` +
    `${checkedRedirects} redirect destination(s), ${checkedLinks} href(s), ` +
    `${checkedObjectTargets} object target(s), ` +
    `${checkedAnchors} anchor(s) OK`,
);
