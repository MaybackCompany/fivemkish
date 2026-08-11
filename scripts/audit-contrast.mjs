#!/usr/bin/env node
/**
 * Landing color contrast audit — both themes.
 *
 * Parses CSS custom properties from landing-v2.css for the dark (`:root,
 * [data-theme="dark"]`) and light (`[data-theme="light"]`) blocks, then checks
 * WCAG 2.1 contrast for the text/background/accent pairs that actually appear
 * on the landing page. Fails (exit 1) if any normal-text pair drops below AA.
 *
 * Usage: node scripts/audit-contrast.mjs
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CSS_PATH = resolve(__dirname, "../src/components/landing-v2/landing-v2.css");

const AA_NORMAL = 4.5;
const AA_LARGE = 3.0;

/** @param {string} hex @returns {number} relative luminance */
function luminance(hex) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const ch = [0, 2, 4].map((i) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** @param {string} a @param {string} b @returns {number} contrast ratio */
function ratio(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** Extract `--name: #hex;` tokens from a CSS block delimited by `selector { ... }`. */
function parseBlock(css, selector) {
  const start = css.indexOf(selector);
  if (start === -1) throw new Error(`Selector not found: ${selector}`);
  const open = css.indexOf("{", start);
  const close = css.indexOf("}", open);
  const body = css.slice(open + 1, close);
  /** @type {Record<string,string>} */
  const tokens = {};
  for (const m of body.matchAll(/(--[\w-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
    tokens[m[1]] = m[2];
  }
  return tokens;
}

const css = readFileSync(CSS_PATH, "utf8");
const themes = {
  dark: parseBlock(css, ':root, [data-theme="dark"]'),
  light: parseBlock(css, '[data-theme="light"]'),
};

/**
 * Pairs that appear on the page. `large: true` = text is >=18px or >=14px bold,
 * so AA-large (3:1) applies instead of 4.5:1.
 * @type {Array<{fg:string,bg:string,label:string,large?:boolean}>}
 */
const PAIRS = [
  { fg: "--text", bg: "--bg", label: "body text on bg" },
  { fg: "--text", bg: "--surface", label: "body text on surface" },
  { fg: "--text", bg: "--surface-2", label: "body text on surface-2" },
  { fg: "--text-mute", bg: "--bg", label: "muted text on bg" },
  { fg: "--text-mute", bg: "--surface", label: "muted text on surface" },
  { fg: "--text-mute", bg: "--surface-2", label: "muted text on surface-2" },
  { fg: "--text-dim", bg: "--bg", label: "dim text on bg" },
  { fg: "--text-dim", bg: "--surface", label: "dim text on surface" },
  { fg: "--text-dim", bg: "--surface-2", label: "dim text on surface-2" },
  { fg: "--orange-text", bg: "--bg", label: "orange link/eyebrow on bg" },
  { fg: "--orange-text", bg: "--surface", label: "orange link/eyebrow on surface" },
  { fg: "--orange-fg", bg: "--orange", label: "CTA label on orange fill" },
  { fg: "--cyan", bg: "--bg", label: "cyan text on bg" },
  { fg: "--cyan", bg: "--surface-2", label: "cyan text on surface-2" },
  { fg: "--success", bg: "--bg", label: "success text on bg" },
  { fg: "--warn", bg: "--bg", label: "warn text on bg" },
  { fg: "--danger", bg: "--bg", label: "danger text on bg" },
];

let failures = 0;
for (const theme of /** @type {const} */ (["dark", "light"])) {
  const t = themes[theme];
  console.log(`\n${theme.toUpperCase()} THEME`);
  for (const p of PAIRS) {
    const fg = t[p.fg];
    const bg = t[p.bg];
    if (!fg || !bg) {
      console.log(`  SKIP   ${p.label} (${!fg ? p.fg : p.bg} undefined)`);
      continue;
    }
    const r = ratio(fg, bg);
    const min = p.large ? AA_LARGE : AA_NORMAL;
    const ok = r >= min;
    if (!ok) failures += 1;
    const mark = ok ? "PASS" : "FAIL";
    console.log(
      `  ${mark}  ${r.toFixed(2).padStart(5)} (min ${min})  ${p.label}  [${fg} on ${bg}]`,
    );
  }
}

console.log(
  `\n${failures === 0 ? "✓ all pairs pass AA" : `✗ ${failures} pair(s) below AA`} (dark + light)`,
);
process.exit(failures === 0 ? 0 : 1);

