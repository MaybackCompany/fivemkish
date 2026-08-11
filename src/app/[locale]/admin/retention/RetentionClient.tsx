"use client";

import { useEffect, useState, useCallback } from "react";
import { HeartPulse } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { PageHeader } from "../_ui/ui";
import { AreaChart, Bars, Donut } from "../_ui/charts";

// ─── Types ──────────────────────────────────────────────────

interface FeedbackItem {
  id: string;
  triggerPoint: string;
  response: string;
  responseText: string | null;
  dismissed: boolean;
  createdAt: string;
  user: { displayName: string; selectedPath: string | null };
}

interface CancelStat {
  reason: string;
  count: number;
  cancelled: number;
  downgraded: number;
  paused: number;
  retained: number;
}

interface CancelStatsData {
  stats: CancelStat[];
  totalCount: number;
  totalSaved: number;
  saveRate: number;
}

interface ActivationData {
  totalUsers: number;
  avgTasksCompleted: number;
  completionRate: number;
  fullyCompleted: number;
  dropOff: { day: number; completed: number; rate: number }[];
}

interface AtRiskUser {
  id: string;
  displayName: string;
  email: string | null;
  selectedPath: string | null;
  lastActiveAt: string | null;
  subscriptions: { tier: { name: string } }[];
  milestoneProgress: { id: string }[];
}

interface TestimonialItem {
  id: string;
  biggestWin: string;
  pathType: string;
  approved: boolean;
  canFeature: boolean;
  createdAt: string;
  user: { displayName: string; selectedPath: string | null };
}

// ─── Component ──────────────────────────────────────────────

export default function RetentionPage() {
  const { toast } = useToast();
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [cancelStats, setCancelStats] = useState<CancelStatsData | null>(null);
  const [activationStats, setActivationStats] = useState<ActivationData | null>(null);
  const [atRiskUsers, setAtRiskUsers] = useState<AtRiskUser[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [fbRes, csRes, asRes, arRes, tRes] = await Promise.all([
        fetch("/api/admin/feedback"),
        fetch("/api/admin/cancel-stats"),
        fetch("/api/admin/activation-stats"),
        fetch("/api/admin/at-risk-users"),
        fetch("/api/admin/testimonials"),
      ]);

      if (fbRes.ok) {
        const data = await fbRes.json();
        setFeedback(data.feedback ?? []);
      }
      if (csRes.ok) {
        setCancelStats(await csRes.json());
      }
      if (asRes.ok) {
        setActivationStats(await asRes.json());
      }
      if (arRes.ok) {
        const data = await arRes.json();
        setAtRiskUsers(data.users ?? []);
      }
      if (tRes.ok) {
        const data = await tRes.json();
        setTestimonials(data.testimonials ?? []);
      }
    } catch {
      setError("Failed to load retention data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  async function handleTestimonialAction(id: string, approved: boolean) {
    try {
      const res = await fetch(`/api/admin/testimonials/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approved }),
      });
      if (!res.ok) throw new Error("Request failed");
      setTestimonials((prev) =>
        prev.map((t) => (t.id === id ? { ...t, approved } : t)),
      );
      toast(approved ? "Testimonial approved." : "Testimonial unapproved.", "success");
    } catch {
      toast("Couldn't update testimonial. Please try again.", "error");
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader
          icon={<HeartPulse className="h-5 w-5" aria-hidden="true" />}
          title="Retention"
          sub="Loading retention data..."
        />
        <div className="crmx-card pad">
          <p className="t2 text-sm">Loading retention data…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader
          icon={<HeartPulse className="h-5 w-5" aria-hidden="true" />}
          title="Retention"
        />
        <div className="crmx-card pad" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 6, height: 6, borderRadius: 999, flex: "none", background: "var(--c-crit)" }} />
          <span style={{ fontSize: 13, color: "var(--c-crit)" }}>{error}</span>
        </div>
      </div>
    );
  }

  // Group feedback by trigger point
  const feedbackByTrigger: Record<string, FeedbackItem[]> = {};
  for (const fb of feedback) {
    if (!feedbackByTrigger[fb.triggerPoint]) {
      feedbackByTrigger[fb.triggerPoint] = [];
    }
    feedbackByTrigger[fb.triggerPoint].push(fb);
  }

  // "What would have made you stay?" = cancel trigger
  const cancelFeedback = feedback.filter((fb) => fb.triggerPoint === "cancel");

  const pendingTestimonials = testimonials.filter((t) => !t.approved);

  // Activation drop-off, charted by day (completions per onboarding day).
  const dropOffChart = (activationStats?.dropOff ?? []).map((d) => ({
    label: `D${d.day}`,
    value: d.completed,
  }));

  // Cancel reasons as horizontal source bars (share of total cancellations).
  const maxReasonCount = Math.max(1, ...(cancelStats?.stats ?? []).map((s) => s.count));

  // Where cancellations landed — one distribution, charted as a Donut + legend.
  const outcomeTotals = (cancelStats?.stats ?? []).reduce(
    (acc, s) => ({
      cancelled: acc.cancelled + s.cancelled,
      downgraded: acc.downgraded + s.downgraded,
      paused: acc.paused + s.paused,
    }),
    { cancelled: 0, downgraded: 0, paused: 0 },
  );
  const outcomeSegments = [
    { label: "Cancelled", value: outcomeTotals.cancelled, color: "var(--c-crit)" },
    { label: "Downgraded", value: outcomeTotals.downgraded, color: "var(--c-warn)" },
    { label: "Paused", value: outcomeTotals.paused, color: "var(--c-accent-2)" },
    { label: "Retained", value: cancelStats?.totalSaved ?? 0, color: "var(--c-ok)" },
  ];

  return (
    <div>
      <PageHeader
        icon={<HeartPulse className="h-5 w-5" aria-hidden="true" />}
        title="Retention"
        sub="Activation, cancellations, at-risk members and testimonials."
      />

      {/* ── KPI row (real data: cancel-stats + activation) ── */}
      <div className="crmx-grid-4">
        <div className="crmx-kpi">
          <div className="crmx-kpi-top">
            <span className="crmx-kpi-label">Total cancels</span>
          </div>
          <div className="crmx-kpi-val">{cancelStats?.totalCount ?? 0}</div>
          <div className="crmx-kpi-foot">
            <span className="crmx-kpi-sub">Last 30 days</span>
          </div>
        </div>
        <div className="crmx-kpi">
          <div className="crmx-kpi-top">
            <span className="crmx-kpi-label">Saved</span>
          </div>
          <div className="crmx-kpi-val">{cancelStats?.totalSaved ?? 0}</div>
          <div className="crmx-kpi-foot">
            <span className="crmx-delta up">
              {cancelStats ? `${(cancelStats.saveRate * 100).toFixed(1)}%` : "0%"} save rate
            </span>
          </div>
        </div>
        <div className="crmx-kpi">
          <div className="crmx-kpi-top">
            <span className="crmx-kpi-label">New users</span>
          </div>
          <div className="crmx-kpi-val">{activationStats?.totalUsers ?? 0}</div>
          <div className="crmx-kpi-foot">
            <span className="crmx-kpi-sub">Last 7 days</span>
          </div>
        </div>
        <div className="crmx-kpi">
          <div className="crmx-kpi-top">
            <span className="crmx-kpi-label">Completion rate</span>
          </div>
          <div className="crmx-kpi-val">{activationStats?.completionRate ?? 0}%</div>
          <div className="crmx-kpi-foot">
            <span className={`crmx-delta ${(activationStats?.completionRate ?? 0) >= 50 ? "up" : "down"}`}>
              {activationStats?.fullyCompleted ?? 0} fully completed
            </span>
          </div>
        </div>
      </div>

      {/* ── Activation drop-off chart + activation sub-stats ── */}
      <div className="crmx-ana-split">
        <div className="crmx-card">
          <div className="crmx-card-head">
            <div>
              <div className="crmx-card-title">Activation drop-off by day</div>
              <div className="crmx-card-sub">Onboarding completions per day (last 7 days)</div>
            </div>
          </div>
          <div style={{ padding: "8px 12px 14px" }}>
            {dropOffChart.length >= 2 ? (
              <AreaChart data={dropOffChart} />
            ) : dropOffChart.length === 1 ? (
              <Bars data={dropOffChart} />
            ) : (
              <p className="t2 text-sm" style={{ padding: "32px 8px" }}>No activation data yet.</p>
            )}
          </div>
        </div>

        <div className="crmx-card pad">
          <div className="crmx-card-title">Activation health</div>
          <div className="crmx-card-sub" style={{ marginBottom: 14 }}>Last 7 days</div>
          {!activationStats ? (
            <p className="t2 text-sm">No activation data yet.</p>
          ) : (
            <div className="crmx-legend">
              <div className="crmx-legend-row">
                <span className="lbl">New users</span>
                <span className="val">{activationStats.totalUsers}</span>
              </div>
              <div className="crmx-legend-row">
                <span className="lbl">Avg tasks completed</span>
                <span className="val">{activationStats.avgTasksCompleted}</span>
              </div>
              <div className="crmx-legend-row">
                <span className="lbl">Completion rate</span>
                <span className="val">{activationStats.completionRate}%</span>
              </div>
              <div className="crmx-legend-row">
                <span className="lbl">Fully completed</span>
                <span className="val" style={{ color: "var(--c-ok)" }}>{activationStats.fullyCompleted}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Cancel reasons (source bars) + cancel table ── */}
      <div className="crmx-ana-split" style={{ marginTop: 16 }}>
        <div className="crmx-card">
          <div className="crmx-card-head">
            <div>
              <div className="crmx-card-title">Cancel reasons</div>
              <div className="crmx-card-sub">By share of cancellations (last 30 days)</div>
            </div>
          </div>
          <div style={{ padding: "16px 20px" }}>
            {!cancelStats || cancelStats.stats.length === 0 ? (
              <p className="t2 text-sm">No cancellation data yet.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {cancelStats.stats.map((stat) => {
                  const pct = Math.round((stat.count / maxReasonCount) * 100);
                  const sharePct = cancelStats.totalCount
                    ? Math.round((stat.count / cancelStats.totalCount) * 100)
                    : 0;
                  // Accent only the leading reason; the rest stay neutral (60/30/10).
                  const isTop = stat.count === maxReasonCount;
                  return (
                    <div key={stat.reason} className="crmx-src">
                      <div className="crmx-src-top">
                        <span className="lbl">{formatReason(stat.reason)}</span>
                        <span className="meta">{stat.count} · {sharePct}%</span>
                      </div>
                      <div className="crmx-src-bar">
                        <div style={{ width: `${pct}%`, background: isTop ? "var(--c-accent)" : "var(--c-surface-3)" }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="crmx-card pad">
          <div className="crmx-card-title">Outcomes</div>
          <div className="crmx-card-sub" style={{ marginBottom: 14 }}>Where cancellations landed</div>
          {!cancelStats || cancelStats.stats.length === 0 ? (
            <p className="t2 text-sm">No cancellation data yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
              <Donut segments={outcomeSegments} centerLabel="outcomes" />
              <div className="crmx-legend">
                {outcomeSegments.map((seg) => (
                  <div key={seg.label} className="crmx-legend-row">
                    <span className="sw" style={{ background: seg.color }} />
                    <span className="lbl">{seg.label}</span>
                    <span className="val">{seg.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Cancel reasons table (full breakdown) ── */}
      <div className="crmx-card" style={{ marginTop: 16 }}>
        <div className="crmx-card-head">
          <div>
            <div className="crmx-card-title">Cancel reasons breakdown</div>
            <div className="crmx-card-sub">Last 30 days</div>
          </div>
        </div>
        {!cancelStats || cancelStats.stats.length === 0 ? (
          <div style={{ padding: "20px" }}>
            <p className="t2 text-sm">No cancellation data yet.</p>
          </div>
        ) : (
          <div className="crmx-ltable">
            <div className="inner">
              <div className="crmx-lhead" style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 1fr" }}>
                <span className="th">Reason</span>
                <span className="th" style={{ textAlign: "right" }}>Count</span>
                <span className="th" style={{ textAlign: "right" }}>Cancelled</span>
                <span className="th" style={{ textAlign: "right" }}>Downgraded</span>
                <span className="th" style={{ textAlign: "right" }}>Paused</span>
                <span className="th" style={{ textAlign: "right" }}>Retained</span>
              </div>
              {cancelStats.stats.map((stat) => (
                <div
                  key={stat.reason}
                  className="crmx-lrow static"
                  style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr 1fr 1fr" }}
                >
                  <span className="crmx-cell-text strong">{formatReason(stat.reason)}</span>
                  <span className="crmx-cell-val right">{stat.count}</span>
                  <span className="crmx-cell-val right" style={{ color: "var(--c-crit)" }}>{stat.cancelled}</span>
                  <span className="crmx-cell-val right">{stat.downgraded}</span>
                  <span className="crmx-cell-val right">{stat.paused}</span>
                  <span className="crmx-cell-val right" style={{ color: "var(--c-ok)" }}>{stat.retained}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Feedback summary ── */}
      <div className="crmx-card" style={{ marginTop: 16 }}>
        <div className="crmx-card-head">
          <div>
            <div className="crmx-card-title">Feedback summary</div>
            <div className="crmx-card-sub">Collected across trigger points</div>
          </div>
        </div>
        <div style={{ padding: "16px 20px" }}>
          {Object.keys(feedbackByTrigger).length === 0 ? (
            <p className="t2 text-sm">No feedback collected yet.</p>
          ) : (
            <div className="space-y-4">
              <div className="crmx-grid-4">
                {Object.entries(feedbackByTrigger).map(([trigger, items]) => (
                  <div key={trigger} className="crmx-kpi">
                    <div className="crmx-kpi-top">
                      <span className="crmx-kpi-label">{formatTrigger(trigger)}</span>
                    </div>
                    <div className="crmx-kpi-val">{items.length}</div>
                  </div>
                ))}
              </div>

              {cancelFeedback.length > 0 && (
                <div>
                  <div className="crmx-sectlabel" style={{ marginTop: 4 }}>
                    &quot;What would have made you stay?&quot;
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {cancelFeedback
                      .filter((fb) => fb.responseText)
                      .map((fb) => (
                        <div key={fb.id} className="crmx-note">
                          <span style={{ color: "var(--c-muted)", marginRight: 6 }}>
                            {fb.user.displayName}:
                          </span>
                          {fb.responseText}
                        </div>
                      ))}
                    {cancelFeedback.filter((fb) => fb.responseText).length === 0 && (
                      <p className="t2 text-sm">
                        No free-text responses yet.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── At-risk users ── */}
      <div className="crmx-card" style={{ marginTop: 16 }}>
        <div className="crmx-card-head">
          <div>
            <div className="crmx-card-title">At-risk users</div>
            <div className="crmx-card-sub">Members showing churn signals</div>
          </div>
        </div>
        {atRiskUsers.length === 0 ? (
          <div style={{ padding: "20px" }}>
            <p className="t2 text-sm">No at-risk users found.</p>
          </div>
        ) : (
          <div className="crmx-ltable">
            <div className="inner">
              <div className="crmx-lhead" style={{ gridTemplateColumns: "1.4fr 1.8fr 1fr 1fr 1fr 0.8fr" }}>
                <span className="th">Name</span>
                <span className="th">Email</span>
                <span className="th">Path</span>
                <span className="th">Tier</span>
                <span className="th">Last active</span>
                <span className="th" style={{ textAlign: "right" }}>Milestones</span>
              </div>
              {atRiskUsers.map((user) => (
                <div
                  key={user.id}
                  className="crmx-lrow static"
                  style={{ gridTemplateColumns: "1.4fr 1.8fr 1fr 1fr 1fr 0.8fr" }}
                >
                  <span className="crmx-cell-text strong">{user.displayName}</span>
                  <span className="crmx-cell-mono">{user.email ?? "—"}</span>
                  <span className="crmx-cell-text">{user.selectedPath ? formatPath(user.selectedPath) : "—"}</span>
                  <span className="crmx-cell-text">{user.subscriptions[0]?.tier.name ?? "—"}</span>
                  <span className="crmx-cell-mono">
                    {user.lastActiveAt ? formatRelativeDate(user.lastActiveAt) : "Never"}
                  </span>
                  <span className="crmx-cell-val right">{user.milestoneProgress.length}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Testimonials (approve / reject workflow) ── */}
      <div className="crmx-card" style={{ marginTop: 16 }}>
        <div className="crmx-card-head">
          <div>
            <div className="crmx-card-title">Testimonials</div>
            <div className="crmx-card-sub">
              {pendingTestimonials.length > 0
                ? `${pendingTestimonials.length} pending review`
                : "Approve member wins to feature them"}
            </div>
          </div>
        </div>
        <div style={{ padding: "16px 20px" }}>
          {testimonials.length === 0 ? (
            <p className="t2 text-sm">No testimonials submitted yet.</p>
          ) : (
            <div className="crmx-cardgrid">
              {testimonials.map((t) => (
                <div key={t.id} className="crmx-pcard">
                  <div className="crmx-pcard-top">
                    <div className="min-w-0">
                      <div className="crmx-pcard-title">{t.user.displayName}</div>
                      <div className="crmx-pcard-sub">{formatPath(t.pathType)}</div>
                    </div>
                    <span className={`crmx-pill ${t.approved ? "ok" : "warn"}`}>
                      <span className="dot" />
                      {t.approved ? "Approved" : "Pending"}
                    </span>
                  </div>
                  <p className="text-sm" style={{ color: "var(--c-text)" }}>{t.biggestWin}</p>
                  <div className="crmx-pcard-foot">
                    {t.canFeature ? (
                      <span className="crmx-pcard-meta">OK to feature</span>
                    ) : (
                      <span className="crmx-pcard-meta">&nbsp;</span>
                    )}
                    {!t.approved ? (
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          className="cos-btn primary xs"
                          onClick={() => handleTestimonialAction(t.id, true)}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="cos-btn xs danger"
                          onClick={() => handleTestimonialAction(t.id, false)}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="cos-btn xs shrink-0"
                        onClick={() => handleTestimonialAction(t.id, false)}
                      >
                        Unapprove
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Formatters ─────────────────────────────────────────────

function formatTrigger(trigger: string): string {
  const map: Record<string, string> = {
    activation_complete: "Activation Complete",
    milestone_3: "Milestone 3",
    day_14_checkin: "Day 14 Check-in",
    product_complete: "Product Complete",
    cancel: "Cancel Flow",
  };
  return map[trigger] ?? trigger;
}

function formatReason(reason: string): string {
  const labels: Record<string, string> = {
    got_what_needed: "Got what I needed",
    not_seeing_results: "Not seeing results",
    too_expensive: "Too expensive",
    no_time: "No time",
    not_expected: "Not what I expected",
    need_more_help: "Need more help",
    not_using: "Not using",
    missing_features: "Missing features",
    switching: "Switching",
    other: "Other",
  };
  return labels[reason] ?? reason;
}

function formatPath(path: string): string {
  // Legacy "entrepreneur" rows render as "Script Creator". Never persisted going forward.
  const map: Record<string, string> = {
    server_owner: "Server Creator",
    developer: "Script Creator",
    entrepreneur: "Script Creator",
  };
  return map[path] ?? path;
}

function formatRelativeDate(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays}d ago`;
  return `${Math.floor(diffDays / 30)}mo ago`;
}

