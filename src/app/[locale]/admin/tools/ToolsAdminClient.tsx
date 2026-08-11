"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Pencil,
  Plus,
  Star,
  Trash2,
  Wrench,
} from "lucide-react";

import { useToast } from "@/components/ui/Toast";
import { ToolIcon, TOOL_ICON_KEYS } from "@/components/tools/ToolIcon";
import {
  TOOL_AUDIENCE_META,
  type ToolAudience,
} from "@/lib/tools-config";
import { PageHeader } from "../_ui/ui";
import { CrmCards, type CardSpec } from "../_ui/CrmCards";
import { CrmModal, CrmField, CrmInput, CrmSelect, CrmTextarea, Toggle } from "../_ui/CrmModal";

type ToolKind = "TOOL" | "DOWNLOAD" | "LINK";

const TOOL_KIND_OPTIONS: { id: ToolKind; label: string }[] = [
  { id: "TOOL", label: "Tool (external product)" },
  { id: "DOWNLOAD", label: "Download (asset file)" },
  { id: "LINK", label: "Link (reference/docs)" },
];

export interface ToolRow {
  id: string;
  name: string;
  description: string;
  url: string;
  kind: ToolKind;
  downloadUrl: string | null;
  audience: string;
  category: string;
  iconKey: string | null;
  position: number;
  featured: boolean;
  published: boolean;
}

interface Draft {
  name: string;
  description: string;
  url: string;
  kind: ToolKind;
  downloadUrl: string;
  audience: ToolAudience;
  category: string;
  iconKey: string;
  featured: boolean;
  published: boolean;
}

const emptyDraft: Draft = {
  name: "",
  description: "",
  url: "",
  kind: "TOOL",
  downloadUrl: "",
  audience: "server_owner",
  category: "",
  iconKey: "",
  featured: false,
  published: true,
};

export default function ToolsAdminClient({ initialTools }: { initialTools: ToolRow[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [activeAudience, setActiveAudience] = useState<ToolAudience>(TOOL_AUDIENCE_META[0].id);

  // Group rows by audience in the configured tab order, each sorted by position.
  const grouped = useMemo(() => {
    return TOOL_AUDIENCE_META.map((meta) => ({
      meta,
      rows: initialTools
        .filter((t) => t.audience === meta.id)
        .sort((a, b) => a.position - b.position),
    }));
  }, [initialTools]);

  function openNew() {
    setDraft({ ...emptyDraft, audience: activeAudience });
    setCreating(true);
    setEditingId(null);
  }

  function openEdit(t: ToolRow) {
    setDraft({
      name: t.name,
      description: t.description,
      url: t.url,
      kind: t.kind,
      downloadUrl: t.downloadUrl ?? "",
      audience: (TOOL_AUDIENCE_META.find((m) => m.id === t.audience)?.id ??
        "server_owner") as ToolAudience,
      category: t.category,
      iconKey: t.iconKey ?? "",
      featured: t.featured,
      published: t.published,
    });
    setEditingId(t.id);
    setCreating(false);
  }

  function close() {
    setCreating(false);
    setEditingId(null);
    setDraft(emptyDraft);
  }

  async function save() {
    if (!draft.name.trim()) {
      toast("Name is required.", "error");
      return;
    }
    if (!draft.url.trim()) {
      toast("A URL is required.", "error");
      return;
    }
    setBusy(true);
    try {
      const url = editingId ? `/api/admin/tools/${editingId}` : "/api/admin/tools";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: draft.name.trim(),
          description: draft.description.trim(),
          url: draft.url.trim(),
          kind: draft.kind,
          downloadUrl: draft.downloadUrl.trim() || null,
          audience: draft.audience,
          category: draft.category.trim(),
          iconKey: draft.iconKey.trim() || null,
          featured: draft.featured,
          published: draft.published,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Save failed");
      }
      toast(editingId ? "Tool updated." : "Tool created.", "success");
      close();
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setBusy(false);
    }
  }

  async function patch(id: string, body: Record<string, unknown>) {
    const res = await fetch(`/api/admin/tools/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error("Update failed");
  }

  async function togglePublish(t: ToolRow) {
    try {
      await patch(t.id, { published: !t.published });
      router.refresh();
    } catch {
      toast("Couldn't update publish state.", "error");
    }
  }

  async function toggleFeatured(t: ToolRow) {
    try {
      await patch(t.id, { featured: !t.featured });
      router.refresh();
    } catch {
      toast("Couldn't update featured state.", "error");
    }
  }

  // Reorder by swapping positions with the adjacent row in the same audience.
  async function move(rows: ToolRow[], index: number, dir: -1 | 1) {
    const target = rows[index + dir];
    const current = rows[index];
    if (!target || !current) return;
    try {
      await Promise.all([
        patch(current.id, { position: target.position }),
        patch(target.id, { position: current.position }),
      ]);
      router.refresh();
    } catch {
      toast("Couldn't reorder.", "error");
    }
  }

  async function remove(t: ToolRow) {
    if (!confirm(`Delete "${t.name}"? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/admin/tools/${t.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast("Tool deleted.", "success");
      router.refresh();
    } catch {
      toast("Couldn't delete the tool.", "error");
    }
  }

  const formOpen = creating || editingId !== null;

  const active = grouped.find((g) => g.meta.id === activeAudience) ?? grouped[0];
  const activeRows = active.rows;

  const items: CardSpec[] = activeRows.map((t, index) => ({
    id: t.id,
    icon: <ToolIcon iconKey={t.iconKey} className="h-5 w-5" />,
    title: t.name,
    sub: t.category || undefined,
    status: t.featured
      ? { label: "Featured", tone: "accent" as const }
      : t.published
        ? { label: "Published", tone: "ok" as const }
        : { label: "Draft", tone: "default" as const },
    meta: t.description || undefined,
    footerExtra: (
      <>
        <span className="flex flex-col" style={{ gap: 1 }}>
          <button
            type="button"
            onClick={() => move(activeRows, index, -1)}
            disabled={index === 0}
            className="t2 transition-colors hover:text-[var(--text)] disabled:opacity-30"
            aria-label="Move up"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => move(activeRows, index, 1)}
            disabled={index === activeRows.length - 1}
            className="t2 transition-colors hover:text-[var(--text)] disabled:opacity-30"
            aria-label="Move down"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
        </span>
        <a
          href={t.url}
          target="_blank"
          rel="noopener noreferrer"
          className="cos-btn ghost icon xs"
          aria-label="Open target"
        >
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <button
          type="button"
          onClick={() => toggleFeatured(t)}
          aria-label={t.featured ? "Unfeature" : "Feature"}
          className={`cos-btn ghost icon xs ${t.featured ? "text-[var(--accent)]" : ""}`}
        >
          <Star className="h-4 w-4" fill={t.featured ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          onClick={() => togglePublish(t)}
          className="cos-btn ghost xs"
          title={t.published ? "Unpublish" : "Publish"}
          style={t.published ? { color: "var(--c-ok)" } : undefined}
        >
          {t.published ? "Published" : "Draft"}
        </button>
        <button type="button" onClick={() => openEdit(t)} className="cos-btn ghost icon xs" aria-label="Edit">
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => remove(t)}
          className="cos-btn ghost icon xs hover:text-[var(--destructive)]"
          aria-label="Delete"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </>
    ),
  }));

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Wrench className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Tools"
        sub="The curated toolkit shown on /tools and inside the Library, grouped by audience. Add, revoke, reorder, and feature picks."
        actions={
          !formOpen ? (
            <button type="button" onClick={openNew} className="cos-btn primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              New tool
            </button>
          ) : undefined
        }
      />

      <CrmModal
        open={formOpen}
        title={editingId ? "Edit tool" : "New tool"}
        sub={editingId ? "Update this curated tool" : "Add a tool to the curated toolkit"}
        onClose={close}
        onSubmit={save}
        submitLabel={editingId ? "Save changes" : "Create tool"}
        submitting={busy}
      >
        <div className="crmx-modal-grid">
          <CrmField label="Name" htmlFor="tool-name">
            <CrmInput id="tool-name" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="txAdmin" autoFocus />
          </CrmField>
          <CrmField label="Audience" htmlFor="tool-audience">
            <CrmSelect id="tool-audience" value={draft.audience} onChange={(e) => setDraft({ ...draft, audience: e.target.value as ToolAudience })}>
              {TOOL_AUDIENCE_META.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </CrmSelect>
          </CrmField>
          <CrmField label="Description" htmlFor="tool-description" full>
            <CrmTextarea id="tool-description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="One line on what it does for a FiveM builder." />
          </CrmField>
          <CrmField label="URL" htmlFor="tool-url" full>
            <CrmInput id="tool-url" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} placeholder="https://... or /admin/blog" />
          </CrmField>
          <CrmField label="Kind" htmlFor="tool-kind">
            <CrmSelect id="tool-kind" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as ToolKind })}>
              {TOOL_KIND_OPTIONS.map((k) => (
                <option key={k.id} value={k.id}>{k.label}</option>
              ))}
            </CrmSelect>
          </CrmField>
          {draft.kind === "DOWNLOAD" ? (
            <CrmField label="Download URL" htmlFor="tool-download-url" hint="Path/URL of the downloadable asset.">
              <CrmInput id="tool-download-url" value={draft.downloadUrl} onChange={(e) => setDraft({ ...draft, downloadUrl: e.target.value })} placeholder="/templates/starter.lua" />
            </CrmField>
          ) : null}
          <CrmField label="Category" htmlFor="tool-category">
            <CrmInput id="tool-category" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} placeholder="Server management" />
          </CrmField>
          <CrmField label="Icon" htmlFor="tool-icon">
            <CrmSelect id="tool-icon" value={draft.iconKey} onChange={(e) => setDraft({ ...draft, iconKey: e.target.value })}>
              <option value="">Default (wrench)</option>
              {TOOL_ICON_KEYS.map((key) => (
                <option key={key} value={key}>{key}</option>
              ))}
            </CrmSelect>
          </CrmField>
        </div>

        <div style={{ marginTop: 14 }}>
          <div className="crmx-checkrow">
            <div className="body">
              <div className="t">Featured pick</div>
              <div className="s">Highlight this tool at the top of its audience.</div>
            </div>
            <Toggle on={draft.featured} onClick={() => setDraft({ ...draft, featured: !draft.featured })} label="Featured pick" />
          </div>
          <div className="crmx-checkrow">
            <div className="body">
              <div className="t">Published</div>
              <div className="s">Show this tool on /tools and inside the Library.</div>
            </div>
            <Toggle on={draft.published} onClick={() => setDraft({ ...draft, published: !draft.published })} label="Published" />
          </div>
        </div>
      </CrmModal>

      {/* Audience tabs */}
      <div className="crmx-toolbar">
        <div className="crmx-tabs" role="tablist">
          {grouped.map(({ meta, rows }) => {
            const on = meta.id === activeAudience;
            return (
              <button
                key={meta.id}
                type="button"
                role="tab"
                aria-selected={on}
                className={`crmx-tab ${on ? "active" : ""}`}
                onClick={() => setActiveAudience(meta.id)}
              >
                <ToolIcon iconKey={meta.iconKey} className="h-3.5 w-3.5" />
                {meta.label}
                <span className="crmx-tab-count">{rows.length}</span>
              </button>
            );
          })}
        </div>
      </div>

      <CrmCards
        items={items}
        empty={
          <>
            <ToolIcon iconKey={active.meta.iconKey} className="h-5 w-5 mx-auto mb-2" />
            No tools in this audience yet.
          </>
        }
      />
    </div>
  );
}

