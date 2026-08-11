/* ===== Flags, compact inline SVG country flags for the language row =====
   Rounded via CSS (.flag-ic), each carries role="img" + aria-label so the
   language is announced, never conveyed by the flag image alone. */
import type { ReactNode } from "react";

interface FlagProps {
  label: string;
  children: ReactNode;
}

function Flag({ label, children }: FlagProps) {
  return (
    <span className="flag-ic" role="img" aria-label={label} title={label}>
      {children}
    </span>
  );
}

export function FlagDE() {
  return (
    <Flag label="German">
      <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden="true">
        <rect width="20" height="4.667" y="0" fill="#0b0b0b" />
        <rect width="20" height="4.667" y="4.667" fill="#d00000" />
        <rect width="20" height="4.667" y="9.333" fill="#ffce00" />
      </svg>
    </Flag>
  );
}

export function FlagES() {
  return (
    <Flag label="Spanish">
      <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden="true">
        <rect width="20" height="3.5" y="0" fill="#aa151b" />
        <rect width="20" height="7" y="3.5" fill="#f1bf00" />
        <rect width="20" height="3.5" y="10.5" fill="#aa151b" />
      </svg>
    </Flag>
  );
}

export function FlagGB() {
  return (
    <Flag label="English">
      <svg viewBox="0 0 60 40" width="20" height="14" aria-hidden="true">
        <rect width="60" height="40" fill="#012169" />
        <path d="M0,0 60,40 M60,0 0,40" stroke="#fff" strokeWidth="8" />
        <path d="M0,0 60,40 M60,0 0,40" stroke="#c8102e" strokeWidth="3.2" />
        <path d="M30,0 V40 M0,20 H60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 V40 M0,20 H60" stroke="#c8102e" strokeWidth="6" />
      </svg>
    </Flag>
  );
}

export function FlagFR() {
  return (
    <Flag label="French">
      <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden="true">
        <rect width="6.667" height="14" x="0" fill="#0055a4" />
        <rect width="6.667" height="14" x="6.667" fill="#ffffff" />
        <rect width="6.666" height="14" x="13.333" fill="#ef4135" />
      </svg>
    </Flag>
  );
}

export function FlagNL() {
  return (
    <Flag label="Dutch">
      <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden="true">
        <rect width="20" height="4.667" y="0" fill="#ae1c28" />
        <rect width="20" height="4.667" y="4.667" fill="#ffffff" />
        <rect width="20" height="4.666" y="9.333" fill="#21468b" />
      </svg>
    </Flag>
  );
}

export const LANGUAGE_FLAGS = [FlagDE, FlagES, FlagGB, FlagFR, FlagNL];

export function FlagStyles() {
  return (
    <style>{`
      .flag-ic {
        display: inline-flex; width: 20px; height: 14px;
        border-radius: 3px; overflow: hidden;
        box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--text) 22%, transparent),
                    0 1px 3px rgba(0,0,0,0.28);
      }
      .flag-ic svg { display: block; width: 100%; height: 100%; }
    `}</style>
  );
}

