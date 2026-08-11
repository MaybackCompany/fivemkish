// Code-side map from a curated Tool (the Tool model) to a real brand logo asset
// under /public/logos/brands/. This is intentionally a pure data + matching
// module with NO React, so it can be unit-reasoned and shared. ToolIcon consumes
// resolveToolBrand() and renders the matched image; when nothing matches it
// falls back to the existing Lucide iconKey (hybrid behavior).
//
// Why code-side and not a DB column: the Tool migration is behind on the live
// DB, so we must NOT depend on a new column. We match on the data we already
// have on every PublicTool — name, url, iconKey — none of which require a
// schema change.
//
// Assets that exist (verified against /public/logos/brands):
//   fivem-si.svg, fivem.png, esx-black.png, esx-white.png, qbcore.png,
//   qbcore-mark.png, qbox.png, qbox-logo.png, tebex.svg, tebex-black.png,
//   tebex-white.png, vscode.svg, github.svg, github-si.svg, lua-si.svg,
//   react-si.svg, typescript-si.svg, javascript-si.svg, discord.svg,
//   discord-si.svg
//
// Deliberate gaps (per spec):
//   txAdmin       — no brand asset; resolves to null so ToolIcon falls back to
//                   its Lucide iconKey ("Gauge").
//   Cfx.re / FiveM artifacts — no dedicated mark; reuse fivem-si.svg.

/**
 * A brand asset reference. When the mark has light/dark variants (a black mark
 * for light UI, a white mark for dark UI) both are provided and ToolIcon swaps
 * them with `dark:` classes. Single-tone marks (SVGs that read on both themes)
 * set only `src`.
 */
export interface ToolBrand {
  /** Default asset (used on light UI, or for theme-agnostic marks). */
  src: string;
  /**
   * Dark-mode variant, when the default mark is too dark to read on a dark
   * surface. Omitted for marks that read fine on both themes.
   */
  srcDark?: string;
  /** Accessible/descriptive label for the brand (alt text source of truth). */
  label: string;
}

const BRANDS = "/logos/brands";

// Named brand assets — one entry per visually distinct mark. Keys are internal
// ids referenced by the matchers below (not user-facing).
const FIVEM: ToolBrand = { src: `${BRANDS}/fivem-si.svg`, label: "FiveM" };
const TEBEX: ToolBrand = {
  // tebex.svg is the dark wordmark (reads on light); swap to a white silhouette
  // on dark surfaces so it doesn't vanish on the dark tool chips.
  src: `${BRANDS}/tebex.svg`,
  srcDark: `${BRANDS}/tebex-white.png`,
  label: "Tebex",
};
const VSCODE: ToolBrand = { src: `${BRANDS}/vscode.svg`, label: "Visual Studio Code" };
const GITHUB: ToolBrand = {
  // github.svg is the dark wordmark/octocat — fine on light; swap to the
  // simple-icons mark (white-able) on dark.
  src: `${BRANDS}/github.svg`,
  srcDark: `${BRANDS}/github-si.svg`,
  label: "GitHub",
};
const LUA: ToolBrand = { src: `${BRANDS}/lua-si.svg`, label: "Lua" };
const REACT: ToolBrand = { src: `${BRANDS}/react-si.svg`, label: "React" };
const TYPESCRIPT: ToolBrand = { src: `${BRANDS}/typescript-si.svg`, label: "TypeScript" };
const DISCORD: ToolBrand = { src: `${BRANDS}/discord.svg`, label: "Discord" };
const ESX: ToolBrand = {
  // esx-black for light surfaces, esx-white for dark surfaces.
  src: `${BRANDS}/esx-black.png`,
  srcDark: `${BRANDS}/esx-white.png`,
  label: "ESX",
};
const QBCORE: ToolBrand = { src: `${BRANDS}/qbcore-mark.png`, label: "QBCore" };
const QBOX: ToolBrand = { src: `${BRANDS}/qbox-logo.png`, label: "Qbox" };

// ─── Matching inputs ─────────────────────────────────────────
// We only depend on fields present on PublicTool today.
export interface ToolBrandMatchInput {
  name: string;
  url: string;
  iconKey?: string | null;
}

function normalize(value: string): string {
  return value.toLowerCase().trim();
}

/**
 * Pull a lowercased host from a url. Returns "" for relative/in-app urls
 * (e.g. "/admin/blog") so domain matching cleanly no-ops on them.
 */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

// ─── Exact-name map ──────────────────────────────────────────
// Highest-confidence signal: the seeded tool name. Keys are normalized names.
// Anything not here drops through to host/keyword matching, then iconKey
// fallback in ToolIcon. txAdmin is intentionally absent (no asset).
const NAME_MAP: Record<string, ToolBrand> = {
  // Server owner
  "fivem artifacts": FIVEM,
  "ox_lib": LUA,
  "esx": ESX,
  "qbcore": QBCORE,
  "qbox": QBOX,
  // Tebex
  "tebex": TEBEX,
  "tebex creator docs": TEBEX,
  "packaging & pricing guide": TEBEX,
  // Developer
  "visual studio code": VSCODE,
  "lua language server": LUA,
  "cfxlua intellisense": LUA,
  "oxmysql": LUA,
  "github desktop": GITHUB,
  "fivem natives reference": FIVEM,
};

// ─── Host map ────────────────────────────────────────────────
// Second signal: the click-through domain. Matched as a suffix so subdomains
// (docs.*, marketplace.*) resolve too. Order is irrelevant — first hit wins via
// the loop, and entries are mutually exclusive in practice.
const HOST_MAP: ReadonlyArray<readonly [hostSuffix: string, brand: ToolBrand]> = [
  ["fivem.net", FIVEM],
  ["cfx.re", FIVEM],
  ["esx-framework.org", ESX],
  ["qbcore.org", QBCORE],
  ["qbox.re", QBOX],
  ["tebex.io", TEBEX],
  ["code.visualstudio.com", VSCODE],
  ["github.com", GITHUB],
  ["github.io", GITHUB],
  ["lua.org", LUA],
  ["reactjs.org", REACT],
  ["react.dev", REACT],
  ["typescriptlang.org", TYPESCRIPT],
  ["discord.com", DISCORD],
  ["discord.gg", DISCORD],
];

// ─── iconKey hints ───────────────────────────────────────────
// Weakest signal, only used when name + host both miss. A few iconKeys map
// unambiguously to a brand (the seed uses them as stand-ins). We deliberately
// do NOT map generic keys (Wrench, Cloud, Database, Gauge, Server...) so those
// keep their Lucide glyph.
const ICON_KEY_MAP: Record<string, ToolBrand> = {
  Braces: LUA, // seed uses Braces for the Lua VS Code extensions
};

/**
 * Resolve a tool to a brand asset, or null when no brand applies (so the caller
 * falls back to a Lucide icon). Matching precedence: exact name -> url host ->
 * iconKey hint. This keeps the curated names authoritative while still catching
 * admin-added tools by their domain.
 */
export function resolveToolBrand(input: ToolBrandMatchInput): ToolBrand | null {
  const byName = NAME_MAP[normalize(input.name)];
  if (byName) return byName;

  const host = hostOf(input.url);
  if (host) {
    for (const [suffix, brand] of HOST_MAP) {
      if (host === suffix || host.endsWith(`.${suffix}`)) return brand;
    }
  }

  if (input.iconKey) {
    const byIcon = ICON_KEY_MAP[input.iconKey];
    if (byIcon) return byIcon;
  }

  return null;
}

