export const dynamic = "force-dynamic";

import Link from "next/link";
import { db } from "@/lib/db";
import { StatusBadge, relativeTime } from "../bos-ui";

// Blog OS Analytics: every number is computed from real rows (article
// viewCount, Lead.articleSlug, Lead.createdAt). No invented time series:
// the trend chart is real lead counts bucketed by day.

const DAY_MS = 24 * 60 * 60 * 1000;
const TREND_DAYS = 30;
const STALE_DAYS = 60;
const BLOG_SOURCES = ["blog_newsletter", "lead_magnet"];

function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

export default async function BlogAnalyticsPage() {
  const since = new Date(Date.now() - TREND_DAYS * DAY_MS);

  const [articles, blogLeads, leadsByArticle, totalLeads30d, convertedLeads] = await Promise.all([
    db.blogArticle.findMany({
      select: {
        id: true, slug: true, title: true, status: true, cluster: true,
        viewCount: true, updatedAt: true,
      },
      orderBy: { viewCount: "desc" },
    }),
    db.lead.findMany({
      where: { source: { in: BLOG_SOURCES }, createdAt: { gte: since } },
      select: { createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 5000,
    }),
    db.lead.groupBy({
      by: ["articleSlug"],
      where: { articleSlug: { not: null } },
      _count: { _all: true },
    }),
    db.lead.count({ where: { createdAt: { gte: since } } }),
    db.lead.count({ where: { convertedToUser: true } }),
  ]);

  const leadCountBySlug = new Map<string, number>();
  for (const g of leadsByArticle) {
    if (g.articleSlug) leadCountBySlug.set(g.articleSlug, g._count._all);
  }

  const totalViews = articles.reduce((s, a) => s + a.viewCount, 0);
  const totalArticleLeads = [...leadCountBySlug.values()].reduce((s, n) => s + n, 0);
  const publishedCount = articles.filter((a) => a.status === "published").length;

  const perf = articles.map((a) => {
    const leads = leadCountBySlug.get(a.slug) ?? 0;
    return {
      id: a.id,
      title: a.title || a.slug,
      status: a.status,
      cluster: a.cluster,
      views: a.viewCount,
      leads,
      conversion: a.viewCount > 0 ? leads / a.viewCount : null,
      updatedAt: a.updatedAt.toISOString(),
    };
  });
  const topArticles = perf.filter((p) => p.views > 0 || p.leads > 0).slice(0, 10);

  // Real daily lead buckets across the trend window.
  const startMs = Date.now() - (TREND_DAYS - 1) * DAY_MS;
  const buckets: { day: string; count: number }[] = Array.from({ length: TREND_DAYS }, (_, i) => ({
    day: new Date(startMs + i * DAY_MS).toLocaleDateString("en", { month: "short", day: "numeric" }),
    count: 0,
  }));
  for (const l of blogLeads) {
    const idx = Math.floor((l.createdAt.getTime() - startMs) / DAY_MS);
    if (idx >= 0 && idx < TREND_DAYS) buckets[idx].count += 1;
  }
  const maxBucket = Math.max(1, ...buckets.map((b) => b.count));

  // Clusters by traffic.
  const clusterViews = new Map<string, { views: number; count: number }>();
  for (const a of articles) {
    const key = a.cluster || "uncategorized";
    const cur = clusterViews.get(key) ?? { views: 0, count: 0 };
    cur.views += a.viewCount;
    cur.count += 1;
    clusterViews.set(key, cur);
  }
  const topClusters = [...clusterViews.entries()]
    .sort((a, b) => b[1].views - a[1].views)
    .slice(0, 6);

  // Published articles untouched for 60+ days: the honest "needs update" list.
  const staleCutoff = Date.now() - STALE_DAYS * DAY_MS;
  const needsUpdate = perf
    .filter((p) => p.status === "published" && new Date(p.updatedAt).getTime() < staleCutoff)
    .sort((a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime())
    .slice(0, 8);

  const overallConversion = totalViews > 0 ? totalArticleLeads / totalViews : null;

  return (
    <>
      <div className="bos-row bos-wrap" style={{ alignItems: "flex-start" }}>
        <div className="bos-grow">
          <h1 className="bos-page-title">Analytics</h1>
          <p className="bos-page-sub">
            Views from the on-page counter, leads from captured forms. The trend is real daily
            lead counts for the last {TREND_DAYS} days; nothing here is estimated.
          </p>
        </div>
        <Link href="/admin/blog/leads" className="bos-btn ghost">View leads</Link>
      </div>

      {/* KPI strip */}
      <div className="bos-grid g4" style={{ marginTop: "var(--bos-pad)" }}>
        <div className="bos-stat">
          <div className="bos-stat-label">Total views</div>
          <div className="bos-stat-value">{totalViews.toLocaleString("en")}</div>
          <div className="bos-stat-hint">{publishedCount} published articles</div>
        </div>
        <div className="bos-stat">
          <div className="bos-stat-label">Article leads</div>
          <div className="bos-stat-value">{totalArticleLeads.toLocaleString("en")}</div>
          <div className="bos-stat-hint">captured with a source article</div>
        </div>
        <div className="bos-stat">
          <div className="bos-stat-label">View to lead</div>
          <div className="bos-stat-value">{overallConversion === null ? "—" : pct(overallConversion)}</div>
          <div className="bos-stat-hint">across all tracked articles</div>
        </div>
        <div className="bos-stat">
          <div className="bos-stat-label">Leads · 30 days</div>
          <div className="bos-stat-value">{totalLeads30d.toLocaleString("en")}</div>
          <div className="bos-stat-hint">{convertedLeads.toLocaleString("en")} ever became members</div>
        </div>
      </div>

      {/* Lead trend */}
      <div className="bos-card" style={{ marginTop: "var(--bos-pad)" }}>
        <div className="bos-card-head">
          <div>
            <div className="bos-card-title">Blog leads · last {TREND_DAYS} days</div>
            <div className="bos-card-sub">Newsletter and lead-magnet captures per day</div>
          </div>
        </div>
        <div className="bos-card-pad">
          <div className="bos-trend" role="img" aria-label={`Daily blog leads, busiest day ${maxBucket}`}>
            {buckets.map((b) => (
              <span
                key={b.day}
                className="bos-trend-bar"
                style={{ height: `${Math.max(5, Math.round((b.count / maxBucket) * 100))}%` }}
                title={`${b.day}: ${b.count}`}
              />
            ))}
          </div>
          <div className="bos-trend-axis">
            <span>{buckets[0]?.day}</span>
            <span>{buckets[buckets.length - 1]?.day}</span>
          </div>
        </div>
      </div>

      <div className="bos-grid g-main" style={{ marginTop: "var(--bos-pad)" }}>
        {/* Top articles */}
        <div className="bos-card">
          <div className="bos-card-head">
            <div>
              <div className="bos-card-title">Top articles</div>
              <div className="bos-card-sub">Ranked by views, with captured leads and conversion</div>
            </div>
          </div>
          {topArticles.length === 0 ? (
            <div className="bos-empty">
              No views or leads recorded yet. Publish and share an article to start the counters.
            </div>
          ) : (
            <div className="bos-table-scroll">
              <table className="bos-table">
                <thead>
                  <tr>
                    <th>Article</th>
                    <th style={{ textAlign: "right" }}>Views</th>
                    <th style={{ textAlign: "right" }}>Leads</th>
                    <th style={{ textAlign: "right" }}>Conv.</th>
                  </tr>
                </thead>
                <tbody>
                  {topArticles.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <Link href={`/admin/blog/editor/${p.id}`} style={{ color: "inherit", textDecoration: "none" }}>
                          <span className="bos-ellipsis" style={{ display: "block", fontWeight: 600, maxWidth: 360 }}>
                            {p.title}
                          </span>
                        </Link>
                        <span className="bos-row" style={{ gap: 8, marginTop: 4 }}>
                          <StatusBadge status={p.status} />
                          <span className="bos-mono" style={{ fontSize: 11, color: "var(--bos-muted)" }}>
                            {p.cluster || "no cluster"}
                          </span>
                        </span>
                      </td>
                      <td className="bos-num" style={{ textAlign: "right" }}>{p.views.toLocaleString("en")}</td>
                      <td className="bos-num" style={{ textAlign: "right" }}>{p.leads.toLocaleString("en")}</td>
                      <td className="bos-num" style={{ textAlign: "right" }}>
                        {p.conversion === null ? "—" : pct(p.conversion)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bos-col" style={{ gap: "var(--bos-pad)" }}>
          {/* Clusters */}
          <div className="bos-card">
            <div className="bos-card-head">
              <div className="bos-card-title">Traffic by cluster</div>
            </div>
            {topClusters.length === 0 ? (
              <div className="bos-empty">No articles yet.</div>
            ) : (
              <div className="bos-card-pad bos-col" style={{ gap: 10 }}>
                {topClusters.map(([cluster, v]) => (
                  <div key={cluster} className="bos-row" style={{ justifyContent: "space-between", gap: 12 }}>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>{cluster}</span>
                    <span className="bos-mono" style={{ fontSize: 11.5, color: "var(--bos-muted)" }}>
                      {v.views.toLocaleString("en")} views · {v.count} article{v.count === 1 ? "" : "s"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Needs update */}
          <div className="bos-card">
            <div className="bos-card-head">
              <div>
                <div className="bos-card-title">Not touched in {STALE_DAYS}+ days</div>
                <div className="bos-card-sub">Published guides going stale</div>
              </div>
            </div>
            {needsUpdate.length === 0 ? (
              <div className="bos-empty">Everything published has been edited recently.</div>
            ) : (
              <div className="bos-card-pad bos-col" style={{ gap: 10 }}>
                {needsUpdate.map((p) => (
                  <div key={p.id} className="bos-row" style={{ justifyContent: "space-between", gap: 12 }}>
                    <Link
                      href={`/admin/blog/editor/${p.id}`}
                      className="bos-ellipsis"
                      style={{ color: "inherit", textDecoration: "none", fontWeight: 600, fontSize: 13, maxWidth: 220 }}
                    >
                      {p.title}
                    </Link>
                    <span className="bos-mono" style={{ fontSize: 11.5, color: "var(--bos-muted)", whiteSpace: "nowrap" }}>
                      {relativeTime(p.updatedAt)}
                    </span>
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

