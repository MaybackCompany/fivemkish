/* ===== Icons =====
   PR4: these were 30 hand-drawn glyphs whose own header called them
   "Lucide/Hover-style", sitting alongside real lucide-react imports in the same
   sections (two icon sets on one surface, which the design contract forbids).
   The map now delegates to lucide-react, so every existing call site keeps its
   API (`Icon.Map`, `Icon[iconKey]`) while the landing renders one set at one
   stroke width. Brand marks stay hand-drawn: lucide carries no brand icons. */
import type { SVGProps } from "react";
import Image from "next/image";
import {
  ArrowRight, BookOpen, Check, Code, Coins, Crosshair, Gauge, Headset, Layers,
  Map as MapIcon, Menu as MenuIcon, Minus, Moon, Plus, Server, Shield,
  ShoppingCart, Sparkles, Star as StarIcon, Sun, Terminal, TriangleAlert,
  Trophy, Users, Wrench, X as XIcon, Zap, type LucideIcon,
} from "lucide-react";

type IP = SVGProps<SVGSVGElement>;

/* Defaults preserve the previous geometry: 18px at 1.75 stroke for the standard
   glyphs, 14px at 2.2 for the dense inline ones. Call sites that size icons in
   CSS keep winning, because their props spread after these. */
function g(C: LucideIcon, size = 18, strokeWidth = 1.75) {
  function Glyph(p: IP) {
    return <C width={size} height={size} strokeWidth={strokeWidth} {...p} />;
  }
  Glyph.displayName = `Icon(${C.displayName ?? "lucide"})`;
  return Glyph;
}
const dense = (C: LucideIcon) => g(C, 14, 2.2);

export const Icon = {
  Arrow: dense(ArrowRight),
  Check: dense(Check),
  X: dense(XIcon),
  Plus: dense(Plus),
  Minus: dense(Minus),
  Warn: dense(TriangleAlert),
  Spark: g(Sparkles),
  Map: g(MapIcon),
  Layers: g(Layers),
  Wrench: g(Wrench),
  Coin: g(Coins),
  Gauge: g(Gauge),
  Shield: g(Shield),
  Book: g(BookOpen),
  Headset: g(Headset),
  Crosshair: g(Crosshair),
  Bolt: g(Zap),
  Trophy: g(Trophy),
  Users: g(Users),
  Cart: g(ShoppingCart),
  Terminal: g(Terminal),
  Server: g(Server),
  Code: g(Code),
  Sun: g(Sun, 16, 1.85),
  Moon: g(Moon, 16, 1.85),
  Menu: g(MenuIcon, 18, 2),
  // Filled rating star: lucide strokes by default, so fill it and drop the stroke.
  Star: (p: IP) => <StarIcon width={14} height={14} fill="currentColor" strokeWidth={0} {...p} />,
  // Brand marks — not in lucide, kept as-is.
  Tebex: (p: IP) => (<svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M5 8h14l-1.4 11.2A2 2 0 0115.6 21h-7.2A2 2 0 016.4 19.2L5 8z"/><path d="M8.5 8V6a3.5 3.5 0 117 0v2"/></svg>),
  Discord:(p:IP) => (<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" {...p}><path d="M19.27 5.33a17.5 17.5 0 00-4.36-1.35l-.2.4a16.55 16.55 0 014.05 2.05 14.93 14.93 0 00-13.52 0A16.55 16.55 0 019.29 4.38l-.2-.4A17.5 17.5 0 004.73 5.33C1.4 11.1 1.06 16.77 1.4 22.18a17.78 17.78 0 005.42 2.75l1.1-1.5a11.5 11.5 0 01-1.78-.86l.36-.27a12.95 12.95 0 0011 0l.36.27a11.5 11.5 0 01-1.78.86l1.1 1.5a17.78 17.78 0 005.42-2.75c.5-6.3-.32-11.92-3.33-16.85zM8.52 18.4c-1.07 0-1.95-.97-1.95-2.18s.86-2.19 1.95-2.19c1.08 0 1.97.99 1.95 2.2 0 1.2-.88 2.17-1.95 2.17zm7.18 0c-1.07 0-1.95-.97-1.95-2.18s.86-2.19 1.95-2.19c1.08 0 1.97.99 1.95 2.2 0 1.2-.87 2.17-1.95 2.17z" transform="translate(0 -2)"/></svg>),
  Youtube:(p:IP) => (<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" {...p}><path d="M23.5 6.5a3 3 0 00-2.1-2.1C19.5 4 12 4 12 4s-7.5 0-9.4.4A3 3 0 00.5 6.5C.1 8.4.1 12 .1 12s0 3.6.4 5.5a3 3 0 002.1 2.1C4.5 20 12 20 12 20s7.5 0 9.4-.4a3 3 0 002.1-2.1c.4-1.9.4-5.5.4-5.5s0-3.6-.4-5.5zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z"/></svg>),
  Logo: (_p: IP) => (
    <Image
      src="/landing-v2-assets/quasar-logo.png"
      alt="Quasar"
      width={28}
      height={28}
      style={{ display: "block", objectFit: "contain", filter: "drop-shadow(0 2px 6px rgba(91,225,240,0.25))" }}
    />
  ),
};

export type IconKey = keyof typeof Icon;

const FRAMEWORK_MAP: Record<string, { color: string; letter: string }> = {
  QBCore: { color: "var(--qbcore)", letter: "QB" },
  Qbox:   { color: "var(--qbox)",   letter: "Qx" },
  ESX:    { color: "var(--esx)",    letter: "ES" },
  FiveM:  { color: "var(--fivem)",  letter: "FM" },
  Tebex:  { color: "var(--tebex)",  letter: "Tx" },
};

const FRAMEWORK_LOGO: Record<string, string> = {
  QBCore: "/logos/brands/qbcore-mark.webp",
  ESX:    "/logos/brands/esx-black.webp",
  Qbox:   "/logos/brands/qbox-logo.webp",
  Tebex:  "/logos/brands/tebex-white.webp",
  FiveM:  "/logos/brands/fivem.png",
};

// The QBCore "qb" mark ships white-on-transparent, so it would vanish on the
// white chip tile. Invert it to a dark mark that reads like the esx/qbox logos.
const FRAMEWORK_LOGO_INVERT = new Set(["QBCore"]);

interface FrameworkChipProps { framework: string; size?: "sm" | "md"; style?: React.CSSProperties }

export function FrameworkChip({ framework, size = "md", style }: FrameworkChipProps) {
  const f = FRAMEWORK_MAP[framework] ?? { color: "var(--text-mute)", letter: framework[0] ?? "?" };
  const isSm = size === "sm";
  const logo = FRAMEWORK_LOGO[framework];
  const sizePx = isSm ? 18 : 22;
  return (
    <span className={"fw-chip" + (isSm ? " fw-chip--sm" : "")} style={style}>
      <span className="fw-chip__mark fw-chip__mark--logo">
        {logo ? (
          <Image
            src={logo}
            alt={framework}
            width={sizePx}
            height={sizePx}
            className="h-full w-full object-contain"
            style={FRAMEWORK_LOGO_INVERT.has(framework) ? { filter: "invert(1)" } : undefined}
            unoptimized={logo.endsWith(".svg") || logo.endsWith(".gif")}
          />
        ) : (
          <span style={{ background: f.color, color: "#fff", width: "100%", height: "100%", display: "grid", placeItems: "center", fontWeight: 700, fontSize: isSm ? 9 : 11 }}>{f.letter}</span>
        )}
      </span>
      <span className="fw-chip__name">{framework}</span>
      <style>{`
        .fw-chip {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 3px 9px 3px 3px;
          border: 1px solid var(--border); border-radius: var(--r-pill);
          background: color-mix(in oklab, var(--surface) 70%, transparent);
          font-size: 12px; font-weight: 600; color: var(--text);
          line-height: 1; white-space: nowrap;
        }
        .fw-chip--sm { padding: 2px 8px 2px 2px; font-size: 11px; gap: 5px; }
        .fw-chip__mark {
          width: 24px; height: 24px; border-radius: var(--r-xs);
          display: inline-grid; place-items: center;
          overflow: hidden; flex-shrink: 0;
        }
        .fw-chip--sm .fw-chip__mark { width: 20px; height: 20px; border-radius: var(--r-xs); }
        /* Brand marks are designed for a light ground, keep the tile a
           constant near-white in BOTH themes so colored/dark logos stay
           legible on dark and light. (var(--surface-2) flipped per theme,
           which hid dark logos on dark + light logos on light.) */
        .fw-chip__mark--logo {
          padding: 3px;
          background: #ffffff;
          border: 1px solid var(--border);
        }
        .fw-chip__name { padding-right: 2px; }
      `}</style>
    </span>
  );
}

export function CtaIndicator({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <span className={"cta-ind " + className} aria-hidden style={style}>
      <svg className="cta-ind__cursor" viewBox="0 0 16 16" width="14" height="14" fill="currentColor">
        <path d="M2 1.5 L2 13 L5.4 9.7 L7.6 14.4 L9.4 13.6 L7.2 8.9 L11.8 8.9 Z" stroke="currentColor" strokeWidth="0.5" strokeLinejoin="round" />
      </svg>
      <span className="cta-ind__ripple"/>
    </span>
  );
}

