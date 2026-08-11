import Link from "next/link";
import { formatViews, type BlogStats } from "./DashboardStrip";
import type { BlogArticleRow } from "./blog-admin-data";
import { LeadsChart } from "./LeadsChart";
import { BosIcon, ScoreRing, StatusBadge, relativeTime, type BosIconName } from "./bos-ui";

// Blog OS dashboard (server component): KPI rows, top articles by real view
// counts, the real needs-attention rules from blog-admin-data, and recent
// edits. No charts and no invented trends; every number is a database sum.
// Where the source design shows a GSC traffic chart, the Top articles card
// renders instead (we have no search-console data).

const TOP_LIMIT = 5;
const RECENT_LIMIT = 5;

export interface DashboardViewProps {
  rows: BlogArticleRow[];
  stats: BlogStats;
}

function KpiCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="bos-stat">
      <div className="bos-stat-label">{label}</div>
      <div className="bos-stat-value">{value}</div>
      <div className="bos-stat-hint">{hint}</div>
    </div>
  );
}

function MiniStat({
  icon,
  value,
  label,
  tone,
}: {
  icon: BosIconName;
  value: string;
  label: string;
  tone?: "warn";
}) {
  return (
    <div className="bos-card bos-row" style={{ padding: "12px 16px", gap: 12 }}>
      <span className={tone === "warn" ? "bos-icon-chip lg warn" : "bos-icon-chip lg"}>
        <BosIcon name={icon} size={15} />
      </span>
      <div>
        <div className="bos-num" style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.1 }}>
          {value}
        </div>
        <div style={{ fontSize: 11.5, color: "var(--bos-muted)" }}>{label}</div>
      </div>
    </div>
  );
}

export default function DashboardView({ rows, stats }: DashboardViewProps) {
  const topArticles = rows
    .filter((r) => r.status === "published")
    .toSorted((a, b) => b.viewCount - a.viewCount)
    .slice(0, TOP_LIMIT);
  const recentEdits = rows
    .toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, RECENT_LIMIT);
  const attention = stats.needsAttention;

  return (
    <>
      <div className="bos-row bos-wrap" style={{ alignItems: "flex-start" }}>
        <div className="bos-grow">
          <h1 className="bos-page-title">Dashboard</h1>
          <p className="bos-page-sub">
            Your blog captured{" "}
            <b style={{ color: "var(--bos-ink)", fontWeight: 600 }}>
              {stats.blogLeads30d} {stats.blogLeads30d === 1 ? "lead" : "leads"}
            </b>{" "}
            in the last 30 days · {stats.published} {stats.published === 1 ? "article" : "articles"} live
          </p>
        </div>
        <Link href="/admin/blog/articles?new=1" className="bos-btn primary">
          <BosIcon name="plus" size={14} />
          New article
        </Link>
      </div>

      <div className="bos-grid g4">
        <KpiCard label="Published" value={String(stats.published)} hint="Live on the blog" />
        <KpiCard
          label="Drafts & review"
          value={String(stats.drafts + stats.review)}
          hint={`${stats.drafts} ${stats.drafts === 1 ? "draft" : "drafts"} · ${stats.review} in review`}
        />
        <KpiCard label="Scheduled" value={String(stats.scheduled)} hint="Publishing on a timer" />
        <KpiCard label="Total views" value={formatViews(stats.totalViews)} hint="All articles, all time" />
      </div>

      <div className="bos-grid g4">
        <MiniStat icon="file" value={String(rows.length)} label="Total articles" />
        <MiniStat icon="magnet" value={String(stats.blogLeads30d)} label="Blog leads · last 30 days" />
        <MiniStat icon="zap" value={`${stats.avgScore} / 100`} label="Avg QA score" />
        <MiniStat
          icon="alert"
          value={String(attention.length)}
          label="Needs attention"
          tone={attention.length > 0 ? "warn" : undefined}
        />
      </div>

      <div className="bos-card">
        <div className="bos-card-head">
          <div>
            <div className="bos-card-title">Blog leads</div>
            <div className="bos-card-sub">Newsletter + lead magnets · last 12 months</div>
          </div>
          <span className="bos-stat-value" style={{ fontSize: 22 }}>
            {stats.leadsByMonth.reduce((sum, m) => sum + m.count, 0)}
          </span>
        </div>
        <LeadsChart data={stats.leadsByMonth} />
      </div>

      <div className="bos-grid g-main">
        <div className="bos-card">
          <div className="bos-card-head">
            <div>
              <div className="bos-card-title">Top articles</div>
              <div className="bos-card-sub">Published articles ranked by total views</div>
            </div>
            <Link href="/admin/blog/articles" className="bos-btn ghost sm">
              All articles
              <BosIcon name="chevR" size={12} />
            </Link>
          </div>
          {topArticles.length === 0 ? (
            <div className="bos-empty">
              No published articles yet. Views show up here once the first article is live.
            </div>
          ) : (
            <table className="bos-table">
              <thead>
                <tr>
                  <th>Article</th>
                  <th style={{ textAlign: "right" }}>Views</th>
                  <th style={{ width: 64 }}>QA</th>
                </tr>
              </thead>
              <tbody>
                {topArticles.map((a) => (
                  <tr key={a.id}>
                    <td style={{ maxWidth: 340 }}>
                      <Link
                        href={`/admin/blog/editor/${a.id}`}
                        style={{ display: "block", color: "inherit", textDecoration: "none" }}
                      >
                        <span className="bos-ellipsis" style={{ display: "block", fontWeight: 600 }}>
                          {a.title || a.slug}
                        </span>
                        <span style={{ fontSize: 11.5, color: "var(--bos-muted)" }}>
                          {a.cluster || "uncategorized"} · {a.readingTime} min read
                        </span>
                      </Link>
                    </td>
                    <td className="bos-num" style={{ textAlign: "right" }}>
                      {formatViews(a.viewCount)}
                    </td>
                    <td>
                      <ScoreRing value={a.score} pass={a.qaPass} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="bos-col" style={{ gap: "var(--bos-pad)" }}>
          <div className="bos-card">
            <div className="bos-card-head">
              <div className="bos-card-title">Needs attention</div>
              {attention.length > 0 ? (
                <span className="bos-badge warn">{attention.length}</span>
              ) : (
                <span className="bos-badge ok">
                  <span className="bos-dot" />
                  All clear
                </span>
              )}
            </div>
            {attention.length === 0 ? (
              <div className="bos-empty">Every article passes its QA gates. Nothing to fix.</div>
            ) : (
              <div className="bos-col" style={{ padding: "10px 14px 14px", gap: 4 }}>
                {attention.map((item) => (
                  <Link
                    key={item.id + item.reason}
                    href={`/admin/blog/editor/${item.id}`}
                    className="bos-action-row"
                  >
                    <span className="bos-icon-chip warn" style={{ marginTop: 1 }}>
                      <BosIcon name="alert" size={13} />
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <span
                        className="bos-ellipsis"
                        style={{ display: "block", fontSize: 12.5, fontWeight: 600, lineHeight: 1.35 }}
                      >
                        {item.title}
                      </span>
                      <span
                        style={{
                          display: "block",
                          fontSize: 11.5,
                          color: "var(--bos-muted)",
                          marginTop: 2,
                          lineHeight: 1.45,
                        }}
                      >
                        {item.reason}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="bos-card">
            <div className="bos-card-head">
              <div className="bos-card-title">Recent edits</div>
            </div>
            {recentEdits.length === 0 ? (
              <div className="bos-empty">No articles yet. Create the first one.</div>
            ) : (
              <div className="bos-col" style={{ padding: "8px 16px 14px", gap: 0 }}>
                {recentEdits.map((a, i) => (
                  <div
                    key={a.id}
                    className="bos-row"
                    style={{
                      gap: 10,
                      padding: "8px 0",
                      borderBottom:
                        i < recentEdits.length - 1 ? "1px solid var(--bos-border-soft)" : "none",
                    }}
                  >
                    <div className="bos-grow" style={{ minWidth: 0 }}>
                      <Link
                        href={`/admin/blog/editor/${a.id}`}
                        className="bos-ellipsis"
                        style={{
                          display: "block",
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: "inherit",
                          textDecoration: "none",
                        }}
                      >
                        {a.title || a.slug}
                      </Link>
                      <div style={{ fontSize: 11, color: "var(--bos-muted)", marginTop: 1 }}>
                        {relativeTime(a.updatedAt)}
                      </div>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

