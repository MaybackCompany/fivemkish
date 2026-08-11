"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Small form primitives for the classroom CMS. The repo ships `Input` but no
 * `Textarea`/`Select`; these mirror `Input`'s token classes so the admin forms
 * stay visually native to the app surface. WCAG: every control is driven by a
 * `Field` that wires `<label htmlFor>` + optional hint/error with `aria-describedby`.
 */

/**
 * Access tiers a course can require (server allows 0-5). Labels mirror the
 * membership tiers Builder=2 / Elite=3 / Enterprise=5 used elsewhere in admin.
 */
export const PERMISSION_LEVELS: { value: number; label: string }[] = [
  { value: 0, label: "Level 0 · Free" },
  { value: 1, label: "Level 1 · Builder" },
  { value: 2, label: "Level 2 · Builder" },
  { value: 3, label: "Level 3 · Elite" },
  { value: 4, label: "Level 4 · Enterprise" },
  { value: 5, label: "Level 5 · Enterprise" },
];

/** Course authoring kinds (server enum `courseKind`). */
export const COURSE_KIND_OPTIONS: { value: "video" | "written"; label: string }[] = [
  { value: "video", label: "Video course" },
  { value: "written", label: "Written course" },
];

const controlBase =
  "flex w-full min-w-0 rounded-lg border border-input bg-background px-2.5 text-sm text-foreground outline-none transition-[color,box-shadow] duration-150 placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50";

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(controlBase, "min-h-16 py-2 leading-relaxed", className)}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <select data-slot="select" className={cn(controlBase, "h-8 pr-8", className)} {...props}>
      {children}
    </select>
  );
}

interface FieldProps {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string | null;
  children: React.ReactNode;
  className?: string;
}

/** Labeled field row: label + control + optional hint and inline error. */
export function Field({ label, htmlFor, hint, error, children, className }: FieldProps): React.ReactElement {
  const hintId = hint ? `${htmlFor}-hint` : undefined;
  const errorId = error ? `${htmlFor}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-xs font-medium text-foreground">
        {label}
      </label>
      {/* Clone is avoided: callers wire id/aria-describedby directly for clarity. */}
      <FieldDescribed describedBy={describedBy}>{children}</FieldDescribed>
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Passes `aria-describedby` onto the single control child without forcing every
 * call site to repeat it. Keeps the field accessible while staying declarative.
 */
function FieldDescribed({
  describedBy,
  children,
}: {
  describedBy?: string;
  children: React.ReactNode;
}): React.ReactElement {
  if (!describedBy || !React.isValidElement(children)) return <>{children}</>;
  const child = children as React.ReactElement<{ "aria-describedby"?: string }>;
  const existing = child.props["aria-describedby"];
  return React.cloneElement(child, {
    "aria-describedby": [existing, describedBy].filter(Boolean).join(" "),
  });
}

