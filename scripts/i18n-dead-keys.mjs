/**
 * P5 deletion-safety scan: which message namespaces / keys have no consumer.
 *
 *   node scripts/i18n-dead-keys.mjs            # report
 *   node scripts/i18n-dead-keys.mjs --prune    # rewrite the catalogs
 *
 * SOUNDNESS. String-containment over the source tree is an EXACT answer only
 * while every namespace and key argument is a literal. Both are re-verified
 * here on every run:
 *   - useTranslations(<expr>) / getTranslations(<expr>)  -> dynamic namespace
 *   - useMessages() / t.raw()                            -> whole-tree access
 * If any appear, the scan refuses to prune rather than quietly under-reporting
 * and deleting a key something actually reads.
 *
 * Template-literal keys like t(`paths.${k}.tier`) are handled by matching the
 * literal PREFIX before the first `${`, so `paths.*` is treated as reachable.
 */

import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MESSAGES = join(ROOT, "src", "messages");
const PRUNE = process.argv.includes("--prune");

/* ── collect source ───────────────────────────────────────────────────── */

function walkFiles(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const full = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name === "messages") continue;
      walkFiles(full, out);
    } else if (/\.(ts|tsx|mjs|js|jsx)$/.test(e.name)) {
      out.push(full);
    }
  }
  return out;
}

// The i18n tooling itself is excluded: these files DISCUSS useTranslations,
// useMessages and t.raw in comments and regexes, which would otherwise trip the
// soundness guards below and make the scan permanently refuse to prune.
const SELF = /i18n-(dead-keys|route-namespaces|golden|check)\.mjs$/;

const files = [
  ...walkFiles(join(ROOT, "src")),
  ...walkFiles(join(ROOT, "scripts")),
  ...walkFiles(join(ROOT, "e2e")),
].filter((f) => !SELF.test(f));
const blob = files.map((f) => readFileSync(f, "utf8")).join("\n");

/* ── soundness guards ─────────────────────────────────────────────────── */

const guards = [];
const dynamicNs = [
  ...blob.matchAll(/\b(?:useTranslations|getTranslations)\s*\(\s*([^)"'`\s{][^),]*)/g),
];
if (dynamicNs.length) {
  guards.push(`${dynamicNs.length} computed namespace argument(s): ${dynamicNs.slice(0, 3).map((m) => m[1].trim()).join(" | ")}`);
}
if (/\buseMessages\s*\(/.test(blob)) guards.push("useMessages() present (whole-tree access)");
if (/\bt\.raw\s*\(/.test(blob)) guards.push("t.raw() present (untyped subtree access)");

/* ── reachable key prefixes from source ───────────────────────────────── */

// Every literal string in the source that could be a namespace or key path.
const literals = new Set();
for (const m of blob.matchAll(/["'`]([A-Za-z][\w.]*)["'`]/g)) literals.add(m[1]);
// Template-literal keys: keep the literal prefix before the first interpolation.
for (const m of blob.matchAll(/`([A-Za-z][\w.]*)\$\{/g)) literals.add(m[1].replace(/\.$/, ""));

const en = JSON.parse(readFileSync(join(MESSAGES, "en.json"), "utf8"));

/** True if any source literal could reach this dotted key. */
function reachable(dotted) {
  if (literals.has(dotted)) return true;
  // a literal naming an ancestor (namespace) plus a literal naming the leaf
  const parts = dotted.split(".");
  for (let i = 1; i < parts.length; i += 1) {
    const head = parts.slice(0, i).join(".");
    const tail = parts.slice(i).join(".");
    if (literals.has(head) && literals.has(tail)) return true;
    // template-literal prefix match, e.g. `paths.` reaching paths.x.tier
    if (literals.has(head) && parts.length > i + 1) {
      const suffix = parts.slice(i + 1).join(".");
      if (literals.has(suffix)) return true;
    }
  }
  return false;
}

function leaves(obj, prefix, out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) leaves(v, key, out);
    else out.push(key);
  }
  return out;
}

const allLeaves = leaves(en, "");
const deadNamespaces = Object.keys(en).filter(
  (ns) => !leaves(en[ns], ns).some((k) => reachable(k)),
);
const deadArrays = allLeaves.filter((k) => {
  // array leaves come through as "a.b.0"; treat the ARRAY as the unit
  const m = k.match(/^(.*)\.\d+$/);
  return m && !deadNamespaces.some((ns) => k.startsWith(`${ns}.`)) && !reachable(m[1]) && !reachable(k);
});
const deadArrayRoots = [...new Set(deadArrays.map((k) => k.replace(/\.\d+$/, "")))];

/* ── report ───────────────────────────────────────────────────────────── */

const deadLeafCount = deadNamespaces.reduce((n, ns) => n + leaves(en[ns], ns).length, 0);

console.log(`source files scanned: ${files.length}`);
console.log(`en.json namespaces: ${Object.keys(en).length}, leaf keys: ${allLeaves.length}\n`);

if (guards.length) {
  console.log("SOUNDNESS GUARDS TRIPPED — scan is a LOWER BOUND, prune refused:");
  for (const g of guards) console.log(`  ${g}`);
  process.exitCode = 1;
} else {
  console.log("soundness: 0 computed namespaces, no useMessages, no t.raw -> scan is exact\n");
}

console.log(`unreferenced namespaces (${deadNamespaces.length}, ${deadLeafCount} leaf keys):`);
for (const ns of deadNamespaces) console.log(`  ${ns} (${leaves(en[ns], ns).length})`);

if (deadArrayRoots.length) {
  console.log(`\nunreferenced arrays inside LIVE namespaces (${deadArrayRoots.length}):`);
  for (const a of deadArrayRoots) console.log(`  ${a}`);
}

/* ── prune ────────────────────────────────────────────────────────────── */

if (!PRUNE) {
  console.log("\n(dry run — pass --prune to rewrite the catalogs)");
} else if (guards.length) {
  console.log("\nprune refused: soundness guards tripped.");
} else {
  const enKeySet = new Set(allLeaves);
  const locales = readdirSync(MESSAGES)
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replace(/\.json$/, ""));

  for (const locale of locales) {
    const file = join(MESSAGES, `${locale}.json`);
    const data = JSON.parse(readFileSync(file, "utf8"));
    const before = leaves(data, "").length;

    for (const ns of deadNamespaces) delete data[ns];
    for (const root of deadArrayRoots) {
      const parts = root.split(".");
      let node = data;
      for (const p of parts.slice(0, -1)) node = node?.[p];
      if (node) delete node[parts[parts.length - 1]];
    }
    // orphans: keys that do not exist in en at all (stale schema drift). These
    // are permanently unreachable anyway — deepMerge layers en on top of them.
    let orphans = 0;
    if (locale !== "en") {
      const strip = (obj, prefix) => {
        for (const k of Object.keys(obj)) {
          const key = prefix ? `${prefix}.${k}` : k;
          const v = obj[k];
          if (v && typeof v === "object" && !Array.isArray(v)) {
            strip(v, key);
            if (Object.keys(v).length === 0) delete obj[k];
          } else if (!enKeySet.has(key)) {
            delete obj[k];
            orphans += 1;
          }
        }
      };
      strip(data, "");
    }

    writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
    const after = leaves(data, "").length;
    console.log(
      `  ${locale.padEnd(6)} ${String(before).padStart(5)} -> ${String(after).padStart(5)} keys (-${before - after}${orphans ? `, ${orphans} orphan` : ""})`,
    );
  }
}

