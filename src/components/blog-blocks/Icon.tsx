// Blog OS icon set — 16px stroke icons ported from the design (js/ui.jsx
// ICON_PATHS). currentColor stroke, 1.7 width. Server-safe (no hooks).
import type { CSSProperties } from "react";

export const ICON_PATHS = {
  dashboard: "M3 3h7v5H3zM3 11h7v7H3zM13 3h8v7h-8zM13 13h8v5h-8z",
  file: "M6 2h8l4 4v16H6zM14 2v4h4",
  pen: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  gauge: "M12 14l4-6M4 19a9 9 0 1 1 16 0",
  box: "M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
  tag: "M3 11l9-9 9 9-9 9zM12 7.5v.01",
  users: "M9 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3 2.5-5 6-5s6 2 6 5M16 5.5a3 3 0 0 1 0 6M18 15.5c2 .6 3 2.2 3 4.5",
  magnet: "M5 4h4v8a3 3 0 0 0 6 0V4h4v8a7 7 0 0 1-14 0zM5 8h4M15 8h4",
  chart: "M4 20V10M10 20V4M16 20v-8M21 20H3",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1",
  plus: "M12 5v14M5 12h14",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 12m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  copy: "M8 8h12v12H8zM4 16V4h12",
  calendar: "M4 5h16v16H4zM4 9h16M8 3v4M16 3v4",
  archive: "M3 4h18v5H3zM5 9v11h14V9M10 13h4",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  chevR: "M9 5l7 7-7 7",
  chevD: "M5 9l7 7 7-7",
  check: "M4 12l5 5L20 7",
  x: "M5 5l14 14M19 5L5 19",
  alert: "M12 3l10 18H2zM12 10v5M12 18v.01",
  arrowUp: "M12 19V5M5 12l7-7 7 7",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4",
  moon: "M20 14A8 8 0 1 1 10 4a7 7 0 0 0 10 10z",
  external: "M14 4h6v6M20 4L10 14M9 5H4v15h15v-5",
  globe: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2c3 3 4 6.5 4 10s-1 7-4 10c-3-3-4-6.5-4-10s1-7 4-10",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3",
  edit: "M14 5l5 5L8 21H3v-5zM12 7l5 5",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6",
  sparkle: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 4l.7 2L22 7l-2.3 1L19 10l-.7-2L16 7l2.3-1z",
  type: "M5 6V4h14v2M12 4v16M9 20h6",
  layout: "M3 4h18v16H3zM3 10h18M9 10v10",
  list: "M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01",
  "list-num": "M4 5h2M4 11h2M4 17h2M9 6h12M9 12h12M9 18h12",
  image: "M3 5h18v14H3zM8 11a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM5 19l6-6 4 4 3-3 3 3",
  grid: "M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z",
  play: "M5 4l15 8-15 8z",
  code: "M8 6l-6 6 6 6M16 6l6 6-6 6",
  quote: "M5 13a4 4 0 0 1 4-7v4c0 4-2 6-4 7zM15 13a4 4 0 0 1 4-7v4c0 4-2 6-4 7z",
  hash: "M9 4L7 20M17 4l-2 16M4 9h17M3 15h17",
  columns: "M4 4h7v16H4zM13 4h7v16h-7z",
  help: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 1-1 1.7M12 17v.01",
  package: "M4 8l8-4 8 4v8l-8 4-8-4zM12 12l8-4M12 12L4 8M12 12v8",
  table: "M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14",
  scale: "M12 4v16M7 7L4 13a3 3 0 0 0 6 0zM17 7l-3 6a3 3 0 0 0 6 0zM5 7h14M9 20h6",
  pin: "M12 17v5M5 10l7-7 7 7-3 1v4l-4 2-4-2v-4z",
  door: "M14 3h6v18h-6M14 12h.01M3 12h11M6 9l-3 3 3 3",
  flag: "M5 3v18M5 4h13l-3 4 3 4H5",
  bento: "M3 3h10v6H3zM15 3h6v10h-6zM3 11h10v10H3zM15 15h6v6h-6z",
  smile: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 10h.01M15 10h.01M8.5 14.5c1 1.2 2.2 1.7 3.5 1.7s2.5-.5 3.5-1.7",
  cloud: "M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19.5 10 4 4 0 0 1 18 18z",
  link: "M9 15l6-6M7 11l-2.5 2.5a4 4 0 0 0 6 6L13 17M11 7l2.5-2.5a4 4 0 0 1 6 6L17 13",
  user: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6",
  share: "M18 8a3 3 0 1 0-2.8-4M18 8a3 3 0 0 1-2.8 4M6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0-2.8-4M8.7 10.7l6.6-3.4M8.7 13.3l6.6 3.4",
  zap: "M13 2L4 14h6l-1 8 9-12h-6z",
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4z",
  monitor: "M3 4h18v12H3zM9 20h6M12 16v4",
  tablet: "M5 3h14v18H5zM11 18h2",
  phone: "M7 2h10v20H7zM11 19h2",
  funnel: "M3 4h18l-7 8v7l-4 2v-9z",
  history: "M3 12a9 9 0 1 1 3 6.7M3 12V7m0 5h5M12 7v5l3 3",
  download: "M12 3v12M6 11l6 6 6-6M4 21h16",
  refresh: "M20 8A8 8 0 0 0 5.5 5.5L3 8m0-5v5h5M4 16a8 8 0 0 0 14.5 2.5L21 16m0 5v-5h-5",
} as const;

export type IconName = keyof typeof ICON_PATHS;

export function Icon({
  name,
  size = 16,
  stroke = 1.7,
  style,
  className,
}: {
  name: IconName;
  size?: number;
  stroke?: number;
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={style}
      className={className}
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICON_PATHS[name] ?? ICON_PATHS.box} />
    </svg>
  );
}

