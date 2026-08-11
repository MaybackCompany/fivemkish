"use client";

import { useEffect, useState, useCallback } from "react";
import { FileText } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { PageHeader } from "../_ui/ui";
import { CrmList, type CrmRow } from "../_ui/CrmList";
import { CrmDrawer, DrawerHeader, DrawerActions, DrawerBody, SectionLabel, FactsGrid } from "../_ui/CrmDrawer";
import { CrmField, CrmTextarea } from "../_ui/CrmModal";
import type { Tone } from "../_ui/cells";
import type { Fact } from "../_ui/CrmDrawer";

interface Application {
  id: string;
  name: string;
  email: string;
  discordUsername: string | null;
  projectDescription: string;
  timeline: string | null;
  budgetRange: string | null;
  status: string;
  notes: string;
  createdAt: string;
}

const STATUS_CONFIG: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Pending", tone: "warn" },
  contacted: { label: "Contacted", tone: "accent" },
  accepted: { label: "Accepted", tone: "ok" },
  rejected: { label: "Rejected", tone: "crit" },
};

const STATUS_BTN_VARIANT: Record<string, string> = {
  accepted: " primary",
  rejected: " danger",
};

const COLUMNS = [
  { key: "applicant", label: "Applicant", w: "2fr" },
  { key: "status", label: "Status", w: "1fr" },
  { key: "submitted", label: "Submitted", w: "1fr", align: "right" as const },
];

function initialOf(name: string): string {
  return name.charAt(0).toUpperCase();
}

export default function ApplicationsAdminPage() {
  const { toast } = useToast();
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const fetchApplications = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await fetch("/api/admin/applications");
      if (!res.ok) {
        setLoadError("Failed to load applications. Please try again.");
        return;
      }
      const data = await res.json();
      setApplications(data);
    } catch {
      setLoadError("Failed to load applications. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  async function updateStatus(id: string, status: string) {
    try {
      const res = await fetch(`/api/admin/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        toast("Failed to update status", "error");
        return;
      }
      setApplications((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status } : a)),
      );
    } catch {
      toast("Failed to update status", "error");
    }
  }

  async function updateNotes(id: string, notes: string) {
    try {
      const res = await fetch(`/api/admin/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      });
      if (!res.ok) {
        toast("Failed to save notes", "error");
        return;
      }
      setApplications((prev) =>
        prev.map((a) => (a.id === id ? { ...a, notes } : a)),
      );
    } catch {
      toast("Failed to save notes", "error");
    }
  }

  const selected = applications.find((a) => a.id === selectedId);

  const rows: CrmRow[] = applications.map((app) => {
    const config = STATUS_CONFIG[app.status] ?? STATUS_CONFIG.pending;
    return {
      id: app.id,
      onClick: () => setSelectedId(app.id),
      selected: app.id === selectedId,
      cells: [
        {
          k: "entity",
          init: initialOf(app.name),
          name: app.name,
          sub: app.email,
        },
        { k: "status", label: config.label, tone: config.tone },
        { k: "value", align: "right", text: new Date(app.createdAt).toLocaleDateString() },
      ],
    };
  });

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<FileText className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Enterprise Applications"
        sub={`${applications.length} application${applications.length !== 1 ? "s" : ""}`}
      />

      {loadError ? (
        <div className="crmx-panel">
          <div className="crmx-lempty">
            <p style={{ color: "var(--c-crit)" }}>{loadError}</p>
            <button type="button" onClick={() => fetchApplications()} className="cos-btn xs" style={{ marginTop: 12 }}>
              Retry
            </button>
          </div>
        </div>
      ) : (
        <>
          <CrmList
            columns={COLUMNS}
            rows={rows}
            minWidth={420}
            empty={loading ? "Loading applications…" : "No applications yet"}
          />

          {selected ? (
            <ApplicationDrawer
              app={selected}
              onClose={() => setSelectedId(null)}
              onStatus={(value) => updateStatus(selected.id, value)}
              onNotesChange={(value) =>
                setApplications((prev) =>
                  prev.map((a) => (a.id === selected.id ? { ...a, notes: value } : a)),
                )
              }
              onNotesBlur={() => updateNotes(selected.id, selected.notes)}
            />
          ) : null}
        </>
      )}
    </div>
  );
}

function ApplicationDrawer({
  app,
  onClose,
  onStatus,
  onNotesChange,
  onNotesBlur,
}: {
  app: Application;
  onClose: () => void;
  onStatus: (value: string) => void;
  onNotesChange: (value: string) => void;
  onNotesBlur: () => void;
}) {
  const config = STATUS_CONFIG[app.status] ?? STATUS_CONFIG.pending;
  const facts: Fact[] = [
    { label: "Discord", value: app.discordUsername || "—" },
    { label: "Timeline", value: app.timeline || "—" },
    { label: "Budget", value: app.budgetRange || "—" },
  ];

  return (
    <CrmDrawer open onClose={onClose}>
      <DrawerHeader
        initials={initialOf(app.name)}
        eyebrow="Application"
        name={app.name}
        meta={app.email}
        status={{ label: config.label, tone: config.tone }}
        onClose={onClose}
      />

      <DrawerActions>
        {Object.entries(STATUS_CONFIG).map(([value, cfg]) => (
          <button
            key={value}
            type="button"
            onClick={() => onStatus(value)}
            aria-pressed={app.status === value}
            className={`cos-btn xs${STATUS_BTN_VARIANT[value] ?? ""}${
              app.status === value ? " selected" : ""
            }`}
          >
            {cfg.label}
          </button>
        ))}
      </DrawerActions>

      <DrawerBody>
        <SectionLabel>Details</SectionLabel>
        <FactsGrid facts={facts} />

        <SectionLabel>Project</SectionLabel>
        <p className="crmx-note" style={{ whiteSpace: "pre-wrap" }}>{app.projectDescription}</p>

        <SectionLabel>Internal notes</SectionLabel>
        <CrmField htmlFor="app-notes">
          <CrmTextarea
            id="app-notes"
            rows={3}
            value={app.notes}
            onChange={(e) => onNotesChange(e.target.value)}
            onBlur={onNotesBlur}
            aria-label="Internal notes"
            placeholder="Add internal notes..."
          />
        </CrmField>
      </DrawerBody>
    </CrmDrawer>
  );
}

