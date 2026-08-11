// Authored "service blueprint" header scenes (owner-approved 2026-07-22, Codex
// approach). One custom inline-SVG scene per storefront SKU / variant-group /
// package, in a single brand-blue technical language: dark canvas + blueprint
// grid + electric-blue (#0091FF) energy paths + restrained cyan + one soft
// glow. No photos, no screenshots, no stock, no plain icons. Each scene depicts
// the service's OUTCOME; the shared frame keeps every card a visible family.
// Rendered by MotifHeader via dangerouslySetInnerHTML (decorative, aria-hidden).

const BLUE = "#0091FF";
const BLUEL = "#4db4ff";
const CYAN = "#57e0ff";
const DIM = "#5b6b86";
const GRID = "#33445f";
const BG = "#0f141d";
const THREAT = "#c96b7a";
const THREATDIM = "#7d5b6b";

/** Wrap a scene's inner markup in the shared blueprint frame (bg + grid + glow
 *  + scanline). `key` namespaces the pattern/gradient ids (each key used once). */
function frame(key: string, inner: string): string {
  return `<svg viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
<defs>
<pattern id="bp-${key}" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="${GRID}" stroke-width="1" stroke-opacity=".5"/></pattern>
<radialGradient id="gl-${key}" cx="74%" cy="16%" r="70%"><stop stop-color="${BLUE}" stop-opacity=".38"/><stop offset="1" stop-color="${BLUE}" stop-opacity="0"/></radialGradient>
</defs>
<rect width="320" height="140" fill="${BG}"/>
<rect width="320" height="140" fill="url(#bp-${key})"/>
<rect width="320" height="140" fill="url(#gl-${key})"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</g>
<line x1="0" y1="118" x2="320" y2="118" stroke="${CYAN}" stroke-width="1" stroke-opacity=".14"/>
</svg>`;
}

// --- scene inner markup (8-12 primitives, <=2 accent hues, one silhouette) ---
const INNER: Record<string, string> = {
  // Installation: resources snapping into a server spine
  installation: `
<rect x="129" y="24" width="62" height="92" rx="9" fill="#141c2a" stroke="${BLUE}" stroke-width="1.5"/>
<line x1="129" y1="54" x2="191" y2="54" stroke="${DIM}" stroke-opacity=".6"/><line x1="129" y1="86" x2="191" y2="86" stroke="${DIM}" stroke-opacity=".6"/>
<circle cx="182" cy="39" r="2.4" fill="${CYAN}"/><circle cx="182" cy="70" r="2.4" fill="${CYAN}"/><circle cx="182" cy="101" r="2.4" fill="${CYAN}"/>
<rect x="44" y="33" width="16" height="14" rx="3" fill="${BLUE}"/><path d="M62 40h48" stroke="${BLUEL}" stroke-width="1.4" stroke-dasharray="4 4"/><path d="M104 36l7 4-7 4" stroke="${BLUEL}" stroke-width="1.4"/>
<rect x="52" y="64" width="16" height="14" rx="3" fill="${DIM}"/><path d="M70 71h40" stroke="${BLUEL}" stroke-width="1.4" stroke-dasharray="4 4"/><path d="M104 67l7 4-7 4" stroke="${BLUEL}" stroke-width="1.4"/>
<rect x="256" y="52" width="16" height="14" rx="3" fill="${DIM}"/><path d="M256 59h-46" stroke="${BLUEL}" stroke-width="1.4" stroke-dasharray="4 4"/><path d="M216 55l-7 4 7 4" stroke="${BLUEL}" stroke-width="1.4"/>`,

  // Anti-cheat: hostile paths stopped by a scanning boundary
  "anti-cheat-config": `
<path d="M160 30l40 14v22c0 26-22 38-40 46-18-8-40-20-40-46V44z" fill="#141c2a" stroke="${BLUE}" stroke-width="1.6"/>
<path d="M146 74l9 9 18-20" stroke="${CYAN}" stroke-width="2"/>
<path d="M120 60c22 8 58 8 80 0" stroke="${CYAN}" stroke-width="1.2" stroke-opacity=".5" stroke-dasharray="3 5"/>
<path d="M40 40l58 20" stroke="${THREATDIM}" stroke-width="1.4" stroke-dasharray="5 4"/><path d="M95 55l7 7-9 1" stroke="${THREAT}" stroke-width="1.4"/>
<path d="M40 104l60-18" stroke="${THREATDIM}" stroke-width="1.4" stroke-dasharray="5 4"/><path d="M96 82l8 5-8 4" stroke="${THREAT}" stroke-width="1.4"/>
<path d="M280 44l-58 22" stroke="${THREATDIM}" stroke-width="1.4" stroke-dasharray="5 4"/><path d="M226 61l-8 6 9 2" stroke="${THREAT}" stroke-width="1.4"/>`,

  // Optimization: tangled routes resolving into fast parallel lanes
  "full-server-optimization": `
<path d="M24 40c40 0 30 60 78 40" stroke="${DIM}" stroke-width="1.4" stroke-opacity=".8"/>
<path d="M24 70c46 0 24 -30 78 -6" stroke="${DIM}" stroke-width="1.4" stroke-opacity=".8"/>
<path d="M24 100c40 0 34 -44 78 -30" stroke="${DIM}" stroke-width="1.4" stroke-opacity=".8"/>
<circle cx="118" cy="70" r="9" fill="#141c2a" stroke="${BLUE}" stroke-width="1.6"/><circle cx="118" cy="70" r="2.5" fill="${CYAN}"/>
<path d="M136 54h150" stroke="${BLUEL}" stroke-width="2"/><path d="M280 50l8 4-8 4" stroke="${BLUEL}" stroke-width="2"/>
<path d="M136 70h150" stroke="${BLUE}" stroke-width="2"/><path d="M280 66l8 4-8 4" stroke="${BLUE}" stroke-width="2"/>
<path d="M136 86h150" stroke="${BLUEL}" stroke-width="2"/><path d="M280 82l8 4-8 4" stroke="${BLUEL}" stroke-width="2"/>
<g stroke="${CYAN}" stroke-width="2" stroke-opacity=".7"><path d="M170 48v-6"/><path d="M210 48v-6"/><path d="M250 48v-6"/></g>`,

  // Custom Script Build: modules stacking into a structure (isometric)
  "script-build": `
<path d="M160 40l40 22-40 22-40-22z" fill="#182234" stroke="${BLUE}" stroke-width="1.5"/>
<path d="M120 62v22l40 22v-22z" fill="#141c2a" stroke="${BLUE}" stroke-width="1.4"/>
<path d="M200 62v22l-40 22v-22z" fill="#101722" stroke="${BLUEL}" stroke-width="1.4"/>
<path d="M160 20l30 16-30 16-30-16z" fill="#1c2740" stroke="${CYAN}" stroke-width="1.4"/>
<text x="150" y="46" font-family="ui-monospace,monospace" font-size="15" fill="${CYAN}">{ }</text>`,

  // Development Hours: illuminated checkpoints on a timeline
  "dev-hours": `
<path d="M32 70h256" stroke="${DIM}" stroke-width="1.4"/>
<circle cx="40" cy="70" r="7" fill="${BLUE}" stroke="${BLUEL}" stroke-width="1.4"/><circle cx="40" cy="70" r="12" fill="none" stroke="${BLUE}" stroke-opacity=".25" stroke-width="2"/>
<circle cx="110" cy="70" r="7" fill="${BLUE}" stroke="${BLUEL}" stroke-width="1.4"/><circle cx="110" cy="70" r="12" fill="none" stroke="${BLUE}" stroke-opacity=".25" stroke-width="2"/>
<circle cx="160" cy="70" r="7" fill="${BLUE}" stroke="${BLUEL}" stroke-width="1.4"/><circle cx="160" cy="70" r="12" fill="none" stroke="${BLUE}" stroke-opacity=".25" stroke-width="2"/>
<circle cx="210" cy="70" r="7" fill="${BLUE}" stroke="${BLUEL}" stroke-width="1.4"/>
<circle cx="280" cy="70" r="5" fill="#141c2a" stroke="${DIM}" stroke-width="1.4"/>
<circle cx="245" cy="70" r="3" fill="${CYAN}"/>`,

  // Server Branding: construction geometry resolving into a brand emblem
  "server-branding": `
<circle cx="160" cy="70" r="42" stroke="${DIM}" stroke-width="1" stroke-opacity=".6" stroke-dasharray="3 4"/>
<line x1="160" y1="18" x2="160" y2="122" stroke="${DIM}" stroke-width="1" stroke-opacity=".4"/><line x1="108" y1="70" x2="212" y2="70" stroke="${DIM}" stroke-width="1" stroke-opacity=".4"/>
<path d="M160 42a28 28 0 1 0 20 48l10 10" fill="none" stroke="${BLUE}" stroke-width="3.4"/>
<circle cx="160" cy="70" r="10" fill="#141c2a" stroke="${CYAN}" stroke-width="1.6"/>
<circle cx="196" cy="44" r="2.4" fill="${CYAN}"/><circle cx="124" cy="96" r="2.4" fill="${CYAN}"/>`,

  // Discord: community hub with channel branches + role rail
  "discord-setup": `
<circle cx="120" cy="70" r="14" fill="#141c2a" stroke="${BLUE}" stroke-width="1.6"/><circle cx="120" cy="70" r="3" fill="${CYAN}"/>
<path d="M134 60l40 -20M134 70h44M134 80l40 20" stroke="${BLUEL}" stroke-width="1.4"/>
<circle cx="182" cy="40" r="7" fill="#141c2a" stroke="${BLUEL}" stroke-width="1.4"/><circle cx="186" cy="70" r="7" fill="#141c2a" stroke="${BLUEL}" stroke-width="1.4"/><circle cx="182" cy="100" r="7" fill="#141c2a" stroke="${BLUEL}" stroke-width="1.4"/>
<rect x="236" y="40" width="52" height="9" rx="4.5" fill="${DIM}"/><rect x="236" y="55" width="52" height="9" rx="4.5" fill="${DIM}"/>
<rect x="236" y="70" width="52" height="9" rx="4.5" fill="${BLUE}" opacity=".8"/><rect x="236" y="85" width="52" height="9" rx="4.5" fill="${DIM}"/>`,

  // Website: layered page/browser frames
  website: `
<rect x="150" y="34" width="120" height="78" rx="7" fill="#101722" stroke="${DIM}" stroke-width="1.2"/>
<rect x="120" y="46" width="120" height="78" rx="7" fill="#141c2a" stroke="${BLUEL}" stroke-width="1.2"/>
<rect x="90" y="58" width="120" height="70" rx="7" fill="#182234" stroke="${BLUE}" stroke-width="1.6"/>
<path d="M90 74h120" stroke="${BLUE}" stroke-opacity=".5"/>
<circle cx="100" cy="66" r="2" fill="${CYAN}"/><circle cx="108" cy="66" r="2" fill="${DIM}"/>
<rect x="100" y="84" width="46" height="30" rx="4" fill="${BLUE}" opacity=".22" stroke="${BLUE}" stroke-width="1"/>
<rect x="154" y="86" width="46" height="6" rx="3" fill="${DIM}"/><rect x="154" y="98" width="38" height="6" rx="3" fill="${DIM}"/><rect x="154" y="110" width="30" height="6" rx="3" fill="${DIM}"/>`,

  // Server Audit: report scanned under a magnifier
  "server-audit": `
<rect x="40" y="44" width="150" height="10" rx="3" fill="#1b2536" stroke="#3a4a66"/><rect x="40" y="62" width="150" height="10" rx="3" fill="#1b2536" stroke="#3a4a66"/><rect x="40" y="80" width="150" height="10" rx="3" fill="#1b2536" stroke="#3a4a66"/><rect x="40" y="98" width="110" height="10" rx="3" fill="#1b2536" stroke="#3a4a66"/>
<rect x="40" y="44" width="92" height="10" rx="3" fill="${BLUE}" opacity=".75"/><rect x="40" y="62" width="140" height="10" rx="3" fill="${BLUE}" opacity=".4"/><rect x="40" y="80" width="60" height="10" rx="3" fill="${CYAN}" opacity=".7"/>
<circle cx="228" cy="64" r="26" fill="${BLUE}" fill-opacity=".08" stroke="${BLUE}" stroke-width="2"/>
<path d="M247 83l16 16" stroke="${BLUE}" stroke-width="3"/>
<path d="M217 64l7 7 12-14" stroke="${CYAN}" stroke-width="2"/>`,

  // Growth Plan: rising path with waypoint nodes over step bars
  "growth-plan": `
<rect x="40" y="92" width="16" height="18" fill="${BLUE}" opacity=".18"/><rect x="92" y="80" width="16" height="30" fill="${BLUE}" opacity=".18"/><rect x="144" y="66" width="16" height="44" fill="${BLUE}" opacity=".18"/><rect x="196" y="50" width="16" height="60" fill="${BLUE}" opacity=".18"/><rect x="248" y="34" width="16" height="76" fill="${BLUE}" opacity=".18"/>
<path d="M48 96l52 -14 52 -16 52 -18 52 -18" stroke="${BLUEL}" stroke-width="2.2"/><path d="M256 26l8 4-2 9" stroke="${BLUEL}" stroke-width="2.2"/>
<circle cx="100" cy="82" r="4" fill="#141c2a" stroke="${CYAN}" stroke-width="1.5"/><circle cx="152" cy="66" r="4" fill="#141c2a" stroke="${CYAN}" stroke-width="1.5"/><circle cx="204" cy="48" r="4" fill="#141c2a" stroke="${CYAN}" stroke-width="1.5"/>`,

  // Strategy Consultation: routes converging on a flagged waypoint
  "strategy-consultation": `
<path d="M30 44c50 0 60 26 108 26" stroke="${DIM}" stroke-width="1.6"/><path d="M30 96c50 0 60 -26 108 -26" stroke="${DIM}" stroke-width="1.6"/><path d="M30 70h108" stroke="${BLUEL}" stroke-width="2"/>
<circle cx="70" cy="57" r="4" fill="#141c2a" stroke="${CYAN}" stroke-width="1.5"/><circle cx="70" cy="83" r="4" fill="#141c2a" stroke="${CYAN}" stroke-width="1.5"/><circle cx="102" cy="70" r="4" fill="#141c2a" stroke="${CYAN}" stroke-width="1.5"/>
<circle cx="150" cy="70" r="10" fill="#141c2a" stroke="${BLUE}" stroke-width="1.8"/>
<path d="M150 70h86" stroke="${BLUEL}" stroke-width="2" stroke-dasharray="5 4"/>
<path d="M244 40v56" stroke="${BLUE}" stroke-width="2"/><path d="M244 43h24l-6 8 6 8h-24z" fill="${BLUE}" fill-opacity=".85" stroke="${BLUE}" stroke-width="1"/>`,

  // Dev Retainer: recurring monthly cycle around a dev module
  "dev-retainer": `
<path d="M160 32a38 38 0 1 1 -30 15" fill="none" stroke="${BLUEL}" stroke-width="2" stroke-dasharray="2 4"/>
<path d="M130 47l-3 -9 9 2" stroke="${BLUEL}" stroke-width="2"/>
<rect x="142" y="54" width="36" height="32" rx="8" fill="#182234" stroke="${BLUE}" stroke-width="1.6"/>
<path d="M150 70h20M160 60v20" stroke="${CYAN}" stroke-width="1.5"/>
<circle cx="160" cy="32" r="3.6" fill="${CYAN}"/><circle cx="198" cy="70" r="3.6" fill="${BLUE}"/><circle cx="160" cy="108" r="3.6" fill="${BLUE}"/><circle cx="122" cy="70" r="3.6" fill="${BLUE}"/>`,

  // Server Maintenance: recurring checkpoints orbiting a server core
  "server-maintenance": `
<ellipse cx="160" cy="70" rx="86" ry="34" stroke="${DIM}" stroke-width="1.2" stroke-opacity=".7" stroke-dasharray="3 5"/>
<rect x="142" y="52" width="36" height="36" rx="8" fill="#182234" stroke="${BLUE}" stroke-width="1.6"/>
<path d="M150 70h20M160 60v20" stroke="${BLUEL}" stroke-width="1.4"/>
<circle cx="74" cy="70" r="6" fill="#141c2a" stroke="${CYAN}" stroke-width="1.5"/><circle cx="246" cy="70" r="6" fill="#141c2a" stroke="${BLUEL}" stroke-width="1.5"/><circle cx="160" cy="36" r="5" fill="#141c2a" stroke="${BLUEL}" stroke-width="1.4"/>
<path d="M70 70l-8 -4M70 70l-8 4" stroke="${CYAN}" stroke-width="1.4"/>`,

  // Package BASE: a complete server core coming online
  base: `
<rect x="132" y="40" width="56" height="76" rx="10" fill="#182234" stroke="${BLUE}" stroke-width="1.8"/>
<line x1="132" y1="66" x2="188" y2="66" stroke="${DIM}" stroke-opacity=".7"/><line x1="132" y1="92" x2="188" y2="92" stroke="${DIM}" stroke-opacity=".7"/>
<circle cx="178" cy="53" r="2.6" fill="${CYAN}"/><circle cx="178" cy="79" r="2.6" fill="${CYAN}"/><circle cx="178" cy="105" r="2.6" fill="${CYAN}"/>
<circle cx="160" cy="78" r="52" fill="none" stroke="${BLUE}" stroke-opacity=".2" stroke-width="2"/><circle cx="160" cy="78" r="40" fill="none" stroke="${BLUE}" stroke-opacity=".28" stroke-width="2"/>
<path d="M148 30l12 -12 12 12" stroke="${BLUEL}" stroke-width="2.2"/><path d="M150 40l10 -10 10 10" stroke="${BLUEL}" stroke-width="2" stroke-opacity=".6"/>`,

  // Package BRANDED: emblem + launch rays + opening-day crowd
  branded: `
<path d="M160 40a24 24 0 1 0 18 40l9 9" fill="none" stroke="${BLUE}" stroke-width="3.2"/>
<circle cx="160" cy="62" r="8" fill="#141c2a" stroke="${CYAN}" stroke-width="1.6"/>
<g stroke="${BLUEL}" stroke-width="1.8" stroke-opacity=".7"><path d="M160 28v-9"/><path d="M196 38l7 -7"/><path d="M124 38l-7 -7"/></g>
<circle cx="120" cy="112" r="4.5" fill="${BLUE}" opacity=".8"/><circle cx="140" cy="116" r="4.5" fill="${BLUE}" opacity=".8"/><circle cx="160" cy="118" r="4.5" fill="${CYAN}" opacity=".9"/><circle cx="180" cy="116" r="4.5" fill="${BLUE}" opacity=".8"/><circle cx="200" cy="112" r="4.5" fill="${BLUE}" opacity=".8"/>`,

  // Package CUSTOM: a bespoke system constellation
  custom: `
<path d="M80 40l50 26M130 66l72 -18M130 66l58 44M80 100l50 -34M202 48l-14 62" stroke="#3a4a66" stroke-width="1.2"/>
<rect x="118" y="54" width="24" height="24" rx="6" fill="#182234" stroke="${BLUE}" stroke-width="1.8"/><path d="M124 66h12M130 60v12" stroke="${CYAN}" stroke-width="1.4"/>
<circle cx="80" cy="40" r="6" fill="#141c2a" stroke="${BLUEL}" stroke-width="1.5"/><circle cx="202" cy="48" r="6" fill="#141c2a" stroke="${BLUEL}" stroke-width="1.5"/><circle cx="188" cy="110" r="6" fill="#141c2a" stroke="${BLUEL}" stroke-width="1.5"/><circle cx="80" cy="100" r="6" fill="#141c2a" stroke="${BLUEL}" stroke-width="1.5"/>
<circle cx="80" cy="40" r="2" fill="${CYAN}"/><circle cx="202" cy="48" r="2" fill="${CYAN}"/>`,
};

// Generic fallback: a single brand node on the grid (for any unmapped key).
const FALLBACK_INNER = `<circle cx="160" cy="70" r="16" fill="#141c2a" stroke="${BLUE}" stroke-width="1.8"/><circle cx="160" cy="70" r="4" fill="${CYAN}"/>`;

const SCENE_SVG: Record<string, string> = Object.fromEntries(
  Object.entries(INNER).map(([k, inner]) => [k, frame(k, inner)]),
);
const FALLBACK_SVG = frame("fallback", FALLBACK_INNER);

/** Full blueprint SVG (as a string) for a storefront key: service slug,
 *  variant-group key, or package slug. Falls back to a brand node. */
export function sceneFor(key: string): string {
  return SCENE_SVG[key] ?? FALLBACK_SVG;
}

// --- Hero scene (2026-07-24 storefront hero redesign) -------------------------
// One wide "server going live" blueprint for the /services hero panel: resources
// snap into a server core, checkpoints complete above, the build radiates out to
// an opening-day crowd. Same palette + grammar as the card scenes, hero-sized
// viewBox. Cyan status nodes carry a slow opacity-only pulse (motion runs for
// everyone — no reduced-motion flatten, per the 2026-07-01 lock).
const HERO_SCENE_SVG = `<svg viewBox="0 0 480 360" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">
<defs>
<pattern id="bp-hero" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="${GRID}" stroke-width="1" stroke-opacity=".5"/></pattern>
<radialGradient id="gl-hero" cx="66%" cy="22%" r="72%"><stop stop-color="${BLUE}" stop-opacity=".34"/><stop offset="1" stop-color="${BLUE}" stop-opacity="0"/></radialGradient>
</defs>
<style>@keyframes hsPulse{from{opacity:.35}to{opacity:1}}.hs-pulse{animation:hsPulse 2.4s ease-in-out infinite alternate}</style>
<rect width="480" height="360" fill="${BG}"/>
<rect width="480" height="360" fill="url(#bp-hero)"/>
<rect width="480" height="360" fill="url(#gl-hero)"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<circle cx="248" cy="176" r="122" stroke="${BLUE}" stroke-opacity=".16" stroke-width="2"/>
<circle cx="248" cy="176" r="96" stroke="${BLUE}" stroke-opacity=".22" stroke-width="2"/>
<path d="M126 64h228" stroke="${DIM}" stroke-width="1.4"/>
<circle cx="146" cy="64" r="6" fill="${BLUE}" stroke="${BLUEL}" stroke-width="1.4"/><circle cx="146" cy="64" r="11" fill="none" stroke="${BLUE}" stroke-opacity=".25" stroke-width="2"/>
<circle cx="206" cy="64" r="6" fill="${BLUE}" stroke="${BLUEL}" stroke-width="1.4"/><circle cx="206" cy="64" r="11" fill="none" stroke="${BLUE}" stroke-opacity=".25" stroke-width="2"/>
<circle cx="266" cy="64" r="6" fill="${BLUE}" stroke="${BLUEL}" stroke-width="1.4"/>
<circle cx="326" cy="64" r="5" fill="#141c2a" stroke="${DIM}" stroke-width="1.4"/>
<rect x="202" y="104" width="92" height="150" rx="12" fill="#141c2a" stroke="${BLUE}" stroke-width="1.8"/>
<line x1="202" y1="154" x2="294" y2="154" stroke="${DIM}" stroke-opacity=".6"/><line x1="202" y1="204" x2="294" y2="204" stroke="${DIM}" stroke-opacity=".6"/>
<circle cx="280" cy="129" r="3" fill="${CYAN}" class="hs-pulse"/><circle cx="280" cy="179" r="3" fill="${CYAN}" class="hs-pulse"/><circle cx="280" cy="229" r="3" fill="${CYAN}" class="hs-pulse"/>
<rect x="58" y="122" width="24" height="20" rx="4" fill="${BLUE}"/><path d="M88 132h94" stroke="${BLUEL}" stroke-width="1.5" stroke-dasharray="4 4"/><path d="M176 127l8 5-8 5" stroke="${BLUEL}" stroke-width="1.5"/>
<rect x="70" y="206" width="24" height="20" rx="4" fill="${DIM}"/><path d="M100 216h82" stroke="${BLUEL}" stroke-width="1.5" stroke-dasharray="4 4"/><path d="M176 211l8 5-8 5" stroke="${BLUEL}" stroke-width="1.5"/>
<rect x="314" y="96" width="58" height="22" rx="11" fill="#141c2a" stroke="${CYAN}" stroke-opacity=".6" stroke-width="1.2"/>
<circle cx="327" cy="107" r="3" fill="${CYAN}" class="hs-pulse"/>
<text x="337" y="111" font-family="ui-monospace,monospace" font-size="11" fill="${CYAN}">LIVE</text>
<path d="M294 232c46 14 66 40 78 74" stroke="${BLUEL}" stroke-width="1.6" stroke-dasharray="5 4"/>
<circle cx="330" cy="322" r="5" fill="${BLUE}" opacity=".8"/><circle cx="354" cy="328" r="5" fill="${BLUE}" opacity=".8"/><circle cx="378" cy="330" r="5" fill="${CYAN}" opacity=".9" class="hs-pulse"/><circle cx="402" cy="328" r="5" fill="${BLUE}" opacity=".8"/><circle cx="426" cy="322" r="5" fill="${BLUE}" opacity=".8"/>
</g>
<line x1="0" y1="316" x2="480" y2="316" stroke="${CYAN}" stroke-width="1" stroke-opacity=".14"/>
</svg>`;

/** Hero-panel blueprint SVG string for the /services storefront hero. */
export function heroScene(): string {
  return HERO_SCENE_SVG;
}

