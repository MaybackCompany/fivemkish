// gen-llms-txt.mjs
//
// Regenerates the link sections of public/llms.txt from the real content
// registries (blog posts, learn pillars, compatibility spokes) at build time,
// then verifies that EVERY url in public/llms*.txt resolves to a route the
// sitemap actually emits. Any llms.txt url not in the sitemap route set fails
// the build with a non-zero exit code, so a renamed/removed page can never
// silently ship a hard-404 in llms.txt again.
//
// Dependency-free: Node built-ins only, ESM. Reads the .tsx/.ts registries as
// text and extracts slugs with regex rather than importing them, so it runs
// without a TS toolchain and picks up new posts/pillars automatically at build.

import { readFile, writeFile, readdir } from "node:fs/promises";
// Sync read for the small registry parses below (LOCALIZED_PATHS, LOCALE_META):
// they run inside buildSitemapRouteSet, which is called from sync code paths.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://fivemcoach.com").replace(/\/$/, "");
const DEFAULT_LOCALE = "en";
// localePrefix "as-needed" (2026-08-10): the default locale is unprefixed —
// grounding URLs must name the canonical (bare) URL space, and this script's
// live-URL validation would fail against /en/* once those became redirects.
const BASE = SITE_URL;

const POSTS_PATH = join(ROOT, "src/content/blog/posts.tsx");
const REGISTRY_PATH = join(ROOT, "src/content/learn/registry.ts");
// Canonical route registry (ADR 0002 candidate 02). STATIC_SITEMAP_PAGES,
// PUBLIC_PAGE_PATHS and PRIVATE_PATHS all live here now; the sitemap/robots/
// proxy import them. Parsed as text (no TS toolchain) like the other registries.
const PUBLIC_ROUTES_PATH = join(ROOT, "src/lib/public-routes.ts");
const LLMS_PATH = join(ROOT, "public/llms.txt");
const PUBLIC_DIR = join(ROOT, "public");

const MARKER_START = "<!-- LLMS-TXT:GENERATED-LINKS:START -->";
const MARKER_END = "<!-- LLMS-TXT:GENERATED-LINKS:END -->";

// Frameworks + alphabetical pair slugs are deterministic (mirror of
// content/compatibility/registry.ts: 4 frameworks, C(4,2)=6 pairs).
const FRAMEWORK_SLUGS = ["esx", "qbcore", "qbox", "standalone"];

// Hand-pinned DB-backed blog posts (Blog OS rows, NOT posts.tsx entries).
// The real sitemap emits published DB articles via publishedArticleSlugs()
// (src/app/sitemap.ts dbEntries), but this generator mirrors the sitemap from
// code registries only, so DB posts are invisible to it. Each entry here is
// merged into the generated Key Guides section AND the verifier's route set
// (both are legitimate: the slug IS in the live sitemap). Keep this list tiny;
// only consolidation winners that must be citable in llms.txt. Before adding a
// slug, verify the post is live and published (curl /en/blog/<slug> -> 200).
const PINNED_DB_POSTS = [
  {
    slug: "how-to-migrate-esx-to-qbcore",
    title: "How to Migrate a FiveM Server from ESX to QBCore",
  },
];

/** Every {slug,title} pair defined in a code-first registry file. */
function extractSlugTitles(source) {
  // Matches a `slug: "..."` followed (within the same object, possibly across
  // lines) by the next `title: "..."`. Non-greedy so it binds each slug to its
  // own title. Handles escaped quotes inside the title.
  const re = /slug:\s*"([^"]+)"[\s\S]*?title:\s*"((?:[^"\\]|\\.)*)"/g;
  const out = [];
  const seen = new Set();
  let m;
  while ((m = re.exec(source)) !== null) {
    const slug = m[1];
    if (seen.has(slug)) continue;
    seen.add(slug);
    out.push({ slug, title: unescapeJs(m[2]) });
  }
  return out;
}

function unescapeJs(s) {
  return s
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/\\n/g, " ")
    .replace(/\\\\/g, "\\")
    .replace(/\s+/g, " ")
    .trim();
}

/** Slugs of the pillar objects only (registry.ts also holds LEARN_HUB, which
 *  has no slug, and PillarSection titles, which have no slug — so pairing
 *  slug→title is safe here). */
function compatibilityPairSlugs() {
  const pairs = [];
  for (let i = 0; i < FRAMEWORK_SLUGS.length; i++) {
    for (let j = i + 1; j < FRAMEWORK_SLUGS.length; j++) {
      pairs.push([FRAMEWORK_SLUGS[i], FRAMEWORK_SLUGS[j]].sort().join("-vs-"));
    }
  }
  return pairs;
}

function frameworkLabel(slug) {
  return { esx: "ESX", qbcore: "QBCore", qbox: "QBox", standalone: "Standalone" }[slug] ?? slug;
}

function renderGeneratedSections({ pillars, posts, frameworks, pairs }) {
  const lines = [];
  lines.push(MARKER_START);
  lines.push("## Learn pillars");
  lines.push("");
  for (const { slug, title } of pillars) {
    lines.push(`- [${title}](${BASE}/learn/${slug})`);
  }
  lines.push("");
  lines.push("## Framework compatibility");
  lines.push("");
  for (const slug of frameworks) {
    lines.push(`- [${frameworkLabel(slug)}](${BASE}/compatibility/framework/${slug})`);
  }
  for (const slug of pairs) {
    const [a, b] = slug.split("-vs-");
    lines.push(`- [${frameworkLabel(a)} vs ${frameworkLabel(b)}](${BASE}/compatibility/${slug})`);
  }
  lines.push("");
  lines.push("## Key Guides");
  lines.push("");
  for (const { slug, title } of posts) {
    lines.push(`- [${title}](${BASE}/blog/${slug})`);
  }

  // Localized editions.
  //
  // Everything above stays /en on purpose: a retrieval engine should ground on
  // ONE canonical edition rather than pick between five near-identical ones.
  // This block exists so it can still ANSWER "is this available in Spanish?"
  // and cite the right URL when the user asked in Spanish.
  //
  // Driven by LOCALIZED_PATHS, so it can only ever list a page that is really
  // translated, indexable and hreflang-advertised.
  const localized = parseLocalizedPaths();
  const labels = parseLocaleLabels();
  const byLocale = new Map();
  for (const [path, locales] of Object.entries(localized)) {
    for (const locale of locales) {
      if (!byLocale.has(locale)) byLocale.set(locale, []);
      byLocale.get(locale).push(path);
    }
  }
  if (byLocale.size) {
    lines.push("");
    lines.push("## Localized editions");
    lines.push("");
    lines.push(
      "English is canonical. These pages are also published in full translation:",
    );
    lines.push("");
    for (const locale of [...byLocale.keys()].sort()) {
      const label = labels[locale] ?? locale;
      const urls = byLocale
        .get(locale)
        .sort()
        .map((p) => `${SITE_URL}/${locale}${p === "/" ? "" : p}`)
        .map((u) => `  - ${u}`);
      lines.push(`- ${label} (${locale}):`);
      lines.push(...urls);
    }
  }

  lines.push(MARKER_END);
  return lines.join("\n");
}

/** Isolate the body of an `export const NAME ... = [ ... ];` array literal from
 *  registry source text. Anchors on the assignment so a leading type annotation
 *  (`NAME: readonly Foo[] =`) is not mistaken for the data. Returns "" if the
 *  export is not found. */
function arrayLiteralBody(source, name) {
  const block = source.match(
    new RegExp(`\\b${name}\\b[^=]*=\\s*\\[([\\s\\S]*?)\\]\\s*;`),
  );
  return block ? block[1] : "";
}

/** Static page paths the sitemap emits (parsed from STATIC_SITEMAP_PAGES in the
 *  shared registry public-routes.ts — sitemap.ts now derives its list from it). */
function extractStaticPaths(routesSource) {
  const region = arrayLiteralBody(routesSource, "STATIC_SITEMAP_PAGES") || routesSource;
  const re = /path:\s*"([^"]*)"/g;
  const out = new Set();
  let m;
  while ((m = re.exec(region)) !== null) {
    out.add(m[1]); // "" (home) or "/pricing" etc.
  }
  return out;
}

/** The bare string entries of a `NAME = [ "a", "b", ... ]` array (e.g.
 *  PUBLIC_PAGE_PATHS, PRIVATE_PATHS). `// comment` text is stripped per line
 *  first so a quoted phrase inside a comment (e.g. // "7 Deadly ... Mistakes")
 *  is not mistaken for an entry. */
function extractStringList(routesSource, name) {
  const region = arrayLiteralBody(routesSource, name)
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
  const re = /"([^"]*)"/g;
  const out = [];
  let m;
  while ((m = re.exec(region)) !== null) out.push(m[1]);
  return out;
}

/** Mirror of proxy.ts isPublicPagePath: exact-match for "/", prefix-match
 *  otherwise. `unprefixed` is a locale-stripped path. */
function isPublicPagePath(unprefixed, publicPaths) {
  return publicPaths.some((p) =>
    p === "/" ? unprefixed === "/" : unprefixed.startsWith(p),
  );
}

/** Mirror of robots glob semantics for the build guard: a trailing "*" is a
 *  prefix match on the remainder; a bare literal blocks that exact path. */
function isPrivatePath(path, privatePaths) {
  return privatePaths.some((pattern) =>
    pattern.endsWith("*")
      ? path.startsWith(pattern.slice(0, -1))
      : path === pattern,
  );
}

/** Route-registry invariants (ADR 0002 candidate 02). Fails the build if the
 *  registry drifts so a sitemap URL becomes auth-gated or crawler-blocked:
 *   1. sitemap ⊆ public  — every emitted static URL is loadable by an anon
 *      crawler (proxy would not 307/404 it).
 *   2. sitemap ∩ private = ∅ — the sitemap never advertises a robots-disallowed
 *      (noindex) URL.
 *  (llms ⊆ sitemap is enforced separately by the dead-link check in main().) */
function checkRouteRegistry({ staticPaths, publicPaths, privatePaths }) {
  const violations = [];
  for (const raw of staticPaths) {
    const path = raw === "" ? "/" : raw;
    if (!isPublicPagePath(path, publicPaths)) {
      violations.push(
        `sitemap static route "${path}" is NOT auth-public (no PUBLIC_PAGE_PATHS prefix matches) — the proxy would gate crawlers.`,
      );
    }
    if (isPrivatePath(path, privatePaths)) {
      violations.push(
        `sitemap static route "${path}" is DISALLOWED by a PRIVATE_PATHS entry — a noindex URL must not be in the sitemap.`,
      );
    }
  }
  return violations;
}

/** Build the full set of absolute urls the sitemap route table can produce
 *  for the content llms.txt links against (static pages + blog + learn +
 *  compatibility). This is the allowlist the check validates against. */
function buildSitemapRouteSet({ staticPaths, pillars, posts, frameworks, pairs }) {
  const set = new Set();
  for (const p of staticPaths) set.add(`${BASE}${p}`);
  for (const { slug } of posts) set.add(`${BASE}/blog/${slug}`);
  for (const { slug } of pillars) set.add(`${BASE}/learn/${slug}`);
  set.add(`${BASE}/compatibility`);
  for (const slug of frameworks) set.add(`${BASE}/compatibility/framework/${slug}`);
  for (const slug of pairs) set.add(`${BASE}/compatibility/${slug}`);

  // Localized editions. Without these the allowlist is /en-only while
  // extractLlmsUrls() matches ANY fivemcoach.com URL, so adding a single /es/
  // link to llms.txt failed the build outright — llms.txt could never mention
  // a translated page at all.
  //
  // Only paths registered in LOCALIZED_PATHS are added, which is the same gate
  // the sitemap and hreflang use, so this cannot advertise an untranslated URL.
  for (const [path, locales] of Object.entries(parseLocalizedPaths())) {
    const suffix = path === "/" ? "" : path;
    for (const locale of locales) set.add(`${SITE_URL}/${locale}${suffix}`);
  }
  return set;
}

/** LOCALIZED_PATHS, parsed as text like the other registries here. */
function parseLocalizedPaths() {
  const src = readFileSync(PUBLIC_ROUTES_PATH, "utf8");
  const block = src.match(/export const LOCALIZED_PATHS[^=]*=\s*\{([\s\S]*?)\n\}/);
  if (!block) return {};
  const out = {};
  for (const m of block[1].matchAll(/["']([^"']+)["']\s*:\s*\[([^\]]*)\]/g)) {
    out[m[1]] = [...m[2].matchAll(/["']([\w-]+)["']/g)].map((x) => x[1]);
  }
  return out;
}

/** Native-language labels for the localized-editions block. */
function parseLocaleLabels() {
  const src = readFileSync(join(ROOT, "src/i18n/config.ts"), "utf8");
  const out = {};
  for (const m of src.matchAll(
    /^\s*["']?([\w-]+)["']?:\s*\{[^}]*?nativeLabel:\s*["']([^"']+)["']/gm,
  )) {
    out[m[1]] = m[2];
  }
  return out;
}

/** Every fivemcoach.com url referenced in an llms*.txt file. */
function extractLlmsUrls(text) {
  const re = /https:\/\/fivemcoach\.com[^\s)\]]+/g;
  const out = new Set();
  let m;
  while ((m = re.exec(text)) !== null) {
    // Strip trailing punctuation that markdown link syntax can leave attached.
    out.add(m[0].replace(/[.,;]+$/, ""));
  }
  return out;
}

async function listLlmsFiles() {
  const entries = await readdir(PUBLIC_DIR);
  return entries.filter((f) => /^llms.*\.txt$/i.test(f)).map((f) => join(PUBLIC_DIR, f));
}

async function main() {
  const [postsSrc, registrySrc, routesSrc, llmsTxt] = await Promise.all([
    readFile(POSTS_PATH, "utf8"),
    readFile(REGISTRY_PATH, "utf8"),
    readFile(PUBLIC_ROUTES_PATH, "utf8"),
    readFile(LLMS_PATH, "utf8"),
  ]);

  const registryPosts = extractSlugTitles(postsSrc);
  // DB-backed pins join the registry posts (deduped by slug in case a pinned
  // post is ever promoted into posts.tsx) for both the Key Guides render and
  // the sitemap-mirror route set below.
  const posts = [
    ...registryPosts,
    ...PINNED_DB_POSTS.filter((p) => !registryPosts.some((r) => r.slug === p.slug)),
  ];
  const pillars = extractSlugTitles(registrySrc);
  const frameworks = FRAMEWORK_SLUGS;
  const pairs = compatibilityPairSlugs();

  if (registryPosts.length === 0) throw new Error("gen-llms-txt: no blog posts parsed from posts.tsx");
  if (pillars.length === 0) throw new Error("gen-llms-txt: no learn pillars parsed from registry.ts");

  // 0) Route-registry invariants: fail fast if the shared public-routes.ts
  //    registry drifts (a sitemap URL becomes auth-gated or crawler-blocked).
  const staticPaths = extractStaticPaths(routesSrc);
  const publicPaths = extractStringList(routesSrc, "PUBLIC_PAGE_PATHS");
  const privatePaths = extractStringList(routesSrc, "PRIVATE_PATHS");
  if (staticPaths.size === 0)
    throw new Error("gen-llms-txt: no STATIC_SITEMAP_PAGES parsed from public-routes.ts");
  if (publicPaths.length === 0)
    throw new Error("gen-llms-txt: no PUBLIC_PAGE_PATHS parsed from public-routes.ts");
  if (privatePaths.length === 0)
    throw new Error("gen-llms-txt: no PRIVATE_PATHS parsed from public-routes.ts");
  const routeViolations = checkRouteRegistry({ staticPaths, publicPaths, privatePaths });
  if (routeViolations.length > 0) {
    console.error(
      `\ngen-llms-txt: ${routeViolations.length} route-registry invariant violation(s) in src/lib/public-routes.ts:\n` +
        routeViolations.map((v) => `  - ${v}`).join("\n") +
        "\n",
    );
    process.exit(1);
  }

  // 1) Regenerate the link sections between the markers.
  if (!llmsTxt.includes(MARKER_START) || !llmsTxt.includes(MARKER_END)) {
    throw new Error(
      `gen-llms-txt: markers ${MARKER_START} / ${MARKER_END} not found in public/llms.txt`,
    );
  }
  const generated = renderGeneratedSections({ pillars, posts, frameworks, pairs });
  const before = llmsTxt.slice(0, llmsTxt.indexOf(MARKER_START));
  const after = llmsTxt.slice(llmsTxt.indexOf(MARKER_END) + MARKER_END.length);
  const next = `${before}${generated}${after}`;
  if (next !== llmsTxt) {
    await writeFile(LLMS_PATH, next, "utf8");
    console.log("gen-llms-txt: regenerated link sections in public/llms.txt");
  } else {
    console.log("gen-llms-txt: public/llms.txt already up to date");
  }

  // 2) Fail the build if any llms*.txt url is not in the sitemap route set.
  //    staticPaths was parsed from the registry in step 0.
  const routeSet = buildSitemapRouteSet({ staticPaths, pillars, posts, frameworks, pairs });

  const llmsFiles = await listLlmsFiles();
  const dead = [];
  for (const file of llmsFiles) {
    const text = file === LLMS_PATH ? next : await readFile(file, "utf8");
    for (const url of extractLlmsUrls(text)) {
      // A #fragment never creates a new HTTP route, so validate the hash link
      // against its base page (e.g. /en#pricing -> /en). Home page
      // "https://fivemcoach.com/en" == BASE (STATIC_PAGES path "").
      const normalized = url.replace(/#.*$/, "").replace(/\/$/, "");
      if (!routeSet.has(normalized)) {
        dead.push(`${file.replace(ROOT + "\\", "").replace(ROOT + "/", "")}  ->  ${url}`);
      }
    }
  }

  if (dead.length > 0) {
    console.error(
      `\ngen-llms-txt: ${dead.length} llms.txt url(s) are NOT in the sitemap route set:\n` +
        dead.map((d) => `  - ${d}`).join("\n") +
        "\n\nFix the slug in the source registry or remove the url from llms.txt.\n",
    );
    process.exit(1);
  }

  console.log(
    `gen-llms-txt: verified ${routeSet.size} routes; all llms.txt urls resolve. ` +
      `(${posts.length} posts, ${pillars.length} pillars, ${frameworks.length + pairs.length + 1} compatibility pages)`,
  );
}

main().catch((err) => {
  console.error("gen-llms-txt failed:", err.message);
  process.exit(1);
});

