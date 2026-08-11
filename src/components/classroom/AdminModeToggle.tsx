"use client";

import { ShieldCheck, type LucideIcon } from "lucide-react";
import type { ReactElement } from "react";

interface AdminModeToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Optional override icon; defaults to a shield to signal admin chrome. */
  icon?: LucideIcon;
  /** Visually hidden helper, e.g. "Visible to admins only". */
  title?: string;
  className?: string;
}

/**
 * Amber "Admin" toggle chip — the warning-tinted authoring switch from the
 * design prototype. Visible only to admins (the caller gates rendering); the
 * actual mutations remain protected by `requireAdmin` server-side.
 */
export function AdminModeToggle({
  checked,
  onChange,
  icon: Icon = ShieldCheck,
  title = "Visible to admins only",
  className = "",
}: AdminModeToggleProps): ReactElement {
  return (
    <label
      title={title}
      className={`inline-flex select-none items-center gap-2.5 rounded-full border px-3 py-1.5 transition-colors cursor-pointer ${
        checked
          ? "border-warning bg-[var(--warning-tint)]"
          : "border-border bg-card hover:border-warning/50"
      } ${className}`}
    >
      <Icon
        className={`h-3.5 w-3.5 ${checked ? "text-warning" : "text-muted-foreground"}`}
        aria-hidden="true"
      />
      <span
        className={`text-[12.5px] font-semibold ${
          checked ? "text-warning" : "text-muted-foreground"
        }`}
      >
        Admin
      </span>
      <span className="relative inline-flex shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer absolute inset-0 m-0 cursor-pointer opacity-0"
          aria-label="Toggle admin authoring mode"
        />
        <span
          aria-hidden="true"
          className={`block h-[18px] w-[32px] rounded-full border transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-warning ${
            checked ? "border-transparent bg-warning" : "border-[var(--border-strong)] bg-muted"
          }`}
        >
          <span
            className={`mt-[2px] block h-[12px] w-[12px] rounded-full motion-safe:transition-transform ${
              checked
                ? "translate-x-[17px] bg-[var(--warning-foreground)]"
                : "translate-x-[3px] bg-muted-foreground"
            }`}
          />
        </span>
      </span>
    </label>
  );
}

