import type { CSSProperties, ReactElement } from "react";

// Shared Blog OS view primitives for the Dashboard and Articles views:
// inline stroke icons, status badge, QA score ring, relative time.
// No client hooks here so both server and client components can import it.

const ICON_PATHS = {
  plus: "M12 5v14M5 12h14",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5",
  pen: "M17 3l4 4L8 20H4v-4zM13 7l4 4",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  alert: "M12 3l10 18H2zM12 10v5M12 18v.01",
  file: "M6 2h8l4 4v16H6zM14 2v4h4",
  calendar: "M5 5h14v16H5zM5 9h14M9 3v4M15 3v4",
  chevR: "M9 5l7 7-7 7",
  copy: "M9 9h12v12H9zM5 15H3V3h12v2",
  archive: "M3 4h18v5H3zM5 9v11h14V9M10 13h4",
  magnet: "M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0zM5 8h4M15 8h4",
  zap: "M13 2L4 14h6l-1 8 9-12h-6z",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v5l3 2",
  x: "M18 6 6 18M6 6l12 12",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2",
} as const;

export type BosIconName = keyof typeof ICON_PATHS;

export interface BosIconProps {
  name: BosIconName;
  size?: number;
}

export function BosIcon({ name, size = 16 }: BosIconProps): ReactElement {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  published: { label: "Published", cls: "ok" },
  draft: { label: "Draft", cls: "" },
  review: { label: "Review", cls: "warn" },
  scheduled: { label: "Scheduled", cls: "info" },
  archived: { label: "Archived", cls: "outline" },
};

export function StatusBadge({ status }: { status: string }): ReactElement {
  const meta = STATUS_META[status] ?? { label: status, cls: "outline" };
  return (
    <span className={meta.cls ? `bos-badge ${meta.cls}` : "bos-badge"}>
      <span className="bos-dot" />
      {meta.label}
    </span>
  );
}

export interface ScoreRingProps {
  value: number;
  pass: boolean;
}

/** QA score ring: green when hard rules pass, amber >= 60, red below. */
export function ScoreRing({ value, pass }: ScoreRingProps): ReactElement {
  const tone = pass ? "ok" : value >= 60 ? "warn" : "bad";
  return (
    <span
      role="img"
      aria-label={`QA score ${value} of 100`}
      className={`bos-ring sm ${tone}`}
      style={{ "--bos-ring-value": value } as CSSProperties}
    >
      <span className="bos-ring-num">{value}</span>
    </span>
  );
}

const MINUTE_MS = 60_000;
const HOUR_MIN = 60;
const DAY_HOURS = 24;
const RELATIVE_MAX_DAYS = 30;

/** Coarse relative time for updatedAt stamps; falls back to a date. */
export function relativeTime(iso: string, nowMs: number = Date.now()): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const minutes = Math.floor(Math.max(0, nowMs - t) / MINUTE_MS);
  if (minutes < 1) return "just now";
  if (minutes < HOUR_MIN) return `${minutes} min ago`;
  const hours = Math.floor(minutes / HOUR_MIN);
  if (hours < DAY_HOURS) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.floor(hours / DAY_HOURS);
  if (days === 1) return "yesterday";
  if (days < RELATIVE_MAX_DAYS) return `${days} days ago`;
  return new Date(iso).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
}

