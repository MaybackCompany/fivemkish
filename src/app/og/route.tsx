import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";

const DEFAULT_SIZE = { width: 1200, height: 630 } as const;

// Clamp a query dimension to a sane pixel range so the card can be rendered at a
// listing ratio (e.g. 1200x750 for the 16:10 blog cards) without arbitrary sizes.
function dim(raw: string | null, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

const COLOR = {
  bg: "#F6F4F0",
  fg: "#2A2520",
  muted: "#6E665C",
  border: "#E8E4DD",
  accent: "#0091FF",
  accentSoft: "#DCEAFF",
  info: "#3A6FBF",
  infoSoft: "#E2EAF7",
} as const;

function clamp(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max - 1).trimEnd() + "…";
}

// Per-topic icon so each card reads as its subject instead of a generic text
// card (Lucide 24x24 stroke paths). Keyed by matching the category/cluster,
// which covers both the DB clusters (setup|frameworks|optimization|
// monetization|growth|scripts) and the static registry categories (Tebex,
// Compatibility, Community, Performance, ...). Falls back to a book glyph.
const ICON_PATHS: Record<string, string[]> = {
  server: [
    "M20 4H4a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Z",
    "M20 13H4a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2Z",
    "M6 8h.01",
    "M6 17h.01",
  ],
  layers: [
    "m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z",
    "m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65",
    "m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65",
  ],
  coins: [
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z",
    "M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8",
    "M12 6v2",
    "M12 16v2",
  ],
  gauge: ["m12 14 4-4", "M3.34 19a10 10 0 1 1 17.32 0"],
  code: ["m16 18 6-6-6-6", "m8 6-6 6 6 6"],
  growth: ["M16 7h6v6", "m22 7-8.5 8.5-5-5L2 17"],
  compare: ["M8 3 4 7l4 4", "M4 7h16", "M16 21l4-4-4-4", "M20 17H4"],
  book: [
    "M12 7v14",
    "M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z",
  ],
};

function iconKey(category: string): string {
  const c = category.toLowerCase();
  if (/setup|install|host|connect|database|txadmin|custom content|oxmysql/.test(c)) return "server";
  if (/frame|qbcore|qbox|esx|migrat/.test(c)) return "layers";
  if (/monet|tebex|pric|queue|money|store/.test(c)) return "coins";
  if (/optim|perf|crash|restart|stream|onesync|anticheat|lag|tps/.test(c)) return "gauge";
  if (/script|code|\box\b|inventor/.test(c)) return "code";
  if (/growth|advertis|communit|brand|rank|discord/.test(c)) return "growth";
  if (/compat/.test(c)) return "compare";
  return "book";
}

function iconSvg(key: string, size: number, color: string, strokeWidth = 1.6, opacity = 1) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ opacity }}
    >
      {(ICON_PATHS[key] ?? ICON_PATHS.book).map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

let cachedGeist600: ArrayBuffer | null = null;
let cachedGeist700: ArrayBuffer | null = null;
let cachedInter: ArrayBuffer | null = null;
let fontFetchAttempted = false;

// Fetch one weight from Google Fonts; returns the woff2 bytes or null. Never
// throws — the OG card must always render (falls back to Noto Sans).
async function fetchFont(cssUrl: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(cssUrl, { headers: { "User-Agent": "Mozilla/5.0" } })).text();
    const url = css.match(/src:\s*url\((https:[^)]+\.woff2)\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

// Load Geist 600 (wordmark/badge/category/author) AND Geist 700 (title) plus
// Inter 500 (body). Satori has no faux-bold, so every weight an element uses
// must be registered or it falls back to the nearest face.
async function loadFonts(): Promise<{ geist600: ArrayBuffer | null; geist700: ArrayBuffer | null; inter: ArrayBuffer | null }> {
  if (fontFetchAttempted) return { geist600: cachedGeist600, geist700: cachedGeist700, inter: cachedInter };
  fontFetchAttempted = true;
  const [g600, g700, inter] = await Promise.all([
    fetchFont("https://fonts.googleapis.com/css2?family=Geist:wght@600&display=swap"),
    fetchFont("https://fonts.googleapis.com/css2?family=Geist:wght@700&display=swap"),
    fetchFont("https://fonts.googleapis.com/css2?family=Inter:wght@500&display=swap"),
  ]);
  cachedGeist600 = g600;
  cachedGeist700 = g700;
  cachedInter = inter;
  return { geist600: g600, geist700: g700, inter };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  const title = clamp(searchParams.get("title")?.trim() || "FiveM Coach", 110);
  const category = clamp(searchParams.get("category")?.trim() || "FiveM", 32);
  const author = clamp(searchParams.get("author")?.trim() || "Kishi", 40);
  const readingTimeRaw = searchParams.get("readingTime");
  const readingTime = readingTimeRaw && !Number.isNaN(Number(readingTimeRaw))
    ? `${Number(readingTimeRaw)} min read`
    : null;

  const iKey = iconKey(category);

  const size = {
    width: dim(searchParams.get("w"), DEFAULT_SIZE.width, 400, 2400),
    height: dim(searchParams.get("h"), DEFAULT_SIZE.height, 300, 1600),
  };

  const { geist600, geist700, inter } = await loadFonts();
  const fonts: Array<{ name: string; data: ArrayBuffer; weight: 400 | 500 | 600 | 700; style: "normal" }> = [];
  if (geist600) fonts.push({ name: "Geist", data: geist600, weight: 600, style: "normal" });
  if (geist700) fonts.push({ name: "Geist", data: geist700, weight: 700, style: "normal" });
  if (inter) fonts.push({ name: "Inter", data: inter, weight: 500, style: "normal" });

  const headingFont = geist600 || geist700 ? "Geist" : "system-ui";
  const bodyFont = inter ? "Inter" : "system-ui";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: COLOR.bg,
          padding: "64px 72px",
          position: "relative",
          fontFamily: bodyFont,
        }}
      >
        {/* Brand top bar */}
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 8,
            backgroundColor: COLOR.accent,
          }}
        />

        {/* Ghosted topic watermark — the category icon, oversized and faint in
            the bottom-right, so the card reads as designed art matched to the
            subject rather than a bare text card. */}
        <div
          style={{
            position: "absolute",
            right: -60,
            bottom: -40,
            display: "flex",
          }}
        >
          {iconSvg(iKey, 460, COLOR.accent, 1.1, 0.06)}
        </div>

        {/* Top row: wordmark + category */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: COLOR.accent,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#FFFFFF",
                fontSize: 22,
                fontWeight: 600,
                fontFamily: headingFont,
              }}
            >
              Q
            </div>
            <div
              style={{
                fontSize: 18,
                fontWeight: 600,
                letterSpacing: 2,
                color: COLOR.fg,
                fontFamily: headingFont,
                textTransform: "uppercase",
              }}
            >
              FiveM Coach
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              backgroundColor: COLOR.infoSoft,
              color: COLOR.info,
              fontSize: 16,
              fontWeight: 600,
              padding: "8px 16px",
              borderRadius: 999,
              letterSpacing: 0.5,
              textTransform: "uppercase",
            }}
          >
            {iconSvg(iKey, 18, COLOR.info, 2)}
            {category}
          </div>
        </div>

        {/* Title block (vertically centered in remaining space) */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            marginTop: 40,
            marginBottom: 40,
          }}
        >
          <div
            style={{
              fontSize: title.length > 70 ? 60 : 72,
              lineHeight: 1.06,
              fontWeight: 700,
              color: "#161310",
              fontFamily: headingFont,
              letterSpacing: -1.8,
              maxWidth: 1040,
              display: "flex",
            }}
          >
            {title}
          </div>
        </div>

        {/* Bottom row: author/read time + URL */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            paddingTop: 28,
            borderTop: `1px solid ${COLOR.border}`,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 999,
                backgroundColor: COLOR.accentSoft,
                color: COLOR.accent,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 18,
                fontWeight: 600,
                fontFamily: headingFont,
              }}
            >
              {author.charAt(0).toUpperCase()}
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 600,
                  color: COLOR.fg,
                  fontFamily: headingFont,
                }}
              >
                {author}
              </div>
              {readingTime && (
                <div
                  style={{
                    fontSize: 14,
                    color: COLOR.muted,
                    marginTop: 2,
                    letterSpacing: 0.5,
                    textTransform: "uppercase",
                  }}
                >
                  {readingTime}
                </div>
              )}
            </div>
          </div>

          <div
            style={{
              fontSize: 16,
              color: COLOR.muted,
              letterSpacing: 0.5,
            }}
          >
            fivemcoach.com
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: fonts.length > 0 ? fonts : undefined,
      headers: {
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    },
  );
}

