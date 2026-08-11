export const dynamic = "force-dynamic";

import Link from "next/link";
import { db } from "@/lib/db";
import { runQaChecks, canPublish, type BlogArticleInput, type QaCheck } from "@/lib/blog-qa";
import { ScoreRing, StatusBadge } from "../bos-ui";

// SEO Center: per-article SEO state computed from the same blog-qa rules the
// editor enforces, plus markdown-level scans (image alt text, internal
// links). Every row links straight into the editor to fix what it flags.

const SEO_CHECK_IDS = new Set([
  "slug", "title", "metaTitle", "metaDescription", "canonical", "intent",
  "pillar", "related", "category", "excerpt", "heroImage",
]);

interface SeoIssue {
  label: string;
  hint: string;
}

interface SeoRow {
  id: string;
  title: string;
  slug: string;
  status: string;
  score: number;
  pass: boolean;
  noindex: boolean;
  issues: SeoIssue[];
  missingAlt: number;
  internalLinks: number;
}

const MD_IMAGE_RE = /!\[([^\]]*)\]\(([^)]+)\)/g;
const INTERNAL_LINK_RE = /\]\((\/[^)]*|https?:\/\/(?:www\.)?fivemcoach\.com[^)]*)\)/g;

function scanMarkdown(md: string): { missingAlt: number; internalLinks: number } {
  let missingAlt = 0;
  for (const m of md.matchAll(MD_IMAGE_RE)) {
    if (!m[1]?.trim()) missingAlt += 1;
  }
  const internalLinks = [...md.matchAll(INTERNAL_LINK_RE)].length;
  return { missingAlt, internalLinks };
}

export default async function SeoCenterPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const { filter } = await searchParams;
  const articles = await db.blogArticle.findMany({ orderBy: { updatedAt: "desc" } });

  const rows: SeoRow[] = articles.map((a) => {
    const checks: QaCheck[] = runQaChecks(a as unknown as BlogArticleInput);
    const seoChecks = checks.filter((c) => SEO_CHECK_IDS.has(c.id));
    const passed = seoChecks.filter((c) => c.pass).length;
    const md = [a.bodyMd, a.quickAnswer, a.commonMistakesMd, a.quasarOpinionMd].join("\n");
    const scan = scanMarkdown(md);
    const issues: SeoIssue[] = seoChecks
      .filter((c) => !c.pass)
      .map((c) => ({ label: c.label, hint: c.hint }));
    if (scan.missingAlt > 0) {
      issues.push({
        label: `${scan.missingAlt} image${scan.missingAlt === 1 ? "" : "s"} missing alt text`,
        hint: "Every markdown image needs alt text: ![what it shows](url)",
      });
    }
    if (a.status === "published" && scan.internalLinks === 0) {
      issues.push({
        label: "No internal links in the body",
        hint: "Link related guides and pillar pages inside the content",
      });
    }
    const extraChecks = (scan.missingAlt === 0 ? 1 : 0) + (scan.internalLinks > 0 ? 1 : 0);
    const score = Math.round(((passed + extraChecks) / (seoChecks.length + 2)) * 100);
    return {
      id: a.id,
      title: a.title || a.slug,
      slug: a.slug,
      status: a.status,
      score,
      pass: canPublish(checks),
      noindex: a.noindex,
      issues,
      missingAlt: scan.missingAlt,
      internalLinks: scan.internalLinks,
    };
  });

  const needsWork = rows.filter((r) => r.issues.length > 0);
  const clean = rows.filter((r) => r.issues.length === 0);
  const noindexed = rows.filter((r) => r.noindex);

  const view = filter === "issues" ? needsWork : filter === "clean" ? clean : rows;

  return (
    <>
      <div className="bos-row bos-wrap" style={{ alignItems: "flex-start" }}>
        <div className="bos-grow">
          <h1 className="bos-page-title">SEO Center</h1>
          <p className="bos-page-sub">
            The same rules the editor enforces, in one sweep: titles, descriptions, slugs,
            canonical, intent, internal links, and image alt text. Fix anything from the editor.
          </p>
        </div>
        <Link href="/admin/blog/articles" className="bos-btn ghost">All articles</Link>
      </div>

      <div className="bos-grid g4" style={{ marginTop: "var(--bos-pad)" }}>
        <div className="bos-stat">
          <div className="bos-stat-label">Articles</div>
          <div className="bos-stat-value">{rows.length}</div>
          <div className="bos-stat-hint">all statuses</div>
        </div>
        <div className="bos-stat">
          <div className="bos-stat-label">Need SEO work</div>
          <div className="bos-stat-value">{needsWork.length}</div>
          <div className="bos-stat-hint">one or more failed checks</div>
        </div>
        <div className="bos-stat">
          <div className="bos-stat-label">Clean</div>
          <div className="bos-stat-value">{clean.length}</div>
          <div className="bos-stat-hint">every SEO check passing</div>
        </div>
        <div className="bos-stat">
          <div className="bos-stat-label">Noindex</div>
          <div className="bos-stat-value">{noindexed.length}</div>
          <div className="bos-stat-hint">excluded from Google on purpose</div>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="bos-row" style={{ gap: 8, marginTop: "var(--bos-pad)" }}>
        {([
          { key: undefined, label: `All (${rows.length})` },
          { key: "issues", label: `Needs work (${needsWork.length})` },
          { key: "clean", label: `Clean (${clean.length})` },
        ] as const).map((t) => {
          const active = filter === t.key || (!filter && t.key === undefined);
          return (
            <Link
              key={t.label}
              href={t.key ? `/admin/blog/seo?filter=${t.key}` : "/admin/blog/seo"}
              className={`bos-btn sm ${active ? "primary" : "ghost"}`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>

      <div className="bos-card" style={{ marginTop: "var(--bos-pad)" }}>
        {view.length === 0 ? (
          <div className="bos-empty">Nothing here. Write something worth ranking.</div>
        ) : (
          <div className="bos-table-scroll">
            <table className="bos-table">
              <thead>
                <tr>
                  <th style={{ width: 56 }}>Score</th>
                  <th>Article</th>
                  <th>Issues</th>
                  <th style={{ textAlign: "right" }}>Links</th>
                  <th style={{ width: 90 }} />
                </tr>
              </thead>
              <tbody>
                {view.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <ScoreRing value={r.score} pass={r.issues.length === 0} />
                    </td>
                    <td>
                      <span className="bos-ellipsis" style={{ display: "block", fontWeight: 600, maxWidth: 320 }}>
                        {r.title}
                      </span>
                      <span className="bos-row" style={{ gap: 8, marginTop: 4 }}>
                        <StatusBadge status={r.status} />
                        {r.noindex && <span className="bos-badge warn"><span className="bos-dot" />noindex</span>}
                        <span className="bos-mono" style={{ fontSize: 11, color: "var(--bos-muted)" }}>
                          /blog/{r.slug}
                        </span>
                      </span>
                    </td>
                    <td>
                      {r.issues.length === 0 ? (
                        <span className="bos-badge ok"><span className="bos-dot" />All checks pass</span>
                      ) : (
                        <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, color: "var(--bos-muted)", maxWidth: 380 }}>
                          {r.issues.slice(0, 3).map((i) => (
                            <li key={i.label} title={i.hint}>{i.label}</li>
                          ))}
                          {r.issues.length > 3 && (
                            <li style={{ listStyle: "none", fontStyle: "italic" }}>
                              +{r.issues.length - 3} more in the editor
                            </li>
                          )}
                        </ul>
                      )}
                    </td>
                    <td className="bos-num" style={{ textAlign: "right" }}>
                      {r.internalLinks}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <Link href={`/admin/blog/editor/${r.id}`} className="bos-btn sm ghost">
                        Fix in editor
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

