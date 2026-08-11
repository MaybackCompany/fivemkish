export const dynamic = "force-dynamic";

import { revalidatePath } from "next/cache";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// Categories & clusters, derived live from articles (no separate taxonomy
// table to drift out of sync). Renaming rewrites every article using the
// old value in one transaction.

async function renameValue(formData: FormData) {
  "use server";
  const session = await requireAdmin();
  if (!session) return;

  const field = String(formData.get("field"));
  const from = String(formData.get("from") ?? "").trim();
  const to = String(formData.get("to") ?? "").trim().toLowerCase().replace(/\s+/g, "-").slice(0, 60);
  if (!from || !to || from === to) return;
  if (field !== "category" && field !== "cluster") return;

  await db.blogArticle.updateMany({
    where: { [field]: from },
    data: { [field]: to },
  });
  revalidatePath("/admin/blog/taxonomy");
}

interface TaxRow {
  value: string;
  count: number;
  views: number;
}

function groupBy(articles: { category: string; cluster: string; viewCount: number }[], key: "category" | "cluster"): TaxRow[] {
  const map = new Map<string, TaxRow>();
  for (const a of articles) {
    const v = (a[key] || "").trim();
    if (!v) continue;
    const cur = map.get(v) ?? { value: v, count: 0, views: 0 };
    cur.count += 1;
    cur.views += a.viewCount;
    map.set(v, cur);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

function TaxTable({ title, sub, field, rows, untagged }: {
  title: string;
  sub: string;
  field: "category" | "cluster";
  rows: TaxRow[];
  untagged: number;
}) {
  return (
    <div className="bos-card">
      <div className="bos-card-head">
        <div>
          <div className="bos-card-title">{title}</div>
          <div className="bos-card-sub">{sub}</div>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="bos-empty">Nothing set yet. Values appear as articles use them.</div>
      ) : (
        <div className="bos-table-scroll">
          <table className="bos-table">
            <thead>
              <tr>
                <th>Value</th>
                <th style={{ textAlign: "right" }}>Articles</th>
                <th style={{ textAlign: "right" }}>Views</th>
                <th style={{ width: 220 }}>Rename</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.value}>
                  <td>
                    <Link
                      href={`/admin/blog/articles?q=${encodeURIComponent(r.value)}`}
                      className="bos-mono"
                      style={{ color: "inherit", textDecoration: "none", fontSize: 12.5, fontWeight: 600 }}
                    >
                      {r.value}
                    </Link>
                  </td>
                  <td className="bos-num" style={{ textAlign: "right" }}>{r.count}</td>
                  <td className="bos-num" style={{ textAlign: "right" }}>{r.views.toLocaleString("en")}</td>
                  <td>
                    <form action={renameValue} className="bos-row" style={{ gap: 6 }}>
                      <input type="hidden" name="field" value={field} />
                      <input type="hidden" name="from" value={r.value} />
                      <label className="sr-only" htmlFor={`rn-${field}-${r.value}`}>New name for {r.value}</label>
                      <input
                        id={`rn-${field}-${r.value}`}
                        name="to"
                        placeholder="new-name"
                        className="bos-input"
                        style={{ height: 30, fontSize: 12 }}
                      />
                      <button type="submit" className="bos-btn sm ghost">Rename</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {untagged > 0 && (
        <div className="bos-card-pad" style={{ paddingTop: 0 }}>
          <p style={{ margin: 0, fontSize: 12, color: "var(--bos-muted)" }}>
            {untagged} article{untagged === 1 ? "" : "s"} without a {field}.
          </p>
        </div>
      )}
    </div>
  );
}

export default async function TaxonomyPage() {
  const articles = await db.blogArticle.findMany({
    select: { category: true, cluster: true, viewCount: true },
  });

  const categories = groupBy(articles, "category");
  const clusters = groupBy(articles, "cluster");
  const noCategory = articles.filter((a) => !a.category.trim()).length;
  const noCluster = articles.filter((a) => !a.cluster.trim()).length;

  return (
    <>
      <div className="bos-row bos-wrap" style={{ alignItems: "flex-start" }}>
        <div className="bos-grow">
          <h1 className="bos-page-title">Categories & clusters</h1>
          <p className="bos-page-sub">
            Derived live from articles, so this list can never drift. Renaming updates every
            article that uses the old value.
          </p>
        </div>
      </div>

      <div className="bos-grid g2" style={{ marginTop: "var(--bos-pad)" }}>
        <TaxTable
          title="Categories"
          sub="Reader-facing grouping on the public blog"
          field="category"
          rows={categories}
          untagged={noCategory}
        />
        <TaxTable
          title="Clusters"
          sub="Internal-linking topic clusters (setup, optimization, monetization...)"
          field="cluster"
          rows={clusters}
          untagged={noCluster}
        />
      </div>
    </>
  );
}

