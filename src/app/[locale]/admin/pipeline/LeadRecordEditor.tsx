"use client";

// Editable lead contact fields + a notes timeline with per-note edit/delete.
// Read view by default; "Edit" swaps the fields block for a form. Notes can be
// edited inline or removed. All writes go through the pipeline server actions,
// which re-check admin on the server.

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, StickyNote, Trash2, X } from "lucide-react";
import { CrmField, CrmInput, CrmTextarea } from "../_ui/CrmModal";
import { SectionLabel } from "../_ui/CrmDrawer";
import { deleteLeadNote, updateLead, updateLeadNote, type EditLeadInput } from "./actions";

export interface EditableLeadFields {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  discordUsername: string | null;
  message: string | null;
}

export interface LeadNoteView {
  id: string;
  body: string;
  authorLabel: string;
  at: string;
}

function emptyForm(lead: EditableLeadFields): EditLeadInput {
  return {
    id: lead.id,
    email: lead.email,
    name: lead.name ?? "",
    phone: lead.phone ?? "",
    discordUsername: lead.discordUsername ?? "",
    message: lead.message ?? "",
  };
}

export default function LeadRecordEditor({
  lead,
  notes,
}: {
  lead: EditableLeadFields;
  notes: LeadNoteView[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditLeadInput>(() => emptyForm(lead));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: keyof EditLeadInput, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const startEdit = () => {
    setForm(emptyForm(lead));
    setError(null);
    setEditing(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await updateLead(form);
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "Could not save the lead.");
      return;
    }
    setEditing(false);
    router.refresh();
  };

  return (
    <div>
      {/* Contact fields */}
      <div className="mb-2 flex items-center justify-between">
        <SectionLabel>Contact</SectionLabel>
        {!editing && (
          <button type="button" onClick={startEdit} className="cos-btn ghost xs">
            <Pencil className="h-3 w-3" aria-hidden="true" /> Edit
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={save} className="crmx-modal-grid">
          {(
            [
              ["email", "Email", "email"],
              ["name", "Name", "text"],
              ["phone", "Phone", "tel"],
              ["discordUsername", "Discord", "text"],
            ] as const
          ).map(([key, label, type]) => (
            <CrmField key={key} label={label} htmlFor={`edit-${key}`}>
              <CrmInput
                id={`edit-${key}`}
                type={type}
                required={key === "email"}
                value={form[key]}
                onChange={(ev) => set(key, ev.target.value)}
              />
            </CrmField>
          ))}
          <CrmField label="Message" htmlFor="edit-message" full>
            <CrmTextarea
              id="edit-message"
              rows={3}
              maxLength={4000}
              value={form.message}
              onChange={(ev) => set("message", ev.target.value)}
            />
          </CrmField>
          {error && (
            <p className="crmx-modal-err full" role="alert">
              {error}
            </p>
          )}
          <div className="full flex gap-2">
            <button type="submit" disabled={saving} className="cos-btn primary">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {saving ? "Saving..." : "Save"}
            </button>
            <button type="button" onClick={() => setEditing(false)} className="cos-btn">
              <X className="h-3.5 w-3.5" aria-hidden="true" /> Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="crmx-facts">
            <div className="crmx-fact">
              <div className="lbl">Email</div>
              <div className="val">{lead.email}</div>
            </div>
            <div className="crmx-fact">
              <div className="lbl">Name</div>
              <div className="val">{lead.name || "—"}</div>
            </div>
            {lead.phone && (
              <div className="crmx-fact">
                <div className="lbl">Phone</div>
                <div className="val">{lead.phone}</div>
              </div>
            )}
            {lead.discordUsername && (
              <div className="crmx-fact">
                <div className="lbl">Discord</div>
                <div className="val">{lead.discordUsername}</div>
              </div>
            )}
          </div>
          {lead.message && <p className="crmx-note" style={{ marginTop: 10 }}>{lead.message}</p>}
        </>
      )}

      {/* Notes */}
      <SectionLabel>Recent activity</SectionLabel>
      <NotesList notes={notes} />
    </div>
  );
}

function NotesList({ notes }: { notes: LeadNoteView[] }) {
  return (
    <ul className="space-y-2.5" role="list">
      {notes.map((n) => (
        <NoteRow key={n.id} note={n} />
      ))}
      {notes.length === 0 && (
        <li>
          <div className="cos-empty">
            <span className="ic" aria-hidden="true">
              <StickyNote className="h-4 w-4" />
            </span>
            No notes yet.
          </div>
        </li>
      )}
    </ul>
  );
}

function NoteRow({ note }: { note: LeadNoteView }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note.body);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setBusy(true);
    setError(null);
    const res = await updateLeadNote(note.id, draft);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "Could not save.");
      return;
    }
    setEditing(false);
    router.refresh();
  };

  const remove = async () => {
    setBusy(true);
    setError(null);
    const res = await deleteLeadNote(note.id);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? "Could not delete.");
      return;
    }
    router.refresh();
  };

  return (
    <li className="rounded-md border border-border p-2.5">
      {editing ? (
        <div className="space-y-2">
          <label htmlFor={`note-edit-${note.id}`} className="sr-only">
            Edit note
          </label>
          <textarea
            id={`note-edit-${note.id}`}
            rows={2}
            maxLength={4000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="cos-input"
          />
          {error && (
            <p className="text-[11px] text-destructive" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-1.5">
            <button type="button" onClick={save} disabled={busy} className="cos-btn xs">
              <Check className="h-3 w-3" aria-hidden="true" /> Save
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(note.body);
                setEditing(false);
                setError(null);
              }}
              className="cos-btn xs"
            >
              <X className="h-3 w-3" aria-hidden="true" /> Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-xs leading-relaxed text-foreground">{note.body}</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="mono text-[10px] text-muted-foreground">
              {note.authorLabel} · {note.at}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Edit note"
                onClick={() => setEditing(true)}
                className="cos-btn ghost icon xs"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Delete note"
                onClick={remove}
                disabled={busy}
                className="cos-btn ghost danger icon xs"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>
          {error && (
            <p className="mt-1 text-[11px] text-destructive" role="alert">
              {error}
            </p>
          )}
        </>
      )}
    </li>
  );
}

