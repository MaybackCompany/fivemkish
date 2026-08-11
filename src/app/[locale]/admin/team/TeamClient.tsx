"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldOff, Users } from "lucide-react";
import { PageHeader, FootCount } from "../_ui/ui";
import { CrmList, type CrmRow } from "../_ui/CrmList";
import { CrmModal, CrmField, CrmInput } from "../_ui/CrmModal";

// Admin team page: who has the admin role, plus grant/revoke by email.
// The API blocks self-demotion; the UI mirrors that with a disabled button.

interface AdminUser {
  id: string;
  email: string | null;
  displayName: string | null;
  avatar: string | null;
  createdAt: string;
}

interface PendingInvite {
  email: string;
  createdAt: string;
  expiresAt: string;
}

const COLUMNS = [
  { key: "member", label: "Member", w: "2fr" },
  { key: "email", label: "Email", w: "2fr" },
  { key: "role", label: "Role", w: "1fr" },
  { key: "actions", label: "", w: "110px", align: "right" as const },
];

export default function TeamClient() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [meId, setMeId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/team");
    if (res.ok) {
      const data = await res.json();
      setAdmins(data.admins ?? []);
      setInvites(data.invites ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    fetch("/api/auth/session")
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => setMeId(s?.user?.id ?? null))
      .catch(() => {});
  }, [load]);

  const act = async (targetEmail: string, action: "grant" | "revoke") => {
    setBusy(true);
    setMessage(null);
    setFormError(null);
    try {
      const res = await fetch("/api/admin/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        const text = data.error ?? "Something went wrong.";
        if (action === "grant") setFormError(text);
        else setMessage({ tone: "error", text });
      } else {
        let text: string;
        if (data.invited) {
          text = `Invite emailed to ${data.email}. They join the team once they sign in and accept.`;
        } else if (action === "grant") {
          text = `${data.user.email} is now an admin.`;
        } else {
          text = `${data.user.email} is no longer an admin.`;
        }
        setMessage({ tone: "ok", text });
        setEmail("");
        if (action === "grant") setShowForm(false);
        await load();
      }
    } catch {
      if (action === "grant") setFormError("Network error. Try again.");
      else setMessage({ tone: "error", text: "Network error. Try again." });
    } finally {
      setBusy(false);
    }
  };

  const rows: CrmRow[] = admins.map((a) => {
    const isMe = a.id === meId;
    const name = a.displayName ?? a.email ?? "Unknown";
    return {
      id: a.id,
      cells: [
        {
          k: "entity",
          img: a.avatar,
          init: ((a.displayName ?? a.email ?? "?")[0] ?? "?").toUpperCase(),
          name,
          sub: isMe ? "you" : undefined,
        },
        { k: "text", text: a.email ?? "—", color: "var(--c-muted)" },
        { k: "badge", text: "Admin", tone: "accent" },
        {
          k: "node",
          node: (
            <span className="crmx-cell-val right">
              <button
                type="button"
                disabled={busy || isMe || !a.email}
                onClick={() => a.email && void act(a.email, "revoke")}
                title={isMe ? "You cannot remove yourself" : "Remove admin access"}
                className="cos-btn danger xs"
              >
                <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                Revoke
              </button>
            </span>
          ),
        },
      ],
    };
  });

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Users className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Team"
        sub="Admins can manage clients, billing, content, and this list. Grant access by the email the person signs in with."
        actions={
          <button
            type="button"
            className="cos-btn primary"
            onClick={() => {
              setFormError(null);
              setShowForm(true);
            }}
          >
            Invite member
          </button>
        }
      />

      {/* Invite member modal */}
      <CrmModal
        open={showForm}
        title="Invite member"
        sub="Grant admin access by the email the person signs in with."
        onClose={() => setShowForm(false)}
        onSubmit={() => {
          if (email.trim()) void act(email, "grant");
        }}
        submitLabel="Make admin"
        submitting={busy}
        error={formError}
      >
        <div className="crmx-modal-grid">
          <CrmField label="Email" htmlFor="team-email" full>
            <CrmInput
              id="team-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="member@example.com"
              autoFocus
            />
          </CrmField>
        </div>
      </CrmModal>

      {message && (
        <p
          role="status"
          className={`rounded-md border px-3 py-2 text-sm ${
            message.tone === "ok"
              ? "border-success/30 bg-success/5 text-success"
              : "border-destructive/30 bg-destructive/5 text-destructive"
          }`}
        >
          {message.text}
        </p>
      )}

      <CrmList
        columns={COLUMNS}
        rows={rows}
        minWidth={680}
        empty={loading ? "Loading…" : "No admins found."}
        footer={!loading && admins.length > 0 ? <FootCount>{admins.length} admins</FootCount> : undefined}
      />

      {invites.length > 0 && (
        <section aria-label="Pending invites" className="space-y-2">
          <h2 className="text-sm font-semibold">Pending invites</h2>
          <ul className="space-y-1">
            {invites.map((inv) => (
              <li
                key={inv.email}
                className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
              >
                <span>{inv.email}</span>
                <span className="t2 text-xs">
                  Expires {new Date(inv.expiresAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="t2 text-xs">
        Revoking returns the account to a regular member. You cannot revoke yourself.
        Inviting an email with no account yet sends an accept link instead.
      </p>
    </div>
  );
}

