"use client";

// Interactive pipeline board: drag a card to another column to change its
// stage (optimistic, server-verified), add a lead manually, export the
// board as CSV. Click still opens the record drawer; the drawer's stage
// select stays as the keyboard/no-drag alternative.

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Plus } from "lucide-react";
import { CrmModal, CrmField, CrmInput, CrmSelect, CrmTextarea } from "../_ui/CrmModal";
import { createPipelineLead, moveLeadStage } from "./actions";

export interface BoardLead {
  id: string;
  email: string;
  name: string | null;
  source: string;
  stage: string;
  assignedToId: string | null;
  convertedToUser: boolean;
  createdAt: string;
}

export interface BoardAdmin {
  id: string;
  label: string;
}

const STAGES = [
  { id: "new", label: "New", color: "var(--c-muted)" },
  { id: "contacted", label: "Contacted", color: "var(--c-accent-2)" },
  { id: "qualified", label: "Qualified", color: "var(--c-warn)" },
  { id: "won", label: "Won", color: "var(--c-ok)" },
  { id: "lost", label: "Lost", color: "var(--c-crit)" },
] as const;

function csvCell(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

// "3d ago" / "2mo ago" — compact relative date for the card foot.
function relativeDate(iso: string): string {
  const diffDays = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (diffDays <= 0) return "today";
  if (diffDays === 1) return "1d ago";
  if (diffDays < 30) return `${diffDays}d ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)}mo ago`;
  return `${Math.floor(diffDays / 365)}y ago`;
}

// Up to two-letter initials from a name or the email local part.
function initials(name: string | null, email: string): string {
  const base = (name?.trim() || email.split("@")[0] || "").trim();
  if (!base) return "?";
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

export default function PipelineBoard({
  leads: initialLeads,
  admins,
  openLeadId,
}: {
  leads: BoardLead[];
  admins: BoardAdmin[];
  openLeadId?: string;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Optimistic overlay: lead id -> stage. Cleared implicitly when the
  // server re-renders with the same value.
  const [moved, setMoved] = useState<Record<string, string>>({});
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropStage, setDropStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dragCounter = useRef(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ email: "", name: "", phone: "", stage: "new", message: "" });

  const leads = useMemo(
    () => initialLeads.map((l) => (moved[l.id] ? { ...l, stage: moved[l.id] } : l)),
    [initialLeads, moved],
  );

  const adminName = (id: string | null) =>
    id ? (admins.find((a) => a.id === id)?.label ?? "admin") : null;

  const ownerInitials = (id: string | null) => {
    const label = adminName(id);
    if (!label) return null;
    const parts = label.split(/[\s._@-]+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return label.slice(0, 2).toUpperCase();
  };

  const byStage = useMemo(() => {
    const m = new Map<string, BoardLead[]>(STAGES.map((s) => [s.id, []]));
    for (const l of leads) (m.get(m.has(l.stage) ? l.stage : "new") ?? m.get("new"))!.push(l);
    return m;
  }, [leads]);

  const onDrop = (stage: string, droppedId: string) => {
    setDropStage(null);
    dragCounter.current = 0;
    const id = droppedId || dragId;
    setDragId(null);
    if (!id) return;
    const lead = leads.find((l) => l.id === id);
    if (!lead || lead.stage === stage) return;
    setError(null);
    setMoved((m) => ({ ...m, [id]: stage }));
    startTransition(async () => {
      const res = await moveLeadStage(id, stage);
      if (!res.ok) {
        setMoved((m) => {
          const next = { ...m };
          delete next[id];
          return next;
        });
        setError(res.error ?? "Stage change failed; try again.");
      }
      router.refresh();
    });
  };

  const exportCsv = () => {
    const rows = [
      ["Email", "Name", "Stage", "Source", "Assigned to", "Member", "Captured"],
      ...leads.map((l) => [
        l.email,
        l.name ?? "",
        l.stage,
        l.source,
        adminName(l.assignedToId) ?? "",
        l.convertedToUser ? "yes" : "no",
        new Date(l.createdAt).toISOString().slice(0, 10),
      ]),
    ];
    const csv = "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `pipeline-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const submitLead = async () => {
    setSaving(true);
    setError(null);
    const res = await createPipelineLead(form);
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "Could not create the lead.");
      return;
    }
    setModalOpen(false);
    setForm({ email: "", name: "", phone: "", stage: "new", message: "" });
    router.refresh();
    if (res.id) router.push(`/admin/pipeline?lead=${res.id}`);
  };

  const openCount = (byStage.get("new")!.length ?? 0)
    + (byStage.get("contacted")!.length ?? 0)
    + (byStage.get("qualified")!.length ?? 0);
  const wonCount = byStage.get("won")!.length;
  const lostCount = byStage.get("lost")!.length;

  return (
    <div className="min-w-0">
      {/* Stats bar + primary action */}
      <div className="crmx-board-stats">
        <div className="stats">
          <div className="crmx-board-stat">
            <span className="lbl">Open deals</span>
            <span className="val">{openCount}</span>
          </div>
          <div className="crmx-board-stat">
            <span className="lbl">Total leads</span>
            <span className="val">{leads.length}</span>
          </div>
          <div className="crmx-board-stat">
            <span className="lbl">Won</span>
            <span className="val">{wonCount}</span>
          </div>
          <div className="crmx-board-stat">
            <span className="lbl">Lost</span>
            <span className="val">{lostCount}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="cos-btn" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export CSV
          </button>
          <button type="button" className="cos-btn primary" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> New lead
          </button>
        </div>
      </div>

      {error && (
        <p className="mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="crmx-board">
        {STAGES.map((s) => {
          const items = byStage.get(s.id)!;
          return (
            <div
              key={s.id}
              aria-label={`${s.label} (${items.length})`}
              className="crmx-lane"
              data-dropover={dropStage === s.id && dragId ? "1" : "0"}
              style={
                dropStage === s.id && dragId
                  ? { borderColor: "var(--c-accent-line)" }
                  : undefined
              }
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
              }}
              onDragEnter={() => {
                dragCounter.current += 1;
                setDropStage(s.id);
              }}
              onDragLeave={() => {
                dragCounter.current -= 1;
                if (dragCounter.current <= 0) setDropStage(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                onDrop(s.id, e.dataTransfer.getData("text/plain"));
              }}
            >
              <div className="crmx-lane-head">
                <span className="dot" style={{ background: s.color }} aria-hidden="true" />
                <span className="lbl">{s.label}</span>
                <span className="count">{items.length}</span>
              </div>
              <div className="crmx-lane-body">
                {items.length === 0 ? (
                  <p className="px-1 py-3 text-center text-[11px] text-muted-foreground">
                    {dragId ? "Drop here" : "Empty"}
                  </p>
                ) : (
                  items.map((l) => (
                    <Link
                      key={l.id}
                      href={`/admin/pipeline?lead=${l.id}`}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", l.id);
                        setDragId(l.id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setDropStage(null);
                        dragCounter.current = 0;
                      }}
                      className="crmx-leadcard"
                      style={{
                        borderColor: l.id === openLeadId ? "var(--c-accent-line)" : undefined,
                        opacity: l.id === dragId ? 0.5 : undefined,
                      }}
                    >
                      <div className="row">
                        <span className="srv">{l.name || l.email}</span>
                        {l.convertedToUser && (
                          <span className="crmx-pill ok">
                            <span className="dot" />
                            Member
                          </span>
                        )}
                      </div>
                      {l.name && <div className="contact">{l.email}</div>}
                      <div className="row">
                        <span className="src">{l.source}</span>
                      </div>
                      <div className="foot">
                        <span className="owner" title={adminName(l.assignedToId) ?? "Unassigned"}>
                          {ownerInitials(l.assignedToId) ?? initials(l.name, l.email)}
                        </span>
                        <span className="age">{relativeDate(l.createdAt)}</span>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <CrmModal
        open={modalOpen}
        title="Add lead"
        sub="Capture a new lead into the pipeline"
        onClose={() => setModalOpen(false)}
        onSubmit={submitLead}
        submitLabel="Add lead"
        submitting={saving}
        error={error}
      >
        <div className="crmx-modal-grid">
          <CrmField label="Email" htmlFor="nl-email" full>
            <CrmInput
              id="nl-email"
              type="email"
              required
              autoFocus
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
          </CrmField>
          <CrmField label="Name" htmlFor="nl-name">
            <CrmInput
              id="nl-name"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </CrmField>
          <CrmField label="Phone" htmlFor="nl-phone">
            <CrmInput
              id="nl-phone"
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
          </CrmField>
          <CrmField label="Stage" htmlFor="nl-stage" full>
            <CrmSelect
              id="nl-stage"
              value={form.stage}
              onChange={(e) => setForm((f) => ({ ...f, stage: e.target.value }))}
            >
              {STAGES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </CrmSelect>
          </CrmField>
          <CrmField label="Notes / context" htmlFor="nl-msg" full>
            <CrmTextarea
              id="nl-msg"
              rows={3}
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
            />
          </CrmField>
        </div>
      </CrmModal>
    </div>
  );
}

