"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Award,
  Bell,
  CalendarCheck,
  CheckCheck,
  CreditCard,
  Flame,
  GraduationCap,
  Heart,
  Inbox,
  MessageSquare,
  Users,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { LoadingState } from "@/components/ui/LoadingState";
import { localizedPath } from "@/lib/member-navigation";
import CheckedIcon from "@/components/ui/checked-icon";
import { PlayOnMount } from "@/components/ui/icon-on-mount";

/* Preference matrix rows — mirror the notification types we actually send.
   Descriptions are static copy; the channels are bound to real settings. */
const PREFERENCE_ROWS: { key: string; title: string; description: string }[] = [
  { key: "events", title: "Events", description: "Reminders for sessions you've RSVP'd to" },
  { key: "courses", title: "Courses", description: "New lessons and module releases" },
  { key: "billing", title: "Billing", description: "Receipts, renewals and seat changes" },
];

/* ── Notifications list ──────────────────────────────────────────────── */

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  actionUrl?: string | null;
}

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const mins = Math.max(0, Math.floor((Date.now() - then) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function bucketOf(iso: string): "Today" | "Yesterday" | "Earlier" {
  const then = new Date(iso).getTime();
  const days = Math.floor((Date.now() - then) / 86400000);
  if (days < 1) return "Today";
  if (days < 2) return "Yesterday";
  return "Earlier";
}

// Icon + status badge per notification type.
function typeMeta(type: string): { icon: typeof Bell; badge: string; tone: string } {
  switch (type) {
    case "event_reminder":
      return { icon: CalendarCheck, badge: "Event", tone: "bg-muted text-muted-foreground" };
    case "comment":
    case "reply":
      return { icon: MessageSquare, badge: "Community", tone: "bg-muted text-muted-foreground" };
    case "like":
      return { icon: Heart, badge: "Like", tone: "bg-muted text-muted-foreground" };
    case "level_up":
      return { icon: Award, badge: "Level up", tone: "bg-[var(--warning-tint)] text-warning" };
    case "streak":
      return { icon: Flame, badge: "Streak", tone: "bg-[var(--warning-tint)] text-warning" };
    case "course":
      return { icon: GraduationCap, badge: "Course", tone: "bg-muted text-muted-foreground" };
    case "team":
      return { icon: Users, badge: "Team", tone: "bg-muted text-muted-foreground" };
    case "billing":
      return { icon: CreditCard, badge: "Billing", tone: "bg-muted text-muted-foreground" };
    case "admin":
      return { icon: Bell, badge: "Update", tone: "bg-muted text-muted-foreground" };
    default:
      return { icon: Bell, badge: "Notice", tone: "bg-muted text-muted-foreground" };
  }
}

function NotificationsList() {
  const router = useRouter();
  const locale = useLocale();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/notifications?limit=50");
      if (!res.ok) throw new Error("Failed to load notifications");
      const data = await res.json();
      const raw: Record<string, unknown>[] = data.notifications ?? [];
      setItems(
        raw.map((n) => ({
          id: String(n.id ?? ""),
          type: (n.type as string) ?? "general",
          title: (n.title as string) ?? "",
          body: (n.body as string) ?? "",
          read: (n.read as boolean) ?? false,
          createdAt: (n.createdAt as string) ?? "",
          actionUrl: (n.actionUrl as string) ?? (n.linkUrl as string) ?? null,
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  const unreadCount = items.filter((n) => !n.read).length;

  async function markRead(id: string) {
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    try {
      await fetch("/api/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationIds: [id] }),
      });
    } catch {
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: false } : n)));
    }
  }

  async function markAllRead() {
    if (unreadCount === 0) return;
    const snapshot = items;
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await fetch("/api/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
    } catch {
      setItems(snapshot);
    }
  }

  function handleRowClick(n: NotificationItem) {
    if (!n.read) void markRead(n.id);
    if (n.actionUrl && n.actionUrl.startsWith("/")) {
      router.push(localizedPath(locale, n.actionUrl));
    }
  }

  const shown = filter === "all" ? items : items.filter((n) => !n.read);

  // Group sequentially by Today / Yesterday / Earlier.
  const groups: { bucket: string; rows: NotificationItem[] }[] = [];
  for (const n of shown) {
    const b = bucketOf(n.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.bucket === b) last.rows.push(n);
    else groups.push({ bucket: b, rows: [n] });
  }

  return (
    <section aria-label="Notifications" className="mb-8">
      <div className="mb-3.5 flex flex-wrap items-center gap-2">
        <div className="flex gap-2" role="tablist" aria-label="Filter notifications">
          {(["all", "unread"] as const).map((f) => (
            <button
              key={f}
              type="button"
              role="tab"
              aria-selected={filter === f}
              onClick={() => setFilter(f)}
              className={`inline-flex h-8 items-center rounded-full border px-3.5 text-[13px] font-medium capitalize transition-colors cursor-pointer ${
                filter === f
                  ? "border-accent bg-[var(--accent-tint)] text-foreground"
                  : "border-[var(--border-strong)] text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <span className="flex-1" />
        <button
          type="button"
          onClick={markAllRead}
          disabled={unreadCount === 0}
          className="inline-flex h-8 items-center gap-1.5 rounded-[var(--r-ctl)] border border-[var(--border-strong)] px-3 text-[13px] font-semibold text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-45 cursor-pointer"
        >
          <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Mark all as read
        </button>
      </div>

      <div className="overflow-hidden rounded-[var(--r-card)] border border-border bg-[var(--surface)]">
        {loading ? (
          <LoadingState size="panel" label="Loading notifications..." />
        ) : error ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm text-destructive">{error}</p>
            <button
              type="button"
              onClick={fetchList}
              className="mt-2 text-xs font-semibold text-accent hover:underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : shown.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center text-muted-foreground">
            <Inbox className="h-7 w-7" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">You&apos;re all caught up</p>
            <p className="text-[13px]">
              New replies, event reminders and course updates will land here.
            </p>
          </div>
        ) : (
          <div role="list">
            {groups.map((group) => (
              <div key={group.bucket}>
                <div className="px-[18px] pb-1.5 pt-3.5">
                  <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                    {group.bucket}
                  </span>
                </div>
                {group.rows.map((n) => {
                  const { icon: Icon, badge, tone } = typeMeta(n.type);
                  return (
                    <button
                      key={n.id}
                      type="button"
                      role="listitem"
                      onClick={() => handleRowClick(n)}
                      aria-label={n.read ? "Notification" : "Unread notification"}
                      className={`flex w-full items-start gap-3.5 border-b border-border px-[18px] py-[15px] text-left transition-colors last:border-b-0 cursor-pointer ${
                        n.read
                          ? "opacity-70 hover:bg-secondary/50"
                          : "bg-[var(--accent-tint)] hover:bg-[var(--accent-tint-strong)]"
                      }`}
                    >
                      <span
                        className={`mt-[14px] h-2 w-2 shrink-0 rounded-full bg-accent ${n.read ? "opacity-0" : ""}`}
                        aria-hidden="true"
                      />
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-ctl)] border border-border bg-[var(--surface-3)] ${
                          n.read ? "text-muted-foreground" : "text-accent"
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-[13px] leading-relaxed ${
                            n.read ? "text-muted-foreground" : "text-foreground"
                          }`}
                        >
                          <span className={n.read ? "font-medium text-foreground/90" : "font-semibold text-foreground"}>
                            {n.title}
                          </span>
                          {n.body && <span className="text-muted-foreground"> &middot; {n.body}</span>}
                        </span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full px-1.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] ${tone}`}
                          >
                            {badge}
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {relativeTime(n.createdAt)}
                          </span>
                          {!n.read && (
                            <span className="font-mono text-[11px] text-accent">click to mark read</span>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ToggleSwitch({
  id,
  checked,
  onChange,
  disabled,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      id={id}
      role="switch"
      type="button"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? "bg-primary" : "bg-muted"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 rounded-full shadow-sm ring-0 transition-transform ${
          checked
            ? "translate-x-5 bg-[var(--orange-fg)]"
            : "translate-x-0.5 bg-[var(--text-mute)]"
        }`}
      />
    </button>
  );
}

export default function NotificationSettingsPage() {
  const [email, setEmail] = useState("");
  const [originalEmail, setOriginalEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [emailOptOut, setEmailOptOut] = useState(false);
  const [originalEmailOptOut, setOriginalEmailOptOut] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/notifications");
      if (!res.ok) throw new Error("Failed to load settings");
      const data = await res.json();
      setEmail(data.email ?? "");
      setOriginalEmail(data.email ?? "");
      setDisplayName(data.displayName ?? "");
      setEmailOptOut(data.emailOptOut ?? false);
      setOriginalEmailOptOut(data.emailOptOut ?? false);
    } catch {
      setError("Unable to load notification settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const hasChanges =
    email.trim() !== (originalEmail ?? "") ||
    emailOptOut !== originalEmailOptOut;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const res = await fetch("/api/settings/notifications", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim() || null,
          emailOptOut,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to save");
      }

      const data = await res.json();
      setOriginalEmail(data.email ?? "");
      setOriginalEmailOptOut(data.emailOptOut ?? false);
      setSuccess("Notification settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleClearEmail = () => {
    setEmail("");
    setSuccess(null);
  };

  const emailEnabled = email.trim().length > 0;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <main className="mx-auto max-w-2xl px-6 py-8 sm:py-12">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Inbox
        </span>
        <h1 className="mt-1.5 mb-2 font-display text-3xl font-semibold tracking-[-0.025em] text-foreground">
          Notifications
        </h1>
        <p className="mb-8 text-[15px] text-muted-foreground">
          Your recent activity, and how you receive notifications from FiveM Coach by Quasar.
        </p>

        {/* Notifications list (real /api/notifications data) */}
        <NotificationsList />

        {/* Preferences */}
        <h2 className="mb-4 font-display text-lg font-semibold text-foreground">Preferences</h2>

        {loading ? (
          <LoadingState label="Loading settings..." />
        ) : (
          <form onSubmit={handleSave}>
            {/* Email address card */}
            <div className="rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5 mb-6">
              <h2 className="text-sm font-semibold text-foreground mb-1">
                Email Address
              </h2>
              <p className="text-sm text-muted-foreground mb-4">
                {originalEmail
                  ? "Email notifications are currently enabled."
                  : "Add your email to receive notifications about likes, comments, and more."}
              </p>

              <div className="space-y-4">
                {displayName && (
                  <div>
                    <label className="block text-xs font-medium text-muted-foreground mb-1">
                      Display Name
                    </label>
                    <p className="text-sm text-foreground">{displayName}</p>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-medium text-muted-foreground mb-1.5"
                  >
                    Email Address
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setSuccess(null);
                        setError(null);
                      }}
                      placeholder="you@example.com"
                      className="flex-1 rounded-[var(--r-ctl)] border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1"
                    />
                    {email && (
                      <button
                        type="button"
                        onClick={handleClearEmail}
                        className="rounded-[var(--r-ctl)] border border-border px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        title="Clear email to disable notifications"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Leave empty to disable all email notifications. You will still receive in-app notifications.
                  </p>
                </div>
              </div>
            </div>

            {/* Preference matrix — prototype grouped rows with per-channel
                columns. We persist exactly two channels: In-app (every
                notification is always stored and shown here) and Email (the
                account-wide email flag). Discord is not stored, so it is not
                rendered. Email is account-wide rather than per-category, so a
                single toggle controls every row — stated plainly below. */}
            <div className="overflow-hidden rounded-[var(--r-card)] border border-border bg-[var(--surface)] mb-6">
              <div className="flex items-center justify-between gap-4 px-5 pt-5 pb-2">
                <h2 className="text-sm font-semibold text-foreground">
                  What you receive
                </h2>
                <div className="hidden gap-6 sm:flex">
                  <span className="w-12 text-center font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    In-app
                  </span>
                  <span className="w-12 text-center font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    Email
                  </span>
                </div>
              </div>

              {PREFERENCE_ROWS.map((row) => (
                <div
                  key={row.key}
                  className="flex items-center gap-4 border-t border-border px-5 py-3.5"
                >
                  <span className="min-w-0 flex-1">
                    <b className="block text-[13px] font-medium text-foreground">
                      {row.title}
                    </b>
                    <small className="text-xs text-muted-foreground">
                      {row.description}
                    </small>
                  </span>
                  <div className="flex shrink-0 items-center gap-6">
                    {/* In-app: every notification is always stored + shown */}
                    <span className="flex w-12 justify-center">
                      <span className="inline-flex items-center rounded-full border border-success/30 bg-[var(--success-tint)] px-2 py-0.5 text-[11px] font-semibold text-success">
                        On
                      </span>
                    </span>
                    {/* Email: account-wide flag (same control on every row) */}
                    <span className="flex w-12 justify-center">
                      <ToggleSwitch
                        id={`pref-email-${row.key}`}
                        checked={emailEnabled}
                        onChange={(checked) => {
                          if (!checked) {
                            handleClearEmail();
                          } else if (originalEmail) {
                            setEmail(originalEmail);
                            setSuccess(null);
                            setError(null);
                          }
                        }}
                        disabled={!emailEnabled && !originalEmail}
                      />
                    </span>
                  </div>
                </div>
              ))}

              {/* Marketing — the one truly independent email preference */}
              <div className="flex items-center gap-4 border-t border-border px-5 py-3.5">
                <span className="min-w-0 flex-1">
                  <b className="block text-[13px] font-medium text-foreground">
                    Product &amp; marketing
                  </b>
                  <small className="text-xs text-muted-foreground">
                    Product updates, new features and promotions
                  </small>
                </span>
                <div className="flex shrink-0 items-center gap-6">
                  <span className="flex w-12 justify-center">
                    <span className="text-[11px] text-muted-foreground">&mdash;</span>
                  </span>
                  <span className="flex w-12 justify-center">
                    <ToggleSwitch
                      id="pref-email-marketing"
                      checked={!emailOptOut}
                      onChange={(checked) => {
                        setEmailOptOut(!checked);
                        setSuccess(null);
                      }}
                    />
                  </span>
                </div>
              </div>

              <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
                {emailEnabled
                  ? "Email is account-wide: one switch covers every category above. In-app notifications always appear here."
                  : "Add an email address above to turn on email notifications. In-app notifications always appear here."}
              </p>
            </div>

            {/* Feedback messages */}
            {error && (
              <div className="rounded-[var(--r-ctl)] border border-destructive/30 bg-destructive/5 px-4 py-3 mb-4">
                <p className="text-sm text-destructive">{error}</p>
              </div>
            )}
            {success && (
              <div className="flex items-center gap-2.5 rounded-[var(--r-ctl)] border border-success/30 bg-success/10 px-4 py-3 mb-4 text-success">
                <PlayOnMount icon={CheckedIcon} size={16} />
                <p className="text-sm text-success">{success}</p>
              </div>
            )}

            {/* Save button */}
            <button
              type="submit"
              disabled={saving || !hasChanges}
              className="rounded-[var(--r-ctl)] bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

