"use client";

import { useCallback, useLayoutEffect, useRef } from "react";

// Small presentational pieces for the editor chrome. All styling comes from
// blog-os.css (bos- classes); icons are inline strokes like BlogOsShell.
// StatusBadge and the small ScoreRing live in ../bos-ui (shared views file);
// the editor only adds what the views do not have.

const ED_ICON_PATHS = {
  check: "M20 6L9 17l-5-5",
  x: "M18 6L6 18M6 6l12 12",
  alert: "M12 9v4M12 16.5h.01M10.3 3.9L2.3 18a2 2 0 0 0 1.7 3h16a2 2 0 0 0 1.7-3l-8-14.1a2 2 0 0 0-3.4 0z",
  back: "M19 12H5M12 19l-7-7 7-7",
  external: "M14 4h6v6M20 4L10 14M9 5H4v15h15v-5",
  layout: "M3 3h18v18H3zM3 9h18M9 21V9",
} as const;

export type EdIconName = keyof typeof ED_ICON_PATHS;

export function EdIcon({ name, size = 14 }: { name: EdIconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ED_ICON_PATHS[name]} />
    </svg>
  );
}

export type RingTone = "ok" | "warn" | "bad";

export function ScoreRing({ value, tone, large }: { value: number; tone: RingTone; large?: boolean }) {
  return (
    <span
      className={"bos-ring " + tone + (large ? " lg" : "")}
      style={{ "--bos-ring-value": value } as React.CSSProperties}
      aria-label={`Content score ${value} of 100`}
    >
      <span className="bos-ring-num">{value}</span>
    </span>
  );
}

export type CheckState = "pass" | "warn" | "fail";

const CHECK_ICON: Record<CheckState, EdIconName> = { pass: "check", warn: "alert", fail: "x" };

export function CheckRow({ state, label, hint }: { state: CheckState; label: string; hint?: string }) {
  return (
    <div className={"bos-check " + state}>
      <span className="bos-check-ic">
        <EdIcon name={CHECK_ICON[state]} size={10} />
      </span>
      <span>
        {label}
        {hint ? <span className="bos-check-detail">{hint}</span> : null}
      </span>
    </div>
  );
}

interface AutoGrowAreaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value"> {
  value: string;
  minHeight?: number;
  areaRef?: React.MutableRefObject<HTMLTextAreaElement | null>;
}

/** Borderless canvas textarea that grows with its content (no inner scroll). */
export function AutoGrowArea({ value, minHeight = 0, areaRef, style, ...rest }: AutoGrowAreaProps) {
  const innerRef = useRef<HTMLTextAreaElement | null>(null);

  const setRefs = useCallback(
    (node: HTMLTextAreaElement | null) => {
      innerRef.current = node;
      if (areaRef) areaRef.current = node;
    },
    [areaRef],
  );

  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.max(minHeight, el.scrollHeight) + "px";
  }, [value, minHeight]);

  return (
    <textarea
      ref={setRefs}
      value={value}
      rows={1}
      style={{
        overflow: "hidden",
        resize: "none",
        // Reserve space on the server-rendered first paint; the layout
        // effect above takes over after hydration.
        minHeight: minHeight > 0 ? minHeight : undefined,
        ...style,
      }}
      {...rest}
    />
  );
}

