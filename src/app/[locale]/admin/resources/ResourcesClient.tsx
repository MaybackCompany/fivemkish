"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Plus, Pencil, Trash2, ExternalLink, FileText } from "lucide-react";

import { useToast } from "@/components/ui/Toast";
import { PageHeader, FootCount } from "../_ui/ui";
import { CrmList, type CrmRow } from "../_ui/CrmList";
import { CrmModal, CrmField, CrmInput, CrmSelect, CrmTextarea, Toggle } from "../_ui/CrmModal";

interface Category {
  id: string;
  name: string;
  slug: string;
  emoji: string | null;
}

interface ResourceRow {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  kind: string;
  externalUrl: string | null;
  thumbnailUrl: string | null;
  permissionLevel: number;
  productId: string | null;
  published: boolean;
  categoryId: string | null;
  downloadCount: number;
  category: { id: string; name: string; emoji: string | null } | null;
}

interface Props {
  initialResources: ResourceRow[];
  categories: Category[];
}

interface Draft {
  title: string;
  description: string;
  kind: "link" | "template";
  externalUrl: string;
  permissionLevel: number;
  productId: string;
  categoryName: string;
  published: boolean;
}

const LEVELS = [
  { value: 0, label: "0 · Public" },
  { value: 1, label: "1 · Free members" },
  { value: 2, label: "2 · Tier 2" },
  { value: 3, label: "3 · Tier 3" },
  { value: 4, label: "4 · Tier 4" },
  { value: 5, label: "5 · Tier 5" },
];

const emptyDraft: Draft = {
  title: "",
  description: "",
  kind: "link",
  externalUrl: "",
  permissionLevel: 1,
  productId: "",
  categoryName: "",
  published: false,
};

const COLUMNS = [
  { key: "title", label: "Title", w: "2.4fr" },
  { key: "kind", label: "Kind", w: "1fr" },
  { key: "tier", label: "Tier", w: "1fr" },
  { key: "category", label: "Category", w: "1.4fr" },
  { key: "opens", label: "Opens", w: "0.8fr", align: "right" as const },
  { key: "status", label: "Status", w: "1fr" },
  { key: "actions", label: "", w: "90px", align: "right" as const },
];

export default function ResourcesClient({ initialResources, categories }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [busy, setBusy] = useState(false);

  function openNew() {
    setDraft(emptyDraft);
    setCreating(true);
    setEditingId(null);
  }

  function openEdit(r: ResourceRow) {
    setDraft({
      title: r.title,
      description: r.description ?? "",
      kind: r.kind === "template" ? "template" : "link",
      externalUrl: r.externalUrl ?? "",
      permissionLevel: r.permissionLevel,
      productId: r.productId ?? "",
      categoryName: r.category?.name ?? "",
      published: r.published,
    });
    setEditingId(r.id);
    setCreating(false);
  }

  function close() {
    setCreating(false);
    setEditingId(null);
    setDraft(emptyDraft);
  }

  async function save() {
    if (!draft.title.trim()) {
      toast("Title is required.", "error");
      return;
    }
    if (!draft.externalUrl.trim()) {
      toast("A URL is required for links and templates.", "error");
      return;
    }
    setBusy(true);
    try {
      const url = editingId ? `/api/admin/resources/${editingId}` : "/api/admin/resources";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: draft.title.trim(),
          description: draft.description.trim() || null,
          kind: draft.kind,
          externalUrl: draft.externalUrl.trim(),
          permissionLevel: draft.permissionLevel,
          productId: draft.productId.trim() || null,
          categoryName: draft.categoryName.trim() || undefined,
          published: draft.published,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Save failed");
      }
      toast(editingId ? "Resource updated." : "Resource created.", "success");
      close();
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(r: ResourceRow) {
    try {
      const res = await fetch(`/api/admin/resources/${r.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: !r.published }),
      });
      if (!res.ok) throw new Error("Update failed");
      router.refresh();
    } catch {
      toast("Couldn't update publish state.", "error");
    }
  }

  async function remove(r: ResourceRow) {
    if (!confirm(`Delete "${r.title}"? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/admin/resources/${r.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast("Resource deleted.", "success");
      router.refresh();
    } catch {
      toast("Couldn't delete the resource.", "error");
    }
  }

  const formOpen = creating || editingId !== null;

  const rows: CrmRow[] = initialResources.map((r) => ({
    id: r.id,
    cells: [
      {
        k: "node",
        node: (
          <span className="crmx-cell-entity">
            <span style={{ minWidth: 0 }}>
              <span className="crmx-cell-name" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                {r.title}
                {r.externalUrl ? (
                  <a
                    href={r.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="t2 hover:text-[var(--accent)]"
                    aria-label="Open target"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : null}
              </span>
              {r.description ? <span className="crmx-cell-sub">{r.description}</span> : null}
            </span>
          </span>
        ),
      },
      { k: "badge", text: r.kind, tone: r.kind === "template" ? "accent" : "default" },
      { k: "text", text: `Level ${r.permissionLevel}` },
      { k: "text", text: r.category ? `${r.category.emoji ?? ""} ${r.category.name}`.trim() : "—" },
      { k: "value", align: "right", text: String(r.downloadCount) },
      {
        k: "node",
        node: (
          <span>
            <button
              type="button"
              onClick={() => togglePublish(r)}
              className={`crmx-pill ${r.published ? "ok" : ""}`}
              style={{ cursor: "pointer", border: "none" }}
            >
              <span className="dot" />
              {r.published ? "Published" : "Draft"}
            </button>
          </span>
        ),
      },
      {
        k: "node",
        node: (
          <span className="crmx-cell-val right" style={{ display: "inline-flex", gap: 6, justifyContent: "flex-end" }}>
            <button type="button" onClick={() => openEdit(r)} className="cos-btn ghost icon xs" aria-label="Edit">
              <Pencil className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => remove(r)} className="cos-btn danger icon xs" aria-label="Delete">
              <Trash2 className="h-4 w-4" />
            </button>
          </span>
        ),
      },
    ],
  }));

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<FileText className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Resources"
        sub="Downloadable links and templates for the member library. Gated by tier or per-resource purchase."
        actions={
          !formOpen ? (
            <button type="button" onClick={openNew} className="cos-btn primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              New resource
            </button>
          ) : null
        }
      />

      <CrmModal
        open={formOpen}
        wide
        title={editingId ? "Edit resource" : "New resource"}
        sub={editingId ? "Update this member library resource" : "Add a link or template to the member library"}
        onClose={close}
        onSubmit={save}
        submitLabel={editingId ? "Save changes" : "Create resource"}
        submitting={busy}
      >
        <div className="crmx-modal-grid">
          <CrmField label="Title" htmlFor="resource-title" full>
            <CrmInput id="resource-title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="FiveM server launch checklist" autoFocus />
          </CrmField>
          <CrmField label="Description" htmlFor="resource-description" full>
            <CrmTextarea id="resource-description" rows={3} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="One or two lines on what this resource is." />
          </CrmField>
          <CrmField label="Kind" htmlFor="resource-kind">
            <CrmSelect id="resource-kind" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Draft["kind"] })}>
              <option value="link">Link</option>
              <option value="template">Template</option>
            </CrmSelect>
          </CrmField>
          <CrmField label="Minimum tier" htmlFor="resource-tier">
            <CrmSelect id="resource-tier" value={draft.permissionLevel} onChange={(e) => setDraft({ ...draft, permissionLevel: Number(e.target.value) })}>
              {LEVELS.map((l) => (
                <option key={l.value} value={l.value}>{l.label}</option>
              ))}
            </CrmSelect>
          </CrmField>
          <CrmField label="URL" htmlFor="resource-url" full>
            <CrmInput id="resource-url" value={draft.externalUrl} onChange={(e) => setDraft({ ...draft, externalUrl: e.target.value })} placeholder="https://..." />
          </CrmField>
          <CrmField label="Category (optional)" htmlFor="resource-category">
            <CrmInput id="resource-category" value={draft.categoryName} onChange={(e) => setDraft({ ...draft, categoryName: e.target.value })} placeholder="Templates" list="resource-categories" />
            <datalist id="resource-categories">
              {categories.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </CrmField>
          <CrmField label="Unlock product ID (optional)" htmlFor="resource-product">
            <CrmInput id="resource-product" value={draft.productId} onChange={(e) => setDraft({ ...draft, productId: e.target.value })} placeholder="prod_… (per-resource purchase)" />
          </CrmField>
          <div className="crmx-field full">
            <div className="crmx-checkrow">
              <div className="body">
                <div className="t">Published</div>
                <div className="s">Visible in the member library</div>
              </div>
              <Toggle on={draft.published} onClick={() => setDraft({ ...draft, published: !draft.published })} label="Published" />
            </div>
          </div>
        </div>
      </CrmModal>

      <CrmList
        columns={COLUMNS}
        rows={rows}
        minWidth={920}
        empty="No resources yet. Create your first one."
        footer={initialResources.length > 0 ? <FootCount>{initialResources.length} resources</FootCount> : undefined}
      />
    </div>
  );
}

