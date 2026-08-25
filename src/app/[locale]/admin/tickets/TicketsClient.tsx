"use client";

import { useEffect, useState } from "react";
import { Ticket, Loader2, Check } from "@/components/icons";
import { PageHeader } from "../_ui/ui";
import { CrmField, CrmInput, CrmTextarea } from "../_ui/CrmModal";
import { SectionLabel } from "../_ui/CrmDrawer";
import { CrmList, type CrmRow, type CrmTab } from "../_ui/CrmList";
import type { Tone } from "../_ui/cells";

interface AdminTicket {
  id: string;
  status: "pending" | "in_progress" | "completed" | "cancelled";
  clientMessage: string;
  teamNotes: string;
  discordThread: string | null;
  assignedTo: string | null;
  openedAt: string;
  updatedAt: string;
  completedAt: string | null;
  product: {
    slug: string;
    title: string;
    pathTag: string | null;
    deliveryChannel: string;
    price: number;
  };
  user: {
    id: string;
    email: string | null;
    displayName: string;
  };
}

const STATUSES = ["pending", "in_progress", "completed", "cancelled"] as const;

const STATUS_TONE: Record<AdminTicket["status"], Tone> = {
  pending: "warn",
  in_progress: "accent",
  completed: "ok",
  cancelled: "crit",
};

const TABS: { key: string; label: string }[] = [
  { key: "", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "in_progress", label: "In progress" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

const COLUMNS = [
  { key: "ticket", label: "Ticket / Client", w: "2.4fr" },
  { key: "type", label: "Type", w: "1.3fr" },
  { key: "status", label: "Status", w: "1.4fr" },
  { key: "created", label: "Created", w: "1fr", align: "right" as const },
];

const EMPTY_COUNTS: Record<AdminTicket["status"], number> = {
  pending: 0,
  in_progress: 0,
  completed: 0,
  cancelled: 0,
};

function formatPrice(cents: number): string {
  const dollars = cents / 100;
  return dollars % 1 === 0 ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

function initialOf(name: string): string {
  return name.charAt(0).toUpperCase();
}

export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState<AdminTicket[] | null>(null);
  const [filter, setFilter] = useState<string>("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState(EMPTY_COUNTS);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    fetch(`/api/admin/tickets${filter ? `?status=${filter}` : ""}`)
      .then((r) => r.json())
      .then((d: {
        tickets?: AdminTicket[];
        counts?: Record<AdminTicket["status"], number>;
        total?: number;
        error?: string;
      }) => {
        if (d.error) {
          setError(d.error);
          return;
        }
        setTickets(d.tickets ?? []);
        setCounts(d.counts ?? EMPTY_COUNTS);
        setTotal(d.total ?? 0);
      })
      .catch(() => setError("Unable to load tickets."));
  }, [filter]);

  async function updateTicket(id: string, patch: Partial<AdminTicket>) {
    setUpdatingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/tickets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Update failed");
      const current = (tickets ?? []).find((ticket) => ticket.id === id);
      const nextStatus = (data.ticket?.status ?? current?.status) as
        | AdminTicket["status"]
        | undefined;
      if (current && nextStatus && current.status !== nextStatus) {
        setCounts((previous) => ({
          ...previous,
          [current.status]: Math.max(0, previous[current.status] - 1),
          [nextStatus]: previous[nextStatus] + 1,
        }));
      }
      setTickets((prev) => {
        if (filter && nextStatus && nextStatus !== filter) {
          return (prev ?? []).filter((ticket) => ticket.id !== id);
        }
        return (prev ?? []).map((ticket) =>
          ticket.id === id ? { ...ticket, ...data.ticket } : ticket,
        );
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setUpdatingId(null);
    }
  }

  const tabs: CrmTab[] = TABS.map((t) => ({
    key: t.key,
    label: t.label,
    count: t.key === "" ? total : counts[t.key as AdminTicket["status"]] ?? 0,
  }));

  const rows: CrmRow[] = (tickets ?? []).map((t) => {
    const statusSelect = (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
        <select
          value={t.status}
          onChange={(e) => updateTicket(t.id, { status: e.target.value as AdminTicket["status"] })}
          onClick={(e) => e.stopPropagation()}
          disabled={updatingId === t.id}
          aria-label={`Status for ${t.product.title}`}
          className="cos-select"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace("_", " ")}
            </option>
          ))}
        </select>
        {updatingId === t.id ? (
          <Loader2 className="h-4 w-4 animate-spin" style={{ color: "var(--c-muted)" }} aria-hidden="true" />
        ) : null}
        {t.completedAt ? <Check className="h-4 w-4" style={{ color: "var(--c-ok)" }} aria-hidden="true" /> : null}
      </span>
    );

    return {
      id: t.id,
      onClick: () => setExpandedId((cur) => (cur === t.id ? null : t.id)),
      selected: expandedId === t.id,
      cells: [
        {
          k: "entity",
          init: initialOf(t.user.displayName),
          name: t.product.title,
          sub: `${t.user.displayName} · ${t.user.email ?? "no email"}`,
        },
        {
          k: "text",
          text: t.product.deliveryChannel,
          sub: formatPrice(t.product.price),
        },
        { k: "node", node: statusSelect },
        { k: "value", align: "right", text: new Date(t.openedAt).toLocaleDateString() },
      ],
    };
  });

  const expanded = expandedId ? (tickets ?? []).find((t) => t.id === expandedId) : null;

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Ticket className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Service tickets"
        sub={tickets ? `${total} total` : "Delivery tickets, assignments and team notes"}
      />

      {error ? (
        <div className="crmx-panel">
          <div className="crmx-lempty" style={{ color: "var(--c-crit)" }}>{error}</div>
        </div>
      ) : null}

      <CrmList
        tabs={tabs}
        activeTab={filter}
        onTab={(k) => {
          setFilter(k);
          setExpandedId(null);
        }}
        columns={COLUMNS}
        rows={rows}
        minWidth={820}
        empty={!tickets ? "Loading tickets…" : "No tickets in this view."}
      />

      {expanded ? (
        <div className="crmx-card pad">
          <div className="crmx-card-head" style={{ padding: "0 0 16px", marginBottom: 18 }}>
            <div style={{ minWidth: 0 }}>
              <div className="crmx-card-title">{expanded.product.title}</div>
              <div className="crmx-card-sub">
                {expanded.user.displayName} · {expanded.user.email ?? "no email"}
              </div>
            </div>
            <span className={`crmx-pill ${STATUS_TONE[expanded.status] !== "default" ? STATUS_TONE[expanded.status] : ""}`}>
              <span className="dot" />
              {expanded.status.replace("_", " ")}
            </span>
          </div>

          {expanded.clientMessage ? (
            <>
              <SectionLabel>Client message</SectionLabel>
              <div className="crmx-note" style={{ whiteSpace: "pre-line", marginBottom: 4 }}>
                {expanded.clientMessage}
              </div>
            </>
          ) : null}

          <SectionLabel>Delivery</SectionLabel>
          <div className="crmx-modal-grid">
            <CrmField label="Assigned to" htmlFor={`ticket-assigned-${expanded.id}`}>
              <CrmInput
                id={`ticket-assigned-${expanded.id}`}
                type="text"
                defaultValue={expanded.assignedTo ?? ""}
                onBlur={(e) =>
                  e.target.value !== (expanded.assignedTo ?? "") &&
                  updateTicket(expanded.id, { assignedTo: e.target.value || null })
                }
                placeholder="team member"
              />
            </CrmField>
            <CrmField label="Discord thread" htmlFor={`ticket-thread-${expanded.id}`}>
              <CrmInput
                id={`ticket-thread-${expanded.id}`}
                type="text"
                defaultValue={expanded.discordThread ?? ""}
                onBlur={(e) =>
                  e.target.value !== (expanded.discordThread ?? "") &&
                  updateTicket(expanded.id, { discordThread: e.target.value || null })
                }
                placeholder="https://discord.com/channels/..."
              />
            </CrmField>
            <CrmField label="Team notes" htmlFor={`ticket-notes-${expanded.id}`} full>
              <CrmTextarea
                id={`ticket-notes-${expanded.id}`}
                defaultValue={expanded.teamNotes}
                onBlur={(e) =>
                  e.target.value !== expanded.teamNotes &&
                  updateTicket(expanded.id, { teamNotes: e.target.value })
                }
                rows={3}
                placeholder="internal notes"
              />
            </CrmField>
          </div>

          <SectionLabel>Status</SectionLabel>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <select
              value={expanded.status}
              onChange={(e) => updateTicket(expanded.id, { status: e.target.value as AdminTicket["status"] })}
              disabled={updatingId === expanded.id}
              aria-label={`Status for ${expanded.product.title}`}
              className="cos-select"
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace("_", " ")}
                </option>
              ))}
            </select>
            {updatingId === expanded.id ? (
              <Loader2 className="h-4 w-4 animate-spin" style={{ color: "var(--c-muted)" }} aria-hidden="true" />
            ) : expanded.completedAt ? (
              <Check className="h-4 w-4" style={{ color: "var(--c-ok)" }} aria-hidden="true" />
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
