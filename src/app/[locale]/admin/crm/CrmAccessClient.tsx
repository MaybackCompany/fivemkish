"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Users, Minus, Plus } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { PageHeader } from "../_ui/ui";
import { CrmList, type CrmRow as CrmListRow, type CrmColumn } from "../_ui/CrmList";

// Admin: team-seat grants. Bonus seats add to a member's plan seat allowance
// (see lib/team.ts). Default list = anyone with a team footprint; search any
// user by name/email to grant seats.

interface SeatRow {
  userId: string;
  name: string;
  email: string | null;
  permissionLevel: number;
  tierName: string | null;
  bonusSeats: number;
  planSeats: number;
  seatsUsed: number;
}

const COLUMNS: CrmColumn[] = [
  { key: "owner", label: "Owner", w: "2fr" },
  { key: "plan", label: "Plan", w: "1.1fr" },
  { key: "seats", label: "Seats", w: "1fr" },
  { key: "bonus", label: "Bonus seats", w: "1.2fr" },
];

function initialOf(name: string): string {
  return (name.trim().charAt(0) || "?").toUpperCase();
}

export default function CrmAccessClient() {
  const { toast } = useToast();
  const [rows, setRows] = useState<SeatRow[] | null>(null);
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(
    async (query: string) => {
      const res = await fetch(`/api/admin/crm${query ? `?q=${encodeURIComponent(query)}` : ""}`).catch(() => null);
      if (!res?.ok) {
        toast("Failed to load seat list", "error");
        return;
      }
      const j = (await res.json()) as { rows: SeatRow[] };
      setRows(j.rows);
    },
    [toast],
  );

  useEffect(() => {
    load("");
  }, [load]);

  function onSearch(value: string) {
    setQ(value);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => load(value.trim()), 300);
  }

  async function patch(userId: string, data: { bonusSeats: number }) {
    setBusyId(userId);
    try {
      const res = await fetch("/api/admin/crm", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...data }),
      });
      const j = (await res.json().catch(() => ({}))) as { row?: SeatRow; error?: string };
      if (!res.ok || !j.row) {
        toast(j.error ?? "Update failed", "error");
        return;
      }
      const row = j.row;
      setRows((prev) => prev?.map((r) => (r.userId === userId ? row : r)) ?? null);
    } finally {
      setBusyId(null);
    }
  }

  const listRows: CrmListRow[] = (rows ?? []).map((r) => {
    const totalSeats = r.planSeats + r.bonusSeats;
    const busy = busyId === r.userId;
    return {
      id: r.userId,
      cells: [
        { k: "entity", init: initialOf(r.name), name: r.name, sub: r.email ?? "no email" },
        { k: "badge", text: r.tierName ?? `Level ${r.permissionLevel}` },
        { k: "mono", text: `${r.seatsUsed} / ${Math.max(0, totalSeats - 1)} used` },
        {
          k: "node",
          node: (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <button
                type="button"
                aria-label={`Remove a bonus seat for ${r.name}`}
                disabled={busy || r.bonusSeats <= 0}
                onClick={() => patch(r.userId, { bonusSeats: r.bonusSeats - 1 })}
                className="cos-btn xs icon"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span
                className="mono"
                style={{ minWidth: 20, textAlign: "center", fontSize: 13, fontWeight: 600, color: "var(--c-text)" }}
              >
                {r.bonusSeats}
              </span>
              <button
                type="button"
                aria-label={`Add a bonus seat for ${r.name}`}
                disabled={busy || r.bonusSeats >= 20}
                onClick={() => patch(r.userId, { bonusSeats: r.bonusSeats + 1 })}
                className="cos-btn xs icon"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ),
        },
      ],
    };
  });

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Users className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Team seats"
        sub={
          rows
            ? `${rows.length} listed · grant bonus seats on top of a member's plan seats.`
            : "Grant bonus seats on top of a member's plan seats."
        }
      />

      <CrmList
        search={{ value: q, onChange: onSearch, placeholder: "Search any user by name or email…" }}
        columns={COLUMNS}
        rows={listRows}
        minWidth={680}
        empty={!rows ? "Loading…" : q ? "No users match that search." : "No team owners yet."}
      />
    </div>
  );
}

