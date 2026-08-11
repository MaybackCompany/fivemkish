"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Mail,
  TrendingUp,
  MessageSquare,
  Trophy,
  CreditCard,
  DollarSign,
  StickyNote,
  Send,
  Trash2,
  Zap,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  UserPlus,
  Shield,
  Map,
  Server,
} from "lucide-react";
import { HealthBadge } from "./HealthBadge";
import { IntakeRoadmap } from "./IntakeRoadmap";
import { useToast } from "@/components/ui/Toast";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FactsGrid, Timeline } from "@/app/[locale]/admin/_ui/CrmDrawer";
import {
  ClientData,
  NOTE_TYPE_LABELS,
  PATH_LABELS,
  formatCents,
  formatDate,
  formatRelative,
} from "./client-360-types";

/* ─── Shared Primitives ──────────────────────────────────── */

function Section({
  title,
  icon,
  children,
  defaultOpen = true,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="crmx-card" style={{ padding: 0 }}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
      >
        <div className="flex items-center gap-2">
          <span style={{ color: "var(--c-accent)" }} aria-hidden="true">
            {icon}
          </span>
          <span className="crmx-sectlabel" style={{ margin: 0 }}>{title}</span>
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4" style={{ color: "var(--c-muted)" }} />
        ) : (
          <ChevronDown className="h-4 w-4" style={{ color: "var(--c-muted)" }} />
        )}
      </button>
      {open && <div className="px-5 pb-5">{children}</div>}
    </section>
  );
}

function StatBox({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="crmx-fact">
      <div className="lbl">{label}</div>
      <div className="val">{value}</div>
    </div>
  );
}

/* ─── Main Component ─────────────────────────────────────── */

interface Client360Props {
  clientId: string;
}

export function Client360({ clientId }: Client360Props) {
  const { toast } = useToast();
  const [client, setClient] = useState<ClientData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [noteContent, setNoteContent] = useState("");
  const [noteType, setNoteType] = useState("general");
  const [noteSaving, setNoteSaving] = useState(false);
  const [roleUpdating, setRoleUpdating] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  const [disableReason, setDisableReason] = useState("");
  const disableReasonRef = useRef("");

  const fetchClient = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/clients/${clientId}`);
      if (!res.ok) {
        setError(
          res.status === 404 ? "Client not found" : "Failed to load client",
        );
        return;
      }
      setClient(await res.json());
    } catch {
      setError("Failed to load client data");
    } finally {
      setLoading(false);
    }
  }, [clientId]);

  useEffect(() => {
    fetchClient();
  }, [fetchClient]);

  const handleRoleChange = useCallback(
    async (newRole: string) => {
      if (!client || client.role === newRole) return;
      setRoleUpdating(true);
      try {
        const res = await fetch(`/api/admin/clients/${client.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: newRole }),
        });
        if (res.ok) {
          setClient({ ...client, role: newRole });
        } else {
          toast("Failed to update role", "error");
        }
      } catch {
        toast("Failed to update role", "error");
      } finally {
        setRoleUpdating(false);
      }
    },
    [client, toast],
  );

  const handleAdminAction = useCallback(
    async (action: string, body: Record<string, unknown> = {}) => {
      if (!client || actionLoading) return;
      setActionLoading(action);
      try {
        const res = await fetch(`/api/admin/clients/${client.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...body }),
        });
        if (res.ok) {
          await fetchClient();
        } else {
          toast("Action failed", "error");
        }
      } catch {
        toast("Action failed", "error");
      } finally {
        setActionLoading(null);
      }
    },
    [actionLoading, client, fetchClient, toast],
  );

  async function handleAddNote() {
    if (!noteContent.trim() || noteSaving) return;
    setNoteSaving(true);
    try {
      const res = await fetch(`/api/admin/clients/${clientId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: noteContent.trim(), noteType }),
      });
      if (res.ok) {
        const note = await res.json();
        setClient((prev) =>
          prev ? { ...prev, adminNotes: [note, ...prev.adminNotes] } : prev,
        );
        setNoteContent("");
      } else {
        toast("Failed to add note", "error");
      }
    } catch {
      toast("Failed to add note", "error");
    } finally {
      setNoteSaving(false);
    }
  }

  const confirmDisableLogin = useCallback(() => {
    const reason = disableReasonRef.current.trim();
    handleAdminAction("disable", reason ? { reason } : {});
    setConfirmAction(null);
  }, [handleAdminAction]);

  async function handleDeleteNote(noteId: string) {
    try {
      const res = await fetch(
        `/api/admin/clients/${clientId}/notes?noteId=${noteId}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        setClient((prev) =>
          prev
            ? {
                ...prev,
                adminNotes: prev.adminNotes.filter((n) => n.id !== noteId),
              }
            : prev,
        );
      } else {
        toast("Failed to delete note", "error");
      }
    } catch {
      toast("Failed to delete note", "error");
    }
  }

  const backLink = (
    <Link
      href="/admin/clients"
      className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" /> Back to Clients
    </Link>
  );

  if (loading) {
    return (
      <div>
        {backLink}
        <div className="text-muted-foreground">Loading client data...</div>
      </div>
    );
  }

  if (error || !client) {
    return (
      <div>
        {backLink}
        <div className="rounded-lg bg-destructive/10 p-4 text-destructive">
          {error ?? "Client not found"}
        </div>
      </div>
    );
  }

  const memberDays = Math.floor(
    (Date.now() - new Date(client.createdAt).getTime()) / 86_400_000,
  );

  return (
    <div>
      {backLink}

      {/* Header card (DrawerHeader-style, inline) */}
      <div className="crmx-card pad mb-4">
        <div className="crmx-drawer-head" style={{ padding: 0, border: "none" }}>
          {client.avatar ? (
            <img src={client.avatar} alt="" className="crmx-drawer-av" width={52} height={52} />
          ) : (
            <span className="crmx-drawer-av" aria-hidden="true">
              {client.displayName.charAt(0).toUpperCase()}
            </span>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="crmx-drawer-eyebrow">Client · @{client.username}</div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="crmx-drawer-name">{client.displayName}</span>
              <HealthBadge score={client.healthScore} size="md" />
              {client.isLifetime && <span className="crmx-pill accent">Lifetime</span>}
              {client.role === "admin" && <span className="crmx-pill accent">Admin</span>}
            </div>
            <div className="crmx-drawer-meta">
              {client.email}
              {client.selectedPath && <> · {PATH_LABELS[client.selectedPath] ?? client.selectedPath}</>}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className="font-display text-2xl font-bold tabular-nums" style={{ color: "var(--c-text)" }}>
              {formatCents(client.ltv)}
            </p>
            <p className="text-xs" style={{ color: "var(--c-muted)" }}>Product Revenue</p>
            {client.subscription && (
              <p className="mt-0.5 text-xs" style={{ color: "var(--c-muted)" }}>
                + {client.subscription.tierName} ({client.subscription.interval})
              </p>
            )}
          </div>
        </div>

        <FactsGrid
          facts={[
            { label: "Member for", value: `${memberDays} days` },
            { label: "Joined", value: formatDate(client.createdAt) },
            { label: "Last active", value: formatRelative(client.lastActiveAt) },
            { label: "Email", value: client.emailOptOut ? "Opted out" : "Subscribed" },
          ]}
        />

        <div className="mt-3 flex flex-wrap gap-2">
          {client.stripeCustomerId && (
            <a
              href={`https://dashboard.stripe.com/customers/${client.stripeCustomerId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="cos-btn"
            >
              <DollarSign className="h-3.5 w-3.5" /> Stripe
              <ExternalLink className="h-3 w-3" style={{ color: "var(--c-muted)" }} />
            </a>
          )}
          <label className="cos-btn" style={{ cursor: "pointer" }}>
            <Shield className="h-3.5 w-3.5" />
            <select
              value={client.role}
              onChange={(e) => handleRoleChange(e.target.value)}
              disabled={roleUpdating}
              className="cursor-pointer border-none bg-transparent text-xs font-medium outline-none disabled:opacity-50"
              style={{ color: "inherit" }}
              aria-label="Role"
            >
              <option value="member">Member</option>
              <option value="moderator">Moderator</option>
              <option value="admin">Admin</option>
            </select>
          </label>
        </div>
      </div>

      <div className="space-y-4">
        <Section title="Identity & Access" icon={<Shield className="h-4 w-4" />}>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatBox
              label="Email"
              value={client.emailVerifiedAt ? "Verified" : "Unverified"}
            />
            <StatBox label="Permission" value={client.permissionLevel} />
            <StatBox
              label="Login"
              value={client.disabledAt ? "Disabled" : "Enabled"}
            />
            <StatBox label="Last login" value={formatRelative(client.lastLoginAt)} />
          </div>

          {client.disabledReason && (
            <p className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              Disabled reason: {client.disabledReason}
            </p>
          )}

          <div className="mb-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleAdminAction("mark_verified")}
              disabled={actionLoading !== null}
              className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Mark verified
            </button>
            <button
              type="button"
              onClick={() => handleAdminAction("send_reset")}
              disabled={actionLoading !== null}
              className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Send reset
            </button>
            <button
              type="button"
              onClick={() => handleAdminAction("revoke_sessions")}
              disabled={actionLoading !== null}
              className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              Revoke sessions
            </button>
            {client.communityMutedUntil && new Date(client.communityMutedUntil) > new Date() ? (
              <button
                type="button"
                onClick={() => handleAdminAction("unmute")}
                disabled={actionLoading !== null}
                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
              >
                Unmute (muted until {formatDate(client.communityMutedUntil)})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("Mute this member in the community for 7 days? They can read but not post or comment.")) {
                    void handleAdminAction("mute", { days: 7 });
                  }
                }}
                disabled={actionLoading !== null}
                className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
              >
                Mute 7 days
              </button>
            )}
            {client.disabledAt ? (
              <button
                type="button"
                onClick={() => handleAdminAction("enable")}
                disabled={actionLoading !== null}
                className="rounded-lg border border-destructive/40 px-3 py-2 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
              >
                Enable login
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/40 px-2 py-1">
                <input
                  type="text"
                  value={disableReason}
                  onChange={(e) => {
                    setDisableReason(e.target.value);
                    disableReasonRef.current = e.target.value;
                  }}
                  placeholder="Reason (optional)"
                  aria-label="Reason for disabling login"
                  className="w-32 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    setConfirmAction({
                      title: "Disable login",
                      message:
                        "This blocks the user from signing in. This action can be reversed by re-enabling login.",
                      confirmLabel: "Disable login",
                      onConfirm: confirmDisableLogin,
                    })
                  }
                  disabled={actionLoading !== null}
                  className="rounded-md px-2 py-1 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                >
                  Disable login
                </button>
              </div>
            )}
            <label className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground">
              Access
              <select
                value={client.permissionLevel}
                onChange={(e) =>
                  handleAdminAction("set_access", {
                    permissionLevel: Number(e.target.value),
                  })
                }
                disabled={actionLoading !== null}
                className="bg-transparent outline-none"
              >
                {[0, 1, 2, 3, 4, 5].map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() =>
                handleAdminAction("set_access", {
                  isLifetime: !client.isLifetime,
                })
              }
              disabled={actionLoading !== null}
              className="rounded-lg border border-border px-3 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              {client.isLifetime ? "Remove lifetime" : "Grant lifetime"}
            </button>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Linked Accounts
              </p>
              {client.accounts.length > 0 ? (
                <div className="space-y-1">
                  {client.accounts.map((account) => (
                    <div
                      key={account.id}
                      className="rounded-lg bg-muted px-3 py-2 text-xs text-foreground"
                    >
                      <span className="font-semibold capitalize">
                        {account.provider}
                      </span>
                      <span className="text-muted-foreground">
                        {" "}· linked {formatDate(account.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No OAuth providers linked.
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Sessions
              </p>
              {client.sessions.length > 0 ? (
                <div className="space-y-1">
                  {client.sessions.map((session) => (
                    <div
                      key={session.id}
                      className="rounded-lg bg-muted px-3 py-2 text-xs text-foreground"
                    >
                      <span>
                        {session.revokedAt ? "Revoked" : "Active"} · expires{" "}
                        {formatDate(session.expires)}
                      </span>
                      {session.ipAddress && (
                        <span className="block text-muted-foreground">
                          {session.ipAddress}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No active database sessions.
                </p>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Audit Log
              </p>
              {client.authEvents.length > 0 ? (
                <div className="max-h-52 space-y-1 overflow-auto pr-1">
                  {client.authEvents.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-lg bg-muted px-3 py-2 text-xs text-foreground"
                    >
                      <span className="font-semibold">{event.type}</span>
                      <span className="text-muted-foreground">
                        {" "}· {formatDate(event.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No auth events recorded.
                </p>
              )}
            </div>
          </div>
        </Section>

        <Section title="Subscription" icon={<CreditCard className="h-4 w-4" />}>
          {client.subscription ? (
            <div>
              <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
                <StatBox label="Plan" value={client.subscription.tierName} />
                <StatBox label="Interval" value={client.subscription.interval} />
                <StatBox label="Status" value={client.subscription.status} />
                <StatBox
                  label="Renews"
                  value={
                    client.subscription.cancelAtPeriodEnd
                      ? "Canceling"
                      : client.subscription.currentPeriodEnd
                        ? formatDate(client.subscription.currentPeriodEnd)
                        : "-"
                  }
                />
              </div>
              <div className="mb-3 flex flex-wrap gap-2">
                {!client.subscription.cancelAtPeriodEnd && (
                  <button
                    type="button"
                    disabled={actionLoading === "cancel_subscription"}
                    onClick={() => {
                      if (window.confirm("Cancel at period end? The member keeps access until the renewal date.")) {
                        void handleAdminAction("cancel_subscription", { atPeriodEnd: true });
                      }
                    }}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary/40 disabled:opacity-50"
                  >
                    Cancel at period end
                  </button>
                )}
                <button
                  type="button"
                  disabled={actionLoading === "cancel_subscription"}
                  onClick={() => {
                    if (window.confirm("Cancel IMMEDIATELY? Access ends now. No automatic refund is issued.")) {
                      void handleAdminAction("cancel_subscription", { atPeriodEnd: false });
                    }
                  }}
                  className="rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                >
                  Cancel now
                </button>
              </div>
              {client.subscription.cancelFeedback.length > 0 && (
                <div className="mt-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">
                    Cancel Feedback
                  </p>
                  {client.subscription.cancelFeedback.map((cf, i) => (
                    <div
                      key={i}
                      className="mb-1 rounded-lg bg-muted px-3 py-2 text-sm text-foreground"
                    >
                      <span className="font-medium">{cf.reason}</span>
                      {cf.comment && (
                        <span className="text-muted-foreground">
                          {" "}- {cf.comment}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No active subscription.
            </p>
          )}
          {client.allSubscriptions.length > 1 && (
            <div className="mt-4 border-t border-border pt-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Subscription History
              </p>
              <div className="space-y-1">
                {client.allSubscriptions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center gap-2 text-xs text-muted-foreground"
                  >
                    {sub.status === "active" || sub.status === "trialing" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-destructive" />
                    )}
                    <span>
                      {sub.tierName} ({sub.interval})
                    </span>
                    <span>· {sub.status}</span>
                    <span>· {formatDate(sub.createdAt)}</span>
                    {sub.canceledAt && (
                      <span>→ canceled {formatDate(sub.canceledAt)}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Section>

        <Section title="Progress" icon={<TrendingUp className="h-4 w-4" />}>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatBox label="Lessons Done" value={client.lessonsCompleted} />
            <StatBox label="Milestones" value={client.milestonesCompleted} />
            <StatBox
              label="Activation"
              value={`${client.activationComplete}/${client.activationTotal}`}
            />
            <StatBox
              label="Activation %"
              value={`${Math.round(
                (client.activationComplete / client.activationTotal) * 100,
              )}%`}
            />
          </div>
          {client.milestoneProgress.length > 0 && (
            <div className="mt-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Milestones
              </p>
              <div className="space-y-1">
                {client.milestoneProgress
                  .filter((mp) => mp.milestone)
                  .sort((a, b) => a.milestone.position - b.milestone.position)
                  .map((mp, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      {mp.completed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                      <span
                        className={
                          mp.completed
                            ? "text-foreground"
                            : "text-muted-foreground"
                        }
                      >
                        {mp.milestone.title}
                      </span>
                      {mp.completedAt && (
                        <span className="text-muted-foreground">
                          · {formatDate(mp.completedAt)}
                        </span>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}
        </Section>

        <Section title="Engagement" icon={<Zap className="h-4 w-4" />}>
          <div className="grid grid-cols-3 gap-3">
            <StatBox label="Posts" value={client.postsCount} />
            <StatBox label="Comments" value={client.commentsCount} />
            <StatBox label="Events Attended" value={client.eventsAttended} />
          </div>
        </Section>

        <Section title="Revenue" icon={<DollarSign className="h-4 w-4" />}>
          <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            <StatBox label="Product Revenue" value={formatCents(client.ltv)} />
            <StatBox label="Purchases" value={client.purchases.length} />
            <StatBox label="Referrals" value={client.referrals.length} />
          </div>
          {client.purchases.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Purchase History
              </p>
              <div className="space-y-1">
                {client.purchases.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      {p.status === "completed" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      ) : p.status === "refunded" ? (
                        <XCircle className="h-3.5 w-3.5 text-destructive" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      )}
                      <span className="text-foreground">{p.product?.title ?? "Removed product"}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-medium tabular-nums text-foreground">
                        {formatCents(p.amount)}
                      </span>
                      <span className="text-muted-foreground">
                        {formatDate(p.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Section>

        <Section
          title="Communication"
          icon={<Mail className="h-4 w-4" />}
          defaultOpen={false}
        >
          {client.emailLogs.length > 0 ? (
            <div className="space-y-1">
              {client.emailLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    <Send className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-foreground">{log.template}</span>
                  </div>
                  <span className="text-muted-foreground">
                    {formatDate(log.sentAt)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No emails sent.</p>
          )}
        </Section>

        <Section
          title="Feedback"
          icon={<MessageSquare className="h-4 w-4" />}
          defaultOpen={false}
        >
          {client.feedback.length > 0 ? (
            <div className="mb-4 space-y-2">
              {client.feedback.map((fb) => (
                <div
                  key={fb.id}
                  className="rounded-lg bg-muted px-3 py-2 text-sm"
                >
                  <p className="mb-1 text-xs text-muted-foreground">
                    {fb.triggerPoint}
                  </p>
                  <p className="text-foreground">{fb.response}</p>
                  {fb.responseText && (
                    <p className="mt-1 italic text-muted-foreground">
                      {fb.responseText}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="mb-4 text-sm text-muted-foreground">
              No feedback collected.
            </p>
          )}
          {client.testimonials.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Testimonials
              </p>
              {client.testimonials.map((t) => (
                <div
                  key={t.id}
                  className="mb-1 rounded-lg bg-muted px-3 py-2 text-sm"
                >
                  <div className="mb-1 flex items-center gap-2">
                    <Trophy className="h-3.5 w-3.5 text-accent" />
                    <span
                      className={`text-2xs font-medium ${t.approved ? "text-success" : "text-muted-foreground"}`}
                    >
                      {t.approved ? "Approved" : "Pending"}
                    </span>
                  </div>
                  <p className="text-foreground">{t.biggestWin}</p>
                </div>
              ))}
            </div>
          )}
        </Section>

        <Section title="Notes" icon={<StickyNote className="h-4 w-4" />}>
          <div className="mb-4">
            <div className="mb-2 flex gap-2">
              <select
                value={noteType}
                onChange={(e) => setNoteType(e.target.value)}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/30"
              >
                <option value="general">General</option>
                <option value="call_notes">Call Notes</option>
                <option value="escalation">Escalation</option>
                <option value="win">Win</option>
              </select>
            </div>
            <div className="flex gap-2">
              <textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Add a note about this client..."
                rows={2}
                className="flex-1 resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-accent/30"
              />
              <button
                onClick={handleAddNote}
                disabled={!noteContent.trim() || noteSaving}
                className="self-end rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                {noteSaving ? "Saving..." : "Add Note"}
              </button>
            </div>
          </div>

          {client.adminNotes.length > 0 ? (
            <div className="space-y-2">
              {client.adminNotes.map((note) => {
                const typeInfo =
                  NOTE_TYPE_LABELS[note.noteType] ?? NOTE_TYPE_LABELS.general;
                return (
                  <div
                    key={note.id}
                    className="group rounded-lg bg-muted px-3 py-2.5"
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-2xs font-medium ${typeInfo.color}`}
                        >
                          {typeInfo.label}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatDate(note.createdAt)}
                        </span>
                      </div>
                      <button
                        onClick={() =>
                          setConfirmAction({
                            title: "Delete note",
                            message:
                              "This permanently removes this admin note. This cannot be undone.",
                            confirmLabel: "Delete",
                            onConfirm: () => {
                              handleDeleteNote(note.id);
                              setConfirmAction(null);
                            },
                          })
                        }
                        className="opacity-0 transition-[color,opacity] duration-150 text-muted-foreground hover:text-destructive group-hover:opacity-100"
                        aria-label="Delete note"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="whitespace-pre-wrap text-sm text-foreground">
                      {note.content}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No notes yet.</p>
          )}
        </Section>

        {client.intake && (
          <Section
            title="Intake & Roadmap"
            icon={<Map className="h-4 w-4" />}
            defaultOpen={false}
          >
            <IntakeRoadmap intake={client.intake} />
          </Section>
        )}

        {client.serverProfile && (
          <Section title="Server Profile" icon={<Server className="h-4 w-4" />} defaultOpen={false}>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
              {([
                ["Server name", client.serverProfile.serverName],
                ["Stage", client.serverProfile.serverStage.replace(/_/g, " ")],
                ["Type", client.serverProfile.serverType.replace(/_/g, " ")],
                ["Discord", client.serverProfile.discordUrl],
                ["Website", client.serverProfile.websiteUrl],
                ["Store", client.serverProfile.storeUrl],
              ] as const).map(([k, v]) =>
                v ? (
                  <div key={k} className="flex justify-between gap-3 text-xs">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="truncate text-right font-medium text-foreground">{v}</dd>
                  </div>
                ) : null,
              )}
            </dl>
            {client.serverProfile.bio && (
              <p className="mt-3 text-xs leading-relaxed text-foreground">{client.serverProfile.bio}</p>
            )}
            {(client.serverProfile.goals || client.serverProfile.blockers) && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {client.serverProfile.goals && (
                  <div className="rounded-lg border border-border p-2.5">
                    <p className="text-2xs font-semibold uppercase tracking-wide text-muted-foreground">Goals</p>
                    <p className="mt-1 text-xs leading-relaxed text-foreground">{client.serverProfile.goals}</p>
                  </div>
                )}
                {client.serverProfile.blockers && (
                  <div className="rounded-lg border border-border p-2.5">
                    <p className="text-2xs font-semibold uppercase tracking-wide text-muted-foreground">Blockers</p>
                    <p className="mt-1 text-xs leading-relaxed text-foreground">{client.serverProfile.blockers}</p>
                  </div>
                )}
              </div>
            )}
          </Section>
        )}

        {client.activityLog.length > 0 && (
          <Section title={`Account Activity (${client.activityLog.length})`} icon={<Clock className="h-4 w-4" />} defaultOpen={false}>
            <Timeline
              items={client.activityLog.map((a) => ({
                text: a.actor ? `${a.title} · by ${a.actor}` : a.title,
                time: formatRelative(a.at),
              }))}
            />
          </Section>
        )}

        {client.teamMembers.length > 0 && (
          <Section title={`Team Seats (${client.teamMembers.length})`} icon={<UserPlus className="h-4 w-4" />} defaultOpen={false}>
            <ul className="space-y-1.5">
              {client.teamMembers.map((t, i) => (
                <li key={i} className="flex items-center justify-between gap-3 text-xs">
                  <span className="min-w-0">
                    <span className="font-medium text-foreground">{t.name}</span>
                    {t.email && <span className="text-muted-foreground"> · {t.email}</span>}
                  </span>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-2xs font-semibold text-muted-foreground">
                    {t.seatRole}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {client.referrals.length > 0 && (
          <Section
            title={`Referrals (${client.referrals.length})`}
            icon={<UserPlus className="h-4 w-4" />}
            defaultOpen={false}
          >
            <div className="space-y-1">
              {client.referrals.map((ref) => (
                <div key={ref.id} className="flex items-center gap-2 text-xs">
                  {ref.convertedAt ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                  )}
                  <span className="text-foreground">
                    {ref.referredEmail ?? "-"}
                  </span>
                  <span className="text-muted-foreground">· {ref.status}</span>
                  {ref.convertedAt && (
                    <span className="text-muted-foreground">
                      · converted {formatDate(ref.convertedAt)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}
      </div>

      <ConfirmDialog
        open={!!confirmAction}
        title={confirmAction?.title ?? ""}
        message={confirmAction?.message ?? ""}
        confirmLabel={confirmAction?.confirmLabel ?? "Confirm"}
        variant="danger"
        onConfirm={() => confirmAction?.onConfirm()}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
