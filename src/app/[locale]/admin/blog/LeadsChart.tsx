// Blog OS dashboard trend chart (server component). Ports the source design's
// SVG area+line traffic chart, but fed by REAL Lead rows (blog_newsletter +
// lead_magnet) bucketed per month in blog-admin-data — no invented numbers, an
// empty month is a true zero. Colors use the admin Blog OS accent tokens.
import type { MonthPoint } from "./DashboardStrip";

const W = 660;
const H = 190;
const PAD = 8;
const BASE = H - 24; // baseline y (room for month labels)
const TOP = 20; // top inset

export function LeadsChart({ data }: { data: MonthPoint[] }): React.JSX.Element {
  const counts = data.map((d) => d.count);
  const n = counts.length;
  const max = Math.max(1, ...counts) * 1.12; // never divide by zero
  const x = (i: number): number => PAD + (n <= 1 ? 0 : (i / (n - 1)) * (W - PAD * 2));
  const y = (v: number): number => BASE - (v / max) * (BASE - TOP);
  const line = counts.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: "100%", display: "block" }}
      preserveAspectRatio="none"
      role="img"
      aria-label="Blog leads captured, last 12 months"
    >
      <defs>
        <linearGradient id="bos-lead-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--bos-accent)" stopOpacity="0.18" />
          <stop offset="1" stopColor="var(--bos-accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((g) => (
        <line
          key={g}
          x1={PAD}
          x2={W - PAD}
          y1={BASE - g * (BASE - TOP)}
          y2={BASE - g * (BASE - TOP)}
          stroke="var(--bos-border-soft)"
          strokeDasharray="3 5"
        />
      ))}
      <polygon points={`${PAD},${BASE} ${line} ${W - PAD},${BASE}`} fill="url(#bos-lead-grad)" />
      <polyline
        points={line}
        fill="none"
        stroke="var(--bos-accent)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {counts.map((v, i) => (
        <circle
          key={i}
          cx={x(i)}
          cy={y(v)}
          r={i === n - 1 ? 4 : 0}
          fill="var(--bos-accent)"
          stroke="var(--bos-panel)"
          strokeWidth="2"
        />
      ))}
      {data.map((d, i) => (
        <text
          key={`${d.label}-${i}`}
          x={x(i)}
          y={H - 6}
          fontSize="10"
          fill="var(--bos-faint)"
          textAnchor="middle"
        >
          {d.label}
        </text>
      ))}
    </svg>
  );
}

