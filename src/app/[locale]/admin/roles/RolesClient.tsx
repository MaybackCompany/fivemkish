"use client";

import { useEffect, useState } from "react";
import { Shield } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageHeader, FootCount } from "../_ui/ui";
import { CrmList, type CrmRow } from "../_ui/CrmList";
import { CrmModal, CrmField, CrmInput, CrmSelect } from "../_ui/CrmModal";

interface RoleMapping {
  id: string;
  discordRoleId: string;
  roleName: string;
  permissionLevel: number;
}

const COLUMNS = [
  { key: "role", label: "Role Name", w: "2fr" },
  { key: "discord", label: "Discord Role ID", w: "2fr" },
  { key: "level", label: "Level", w: "1.4fr" },
  { key: "actions", label: "", w: "90px", align: "right" as const },
];

export default function RoleMappingPage() {
  const { toast } = useToast();
  const [mappings, setMappings] = useState<RoleMapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [discordRoleId, setDiscordRoleId] = useState("");
  const [roleName, setRoleName] = useState("");
  const [permissionLevel, setPermissionLevel] = useState(1);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    fetchMappings();
  }, []);

  async function fetchMappings() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/roles");
      if (res.ok) {
        setMappings(await res.json());
      } else {
        setError("Failed to load role mappings. Please try again.");
      }
    } catch {
      setError("Failed to load role mappings. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    setDiscordRoleId("");
    setRoleName("");
    setPermissionLevel(1);
    setShowForm(false);
    setFormError(null);
  }

  async function handleSubmit() {
    if (!discordRoleId.trim() || !roleName.trim()) {
      setFormError("Discord Role ID and Role Name are required.");
      return;
    }
    setSaving(true);
    setFormError(null);

    const res = await fetch("/api/admin/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ discordRoleId, roleName, permissionLevel }),
    });

    if (res.ok) {
      resetForm();
      fetchMappings();
      toast("Role mapping added");
    } else {
      setFormError("Failed to add role mapping. Please try again.");
      toast("Failed to add role mapping", "error");
    }
    setSaving(false);
  }

  function handleDelete(id: string) {
    setConfirmAction({
      title: "Delete Role Mapping",
      message: "This will remove this Discord role mapping. Users with this role will lose their permission level on next login.",
      onConfirm: async () => {
        const res = await fetch(`/api/admin/roles?id=${id}`, { method: "DELETE" });
        if (res.ok) {
          fetchMappings();
          toast("Role mapping deleted");
        }
        setConfirmAction(null);
      },
    });
  }

  // Labels = the lowest membership tier whose permissionLevel meets the
  // requirement (Builder=2, Elite=3, Enterprise=5 per prisma/seed.ts).
  const levelLabels: Record<number, string> = {
    0: "Free",
    1: "Builder",
    2: "Builder",
    3: "Elite",
    4: "Enterprise",
    5: "Enterprise",
  };

  const rows: CrmRow[] = mappings.map((m) => ({
    id: m.id,
    cells: [
      { k: "entity", init: (m.roleName[0] ?? "?").toUpperCase(), name: m.roleName },
      { k: "mono", text: m.discordRoleId },
      { k: "badge", text: `Level ${m.permissionLevel}, ${levelLabels[m.permissionLevel]}`, tone: "accent" },
      {
        k: "node",
        node: (
          <span className="crmx-cell-val right">
            <button type="button" className="cos-btn danger xs" onClick={() => handleDelete(m.id)}>
              Delete
            </button>
          </span>
        ),
      },
    ],
  }));

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Shield className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Discord Role Mapping"
        sub="Map Discord role IDs to permission levels. Users with these roles will gain access to courses at the corresponding level."
        actions={
          <button type="button" className="cos-btn primary" onClick={() => setShowForm(true)}>
            New mapping
          </button>
        }
      />

      {/* Add mapping modal */}
      <CrmModal
        open={showForm}
        title="New role mapping"
        sub="Map a Discord role to a permission level"
        onClose={resetForm}
        onSubmit={handleSubmit}
        submitLabel="Add Mapping"
        submitting={saving}
        error={formError}
      >
        <div className="crmx-modal-grid">
          <CrmField label="Discord Role ID" htmlFor="role-discord-id" full>
            <CrmInput
              id="role-discord-id"
              type="text"
              value={discordRoleId}
              onChange={(e) => setDiscordRoleId(e.target.value)}
              placeholder="e.g. 123456789012345678"
              autoFocus
            />
          </CrmField>
          <CrmField label="Role Name" htmlFor="role-name">
            <CrmInput
              id="role-name"
              type="text"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="e.g. Premium Member"
            />
          </CrmField>
          <CrmField label="Permission Level" htmlFor="role-permission-level">
            <CrmSelect
              id="role-permission-level"
              value={permissionLevel}
              onChange={(e) => setPermissionLevel(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  Level {n}, {levelLabels[n]}
                </option>
              ))}
            </CrmSelect>
          </CrmField>
        </div>
      </CrmModal>

      {error && mappings.length === 0 && !loading ? (
        <div className="crmx-panel">
          <div className="crmx-lempty">
            <p style={{ color: "var(--c-crit)" }}>{error}</p>
            <button type="button" className="cos-btn xs" style={{ marginTop: 12 }} onClick={() => fetchMappings()}>
              Retry
            </button>
          </div>
        </div>
      ) : (
        <CrmList
          columns={COLUMNS}
          rows={rows}
          minWidth={640}
          empty={loading ? "Loading…" : "No role mappings yet. Add one above."}
          footer={!loading && mappings.length > 0 ? <FootCount>{mappings.length} mappings</FootCount> : undefined}
        />
      )}

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.title ?? ""}
        message={confirmAction?.message ?? ""}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => confirmAction?.onConfirm()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}

