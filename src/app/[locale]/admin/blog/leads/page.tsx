export const dynamic = "force-dynamic";

import Link from "next/link";
import { db } from "@/lib/db";
import LeadsCsvExport, { type LeadCsvRow } from "../../leads/LeadsCsvExport";

// Blog leads view: the global leads query pattern filtered to blog-originated
// sources only. Every number is a real database count.

const PAGE_SIZE = 25;
const EXPORT_LIMIT = 5000;
const DAY_MS = 24 * 60 * 60 * 1000;

const BLOG_SOURCES = [
  { value: "blog_newsletter", label: "Newsletter", badge: "info" },
  { value: "lead_magnet", label: "Lead magnet", badge: "accent" },
] as const;

const BLOG_SOURCE_VALUES = BLOG_SOURCES.map((s) => s.value);

function sourceMeta(source: string): { label: string; badge: string } {
  const found = BLOG_SOURCES.find((s) => s.value === source);
  return found ? { label: found.label, badge: found.badge } : { label: source, badge: "outline" };
}

const dateFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

interface PageProps {
  searchParams: Promise<{ source?: string; q?: string; page?: string }>;
}

function StatCard({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="bos-stat">
      <div className="bos-stat-label">{label}</div>
      <div className="bos-stat-value">{value.toLocaleString("en")}</div>
      {hint ? <div className="bos-stat-hint">{hint}</div> : null}
    </div>
  );
}

export default async function BlogLeadsPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const source = BLOG_SOURCE_VALUES.includes(sp.source as (typeof BLOG_SOURCE_VALUES)[number])
    ? (sp.source as string)
    : "";
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const skip = (page - 1) * PAGE_SIZE;

  const where = {
    source: source ? source : { in: [...BLOG_SOURCE_VALUES] },
    ...(q ? { email: { contains: q } } : {}),
  };
  const blogWhere = { source: { in: [...BLOG_SOURCE_VALUES] } };
  const weekAgo = new Date(Date.now() - 7 * DAY_MS);

  const [leads, total, blogTotal, weekCount, convertedCount, newsletterCount, exportLeads] =
    await Promise.all([
      db.lead.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip,
        include: { _count: { select: { emails: true } } },
      }),
      db.lead.count({ where }),
      db.lead.count({ where: blogWhere }),
      db.lead.count({ where: { ...blogWhere, createdAt: { gte: weekAgo } } }),
      db.lead.count({ where: { ...blogWhere, convertedToUser: true } }),
      db.lead.count({ where: { source: "blog_newsletter" } }),
      // Full filtered list (capped) for the client-side CSV export.
      db.lead.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: EXPORT_LIMIT,
        include: { _count: { select: { emails: true } } },
      }),
    ]);

  const csvRows: LeadCsvRow[] = exportLeads.map((l) => ({
    email: l.email,
    source: l.source,
    leadMagnet: l.leadMagnet,
    articleSlug: l.articleSlug ?? "",
    discordUsername: l.discordUsername ?? "",
    converted: l.convertedToUser,
    emailsSent: l._count.emails,
    createdAt: l.createdAt.toISOString(),
  }));

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const buildHref = (nextPage: number, nextSource = source) => {
    const params = new URLSearchParams();
    if (nextSource) params.set("source", nextSource);
    if (q) params.set("q", q);
    if (nextPage > 1) params.set("page", String(nextPage));
    const qs = params.toString();
    return `/admin/blog/leads${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <div className="bos-row bos-wrap" style={{ alignItems: "flex-start" }}>
        <div className="bos-grow">
          <h1 className="bos-page-title">Leads</h1>
          <p className="bos-page-sub">
            Emails captured on the blog: newsletter signups and lead magnets.
          </p>
        </div>
        <LeadsCsvExport rows={csvRows} />
      </div>

      <div className="bos-grid g4">
        <StatCard label="Blog leads" value={blogTotal} hint="all time" />
        <StatCard label="Last 7 days" value={weekCount} />
        <StatCard label="Converted" value={convertedCount} hint="became users" />
        <StatCard label="Newsletter" value={newsletterCount} hint="signups, all time" />
      </div>

      <form method="get" className="bos-row bos-wrap">
        <div className="bos-seg">
          <Link href={buildHref(1, "")} data-active={String(source === "")}>
            All blog sources
          </Link>
          {BLOG_SOURCES.map((s) => (
            <Link key={s.value} href={buildHref(1, s.value)} data-active={String(source === s.value)}>
              {s.label}
            </Link>
          ))}
        </div>
        {source ? <input type="hidden" name="source" value={source} /> : null}
        <div className="bos-right" style={{ width: 240 }}>
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search by email"
            aria-label="Search blog leads by email"
            className="bos-input"
          />
        </div>
      </form>

      <div className="bos-card">
        <div className="bos-table-scroll">
          <table className="bos-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Source</th>
                <th>Magnet</th>
                <th>Article</th>
                <th style={{ textAlign: "center" }}>Emails</th>
                <th style={{ textAlign: "center" }}>Status</th>
                <th style={{ textAlign: "right" }}>Captured</th>
              </tr>
            </thead>
            <tbody>
              {leads.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="bos-empty">No blog leads match these filters yet.</div>
                  </td>
                </tr>
              ) : (
                leads.map((lead) => {
                  const meta = sourceMeta(lead.source);
                  return (
                    <tr key={lead.id}>
                      <td style={{ fontWeight: 500 }}>
                        <a href={`mailto:${lead.email}`}>{lead.email}</a>
                      </td>
                      <td>
                        <span className={`bos-badge ${meta.badge}`}>
                          <span className="bos-dot" />
                          {meta.label}
                        </span>
                      </td>
                      <td>
                        <span
                          className="bos-ellipsis"
                          style={{ display: "block", maxWidth: 260, color: "var(--bos-muted)" }}
                        >
                          {lead.leadMagnet || "-"}
                        </span>
                      </td>
                      <td>
                        {lead.articleSlug ? (
                          <span className="bos-mono" style={{ fontSize: 12, color: "var(--bos-muted)" }}>
                            {lead.articleSlug}
                          </span>
                        ) : (
                          <span style={{ color: "var(--bos-faint)" }}>-</span>
                        )}
                      </td>
                      <td className="bos-num" style={{ textAlign: "center", color: "var(--bos-muted)" }}>
                        {lead._count.emails}
                      </td>
                      <td style={{ textAlign: "center" }}>
                        {lead.convertedToUser ? (
                          <span className="bos-badge ok">Converted</span>
                        ) : (
                          <span className="bos-badge outline">New</span>
                        )}
                      </td>
                      <td className="bos-num" style={{ textAlign: "right", color: "var(--bos-muted)" }}>
                        {dateFmt.format(lead.createdAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bos-row" style={{ fontSize: 13, color: "var(--bos-muted)" }}>
        <span className="bos-num">
          {total === 0 ? "0" : `${skip + 1}-${Math.min(skip + PAGE_SIZE, total)}`} of {total}
        </span>
        <div className="bos-right bos-row" style={{ gap: 8 }}>
          {page > 1 ? (
            <Link href={buildHref(page - 1)} className="bos-btn sm">
              Previous
            </Link>
          ) : (
            <span className="bos-btn sm" aria-disabled="true" style={{ opacity: 0.45, pointerEvents: "none" }}>
              Previous
            </span>
          )}
          {page < totalPages ? (
            <Link href={buildHref(page + 1)} className="bos-btn sm">
              Next
            </Link>
          ) : (
            <span className="bos-btn sm" aria-disabled="true" style={{ opacity: 0.45, pointerEvents: "none" }}>
              Next
            </span>
          )}
        </div>
      </div>
    </>
  );
}

