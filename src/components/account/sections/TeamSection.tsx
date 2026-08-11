"use client";

import { useEffect, useState } from "react";
import { Users2, UserPlus, X, Mail, ArrowRight } from "lucide-react";
import { LoadingState } from "@/components/ui/LoadingState";
import { SeatUpsellModal, useSeatUpsell, type SeatUpsellInfo } from "./SeatUpsellModal";

// Customer team seats: invite teammates onto your membership, see seat usage,
// manage roles, revoke/resend. Hidden entirely when the plan grants only 1 seat.

interface SeatSummary {
  purchased: number;
  used: number;
  pending: number;
  available: number;
  canInvite: boolean;
}
interface Member {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  seatRole: string;
  accessLevel: string;
  since: string;
}
interface Invite {
  id: string;
  email: string;
  seatRole: string;
  accessLevel: string;
  expiresAt: string;
}
interface TeamData {
  summary: SeatSummary;
  members: Member[];
  invites: Invite[];
}

const ROLES = [
  { id: "developer", label: "Developer" },
  { id: "manager", label: "Manager" },
  { id: "support", label: "Support" },
  { id: "viewer", label: "Viewer" },
];

export function TeamSection() {
  const [data, setData] = useState<TeamData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("developer");
  const [busy, setBusy] = useState(false);
  const { upsell, openUpsell, closeUpsell, interceptResponse } = useSeatUpsell();

  const load = () =>
    fetch("/api/team")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: TeamData) => setData(d))
      .catch(() => setError("Could not load your team."));

  useEffect(() => {
    load();
  }, []);

  if (error && !data) {
    return (
      <section id="team" className="scroll-mt-24">
        <p className="text-sm text-muted-foreground">{error}</p>
      </section>
    );
  }
  if (!data) {
    return (
      <section id="team" className="scroll-mt-24">
        <LoadingState label="Loading your team..." />
      </section>
    );
  }

  // Single-seat plans: nothing to manage. Show a quiet add-seats nudge only.
  const oneSeat = data.summary.purchased <= 1;

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), seatRole: role, accessLevel: "full" }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        // 403 insufficient_seats opens the seat-purchase modal instead of an error line.
        if (!interceptResponse(res.status, j)) setError(j.error ?? "Invite failed.");
        return;
      }
      setEmail("");
      await load();
    } finally {
      setBusy(false);
    }
  }

  // "Add seats" entry points fetch live pricing, then open the modal.
  async function openSeatPurchase() {
    const res = await fetch("/api/team/seats").catch(() => null);
    const j = res?.ok ? await res.json().catch(() => null) : null;
    const info: SeatUpsellInfo = {
      seatsPurchased: j?.summary?.purchased ?? data?.summary.purchased ?? 1,
      seatsUsed: (j?.summary?.used ?? 0) + (j?.summary?.pending ?? 0),
      seatPriceMinor: j?.billing?.seatPriceMinor ?? null,
      currency: j?.billing?.currency ?? "USD",
      interval: j?.billing?.interval ?? null,
      tierName: j?.billing?.tierName ?? null,
      purchasable: Boolean(j?.billing?.purchasable),
    };
    openUpsell(info);
  }

  async function revokeMember(id: string) {
    await fetch(`/api/team/member/${id}`, { method: "DELETE" });
    await load();
  }
  async function cancelInvite(id: string) {
    await fetch(`/api/team/invite/${id}`, { method: "DELETE" });
    await load();
  }
  async function resend(id: string) {
    await fetch(`/api/team/invite/${id}`, { method: "POST" });
  }

  const { summary } = data;
  const usedTotal = summary.used + summary.pending;

  return (
    <section id="team" className="scroll-mt-24">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <Users2 className="h-5 w-5 text-accent" aria-hidden="true" /> Team
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            {oneSeat
              ? "Your plan includes one seat. Add seats to bring teammates onto your membership."
              : "Invite teammates onto your membership. They get their own login and the same access while their seat is active."}
          </p>
        </div>
        {!oneSeat && (
          <div className="text-right">
            <p className="text-sm font-semibold tabular-nums text-foreground">
              {usedTotal} / {summary.purchased - 1} seats used
            </p>
            <div className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-200"
                style={{ width: `${summary.purchased > 1 ? Math.min(100, (usedTotal / (summary.purchased - 1)) * 100) : 0}%` }}
              />
            </div>
          </div>
        )}
      </header>

      {oneSeat ? (
        <button
          type="button"
          onClick={() => void openSeatPurchase()}
          className="flex w-full items-center justify-between gap-3 rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5 text-left transition-colors hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span className="text-[13px] text-muted-foreground">Need to add your team? Add seats to your plan.</span>
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
            Add seats <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>
      ) : (
        <div className="space-y-4 rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5">
          {/* Invite form */}
          <form onSubmit={invite} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@email.com"
              disabled={!summary.canInvite}
              className="h-10 flex-1 rounded-[var(--r-ctl)] border border-[var(--border-strong)] bg-card px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-accent disabled:opacity-50"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              disabled={!summary.canInvite}
              className="h-10 rounded-[var(--r-ctl)] border border-[var(--border-strong)] bg-card px-2 text-sm text-foreground disabled:opacity-50"
            >
              {ROLES.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!summary.canInvite || busy}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[var(--r-ctl)] bg-accent px-5 text-sm font-semibold text-accent-foreground transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" /> {busy ? "Inviting..." : "Invite"}
            </button>
          </form>
          {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
          {!summary.canInvite && (
            <p className="text-xs text-muted-foreground">
              All seats are used.{" "}
              <button
                type="button"
                onClick={() => void openSeatPurchase()}
                className="font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Add more seats
              </button>{" "}
              to invite again.
            </p>
          )}

          {/* Roster */}
          {(data.members.length > 0 || data.invites.length > 0) && (
            <ul className="divide-y divide-border" role="list">
              {data.members.map((m) => (
                <li key={m.id} className="flex items-center gap-3 py-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                    {(m.name[0] ?? "?").toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{m.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{m.email} · {m.seatRole}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => revokeMember(m.id)}
                    className="rounded-[var(--r-ctl)] border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Remove
                  </button>
                </li>
              ))}
              {data.invites.map((i) => (
                <li key={i.id} className="flex items-center gap-3 py-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{i.email}</p>
                    <p className="text-xs text-muted-foreground">Invited · {i.seatRole} · pending</p>
                  </div>
                  <button type="button" onClick={() => resend(i.id)} className="rounded-[var(--r-ctl)] border border-border px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                    Resend
                  </button>
                  <button type="button" aria-label="Cancel invite" onClick={() => cancelInvite(i.id)} className="rounded-[var(--r-ctl)] border border-border p-1.5 text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {upsell && (
        <SeatUpsellModal info={upsell} onClose={closeUpsell} onPurchased={load} />
      )}
    </section>
  );
}

