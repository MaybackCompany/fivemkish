// Shared server-side data for the Blog OS dashboard and articles views.
// All numbers are computed from real article/lead rows; no invented trends.

import { db } from "@/lib/db";
import type { BlogArticleInput } from "@/lib/blog-qa";
import { blogPublicationDecision } from "@/lib/blog-admin";
import type { AttentionItem, BlogStats, MonthPoint } from "./DashboardStrip";

const STALE_DRAFT_DAYS = 14;
const LEAD_WINDOW_DAYS = 30;
const BLOG_LEAD_SOURCES = ["blog_newsletter", "lead_magnet"];
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** 12 empty month buckets ending with the current month (oldest first). */
function emptyMonths(now: Date): { key: string; point: MonthPoint }[] {
  const out: { key: string; point: MonthPoint }[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${d.getMonth()}`, point: { label: MONTH_LABELS[d.getMonth()], count: 0 } });
  }
  return out;
}

export interface BlogArticleRow {
  id: string;
  slug: string;
  title: string;
  status: string;
  cluster: string;
  authorName: string;
  targetQueryTheme: string;
  readingTime: number;
  score: number;
  qaPass: boolean;
  publicationBlockReasons: string[];
  viewCount: number;
  updatedAt: string;
  publishedAt: string | null;
  scheduledAt: string | null;
}

export interface BlogAdminData {
  rows: BlogArticleRow[];
  stats: BlogStats;
}

export async function getBlogAdminData(): Promise<BlogAdminData> {
  const now = new Date();
  const leadsSince = new Date(Date.now() - LEAD_WINDOW_DAYS * DAY_MS);
  const trendSince = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const [articles, blogLeads30d, trendLeads] = await Promise.all([
    db.blogArticle.findMany({ orderBy: { updatedAt: "desc" } }),
    db.lead.count({
      where: { source: { in: BLOG_LEAD_SOURCES }, createdAt: { gte: leadsSince } },
    }),
    db.lead.findMany({
      where: { source: { in: BLOG_LEAD_SOURCES }, createdAt: { gte: trendSince } },
      select: { createdAt: true },
    }),
  ]);

  // Real 12-month blog-leads trend: bucket actual Lead rows by month. No
  // invented numbers — an empty month is a true zero.
  const buckets = emptyMonths(now);
  const byKey = new Map(buckets.map((b) => [b.key, b.point]));
  for (const lead of trendLeads) {
    const d = lead.createdAt;
    const point = byKey.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (point) point.count += 1;
  }
  const leadsByMonth = buckets.map((b) => b.point);

  const rows: BlogArticleRow[] = articles.map((a) => {
    const decision = blogPublicationDecision(a as unknown as BlogArticleInput);
    const { checks } = decision;
    const passed = checks.filter((c) => c.pass).length;
    return {
      id: a.id,
      slug: a.slug,
      title: a.title,
      status: a.status,
      cluster: a.cluster,
      authorName: a.authorName,
      targetQueryTheme: a.targetQueryTheme,
      readingTime: a.readingTime,
      score: checks.length ? Math.round((passed / checks.length) * 100) : 0,
      qaPass: decision.canPublish,
      publicationBlockReasons: decision.publicationBlockReasons,
      viewCount: a.viewCount,
      updatedAt: a.updatedAt.toISOString(),
      publishedAt: a.publishedAt ? a.publishedAt.toISOString() : null,
      scheduledAt: a.scheduledAt ? a.scheduledAt.toISOString() : null,
    };
  });

  // Needs-attention list: only conditions derived from real article state.
  const nowMs = now.getTime();
  const staleCutoff = nowMs - STALE_DRAFT_DAYS * DAY_MS;
  const needsAttention: AttentionItem[] = [];
  for (const [i, a] of articles.entries()) {
    const title = a.title || a.slug;
    const reasons: string[] = [];
    if (a.status === "published" && !rows[i].qaPass) {
      reasons.push(
        rows[i].publicationBlockReasons[0] ?? "failing hard QA checks",
      );
    }
    if (a.status === "published" && !a.reviewerName.trim()) reasons.push("no reviewer set");
    if (a.status === "draft" && a.updatedAt.getTime() < staleCutoff) {
      reasons.push(`draft idle ${Math.floor((nowMs - a.updatedAt.getTime()) / DAY_MS)} days`);
    }
    if (a.status === "scheduled" && a.scheduledAt && a.scheduledAt.getTime() <= nowMs) {
      reasons.push("scheduled time elapsed");
    }
    if (reasons.length) needsAttention.push({ id: a.id, title, reason: reasons.join(" · ") });
  }

  const stats: BlogStats = {
    published: rows.filter((r) => r.status === "published").length,
    drafts: rows.filter((r) => r.status === "draft").length,
    review: rows.filter((r) => r.status === "review").length,
    scheduled: rows.filter((r) => r.status === "scheduled").length,
    totalViews: rows.reduce((sum, r) => sum + r.viewCount, 0),
    blogLeads30d,
    avgScore: rows.length ? Math.round(rows.reduce((sum, r) => sum + r.score, 0) / rows.length) : 0,
    needsAttention,
    leadsByMonth,
  };

  return { rows, stats };
}
