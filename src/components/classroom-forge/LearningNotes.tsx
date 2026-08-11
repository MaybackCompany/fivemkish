"use client";

// classroom-forge/LearningNotes.tsx — the reference classroom's "Learning notes"
// section (quasar-next-classroom `classroom-app.tsx` lessonNotes): an eyebrow +
// heading over a divided grid of label/help on the left and content on the right,
// for Description / Summary / Standard operating procedure / Transcript.
//
// Read-only for students; the same rows render as textareas for an instructor
// (the CMS), so both surfaces share one layout instead of drifting apart.

import type { ReactElement } from "react";

import { cn } from "@/lib/utils";
import { RichTextEditor } from "./RichTextEditor";

/** The four authored note fields, in the reference's display order. */
export type LearningNoteKey = "description" | "summary" | "sop" | "transcript";

export interface LearningNoteValues {
  description: string;
  summary: string;
  sop: string;
  transcript: string;
}

interface NoteRow {
  key: LearningNoteKey;
  label: string;
  help: string;
  /** Taller input for the long-form fields (matches the reference). */
  rows: number;
}

const NOTE_ROWS: readonly NoteRow[] = [
  { key: "description", label: "Description", help: "What this lesson covers and why it matters.", rows: 3 },
  { key: "summary", label: "Summary", help: "The key ideas to remember after watching.", rows: 3 },
  {
    key: "sop",
    label: "Standard operating procedure",
    help: "The repeatable steps students should follow.",
    rows: 5,
  },
  { key: "transcript", label: "Transcript", help: "Optional searchable transcript for the video.", rows: 5 },
] as const;

export interface LearningNotesProps {
  values: LearningNoteValues;
  /** Editable (CMS) when provided; omit for the read-only student view. */
  onChange?: (key: LearningNoteKey, value: string) => void;
  className?: string;
}

/** True when at least one note carries content — lets the student view hide the whole section. */
export function hasAnyLearningNote(values: LearningNoteValues): boolean {
  return NOTE_ROWS.some((row) => values[row.key].trim().length > 0);
}

/**
 * "Learning notes" — Description / Summary / SOP / Transcript. Editable when
 * `onChange` is passed (CMS), otherwise read-only prose (student view).
 */
export function LearningNotes({ values, onChange, className }: LearningNotesProps): ReactElement {
  const editable = typeof onChange === "function";

  return (
    <section className={cn("border-t border-border pt-8", className)} aria-labelledby="lesson-notes-title">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Learning notes</p>
      <h2 id="lesson-notes-title" className="mt-1 text-xl font-semibold text-foreground">
        Description, summary and SOP
      </h2>

      <div className="mt-6 divide-y divide-border border-y border-border">
        {NOTE_ROWS.map((row) => {
          const value = values[row.key];
          const fieldId = `lesson-note-${row.key}`;
          return (
            <div key={row.key} className="grid gap-3 py-5 md:grid-cols-[220px_minmax(0,1fr)]">
              <div>
                {editable ? (
                  <label htmlFor={fieldId} className="text-sm font-semibold text-foreground">
                    {row.label}
                  </label>
                ) : (
                  <h3 className="text-sm font-semibold text-foreground">{row.label}</h3>
                )}
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{row.help}</p>
              </div>

              {editable && row.key === "description" ? (
                <RichTextEditor
                  id={fieldId}
                  value={value}
                  onChange={(nextValue) => onChange?.(row.key, nextValue)}
                  ariaLabel={row.label}
                />
              ) : editable ? (
                <textarea
                  id={fieldId}
                  rows={row.rows}
                  value={value}
                  onChange={(event) => onChange?.(row.key, event.target.value)}
                  placeholder={
                    row.key === "transcript" ? "No transcript available yet." : `Add ${row.label.toLowerCase()}`
                  }
                  className="w-full resize-y rounded-xl border border-input bg-background px-4 py-3 text-sm leading-6 text-foreground outline-none transition-[color,box-shadow] duration-150 placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                />
              ) : value.trim() ? (
                <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">{value}</p>
              ) : (
                <p className="text-sm italic text-muted-foreground">Not available for this lesson.</p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

