/* Hand-built SVG charts for the FiveM Coach CRM admin — no chart library.
   All colors come from the --c-* design tokens so they track light/dark. */

export interface AreaPoint {
  label: string;
  value: number;
}

export function AreaChart({
  data,
  color = "var(--c-accent)",
  gradId = "crmx-area",
  height = 220,
}: {
  data: AreaPoint[];
  color?: string;
  gradId?: string;
  height?: number;
}) {
  if (data.length < 2) return null;
  const W = 760;
  const H = height;
  const pad = 22;
  const values = data.map((d) => d.value);
  const min = Math.min(...values) * 0.92;
  const max = Math.max(...values) * 1.05;
  const range = max - min || 1;
  const n = values.length;
  const x = (i: number) => pad + (i / (n - 1)) * (W - 2 * pad);
  const y = (v: number) => H - pad - ((v - min) / range) * (H - 2 * pad);
  const pts = values.map((v, i) => ({ x: x(i), y: y(v) }));
  const line = "M" + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L");
  const area = `${line} L${(W - pad).toFixed(1)},${(H - pad).toFixed(1)} L${pad.toFixed(1)},${(H - pad).toFixed(1)} Z`;
  const last = pts[pts.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="auto" style={{ display: "block" }} role="img" aria-label="Trend chart">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.28} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((f, i) => (
        <line
          key={i}
          x1={pad}
          x2={W - pad}
          y1={(pad + f * (H - 2 * pad)).toFixed(1)}
          y2={(pad + f * (H - 2 * pad)).toFixed(1)}
          stroke="var(--c-border)"
          strokeWidth={1}
          strokeDasharray="2 5"
        />
      ))}
      <path d={area} fill={`url(#${gradId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last.x} cy={last.y} r={4} fill={color} stroke="var(--c-surface)" strokeWidth={2} />
      {pts.map((p, i) => (
        <text key={i} x={p.x} y={H - 4} fill="var(--c-faint)" fontSize={9.5} fontFamily="var(--font-mono, monospace)" textAnchor="middle">
          {data[i].label}
        </text>
      ))}
    </svg>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function Donut({ segments, centerLabel = "total" }: { segments: DonutSegment[]; centerLabel?: string }) {
  const size = 184;
  const stroke = 26;
  const r = size / 2 - stroke / 2 - 2;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  let acc = 0;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} style={{ display: "block" }} role="img" aria-label="Distribution">
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--c-surface-3)" strokeWidth={stroke} />
      {segments.map((s, i) => {
        const frac = s.value / total;
        const dash = frac * circ;
        const gap = circ - dash;
        const offset = -acc * circ;
        acc += frac;
        return (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={s.color}
            strokeWidth={stroke}
            strokeDasharray={`${dash} ${gap}`}
            strokeDashoffset={offset}
            transform={`rotate(-90 ${cx} ${cy})`}
          />
        );
      })}
      <text x={cx} y={cy - 2} fill="var(--c-text)" fontSize={24} fontWeight={700} fontFamily="var(--font-mono, monospace)" textAnchor="middle">
        {segments.reduce((a, s) => a + s.value, 0)}
      </text>
      <text x={cx} y={cy + 16} fill="var(--c-muted)" fontSize={11} textAnchor="middle">
        {centerLabel}
      </text>
    </svg>
  );
}

export function Bars({ data, accentLast = true }: { data: AreaPoint[]; accentLast?: boolean }) {
  if (data.length === 0) return null;
  const W = 460;
  const H = 200;
  const pad = 26;
  const gap = 10;
  const max = Math.max(...data.map((d) => d.value)) * 1.12 || 1;
  const n = data.length;
  const bw = (W - 2 * pad - gap * (n - 1)) / n;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="auto" style={{ display: "block" }} role="img" aria-label="Bar chart">
      {data.map((d, i) => {
        const bh = (d.value / max) * (H - 2 * pad);
        const x = pad + i * (bw + gap);
        const yv = H - pad - bh;
        return (
          <g key={i}>
            <rect x={x} y={yv} width={bw} height={bh} rx={5} fill={accentLast && i === n - 1 ? "var(--c-accent)" : "var(--c-surface-3)"} />
            <text x={x + bw / 2} y={H - 9} fill="var(--c-faint)" fontSize={9.5} fontFamily="var(--font-mono, monospace)" textAnchor="middle">
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function Spark({ values, color = "var(--c-accent)", width = 120, height = 36 }: { values: number[]; color?: string; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const pad = 3;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => {
    const x = pad + (i * (width - 2 * pad)) / (values.length - 1);
    const y = height - pad - ((v - min) / span) * (height - 2 * pad);
    return { x, y };
  });
  const line = "M" + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L");
  const last = pts[pts.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: "block" }} aria-hidden="true">
      <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last.x} cy={last.y} r={2.6} fill={color} />
    </svg>
  );
}

