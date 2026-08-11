export const dynamic = "force-dynamic";

import { revalidatePath } from "next/cache";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";

// Authors, derived live from articles. Renaming rewrites the byline across
// every article; the role field updates everywhere the same way.

async function updateAuthor(formData: FormData) {
  "use server";
  const session = await requireAdmin();
  if (!session) return;

  const from = String(formData.get("from") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const role = String(formData.get("role") ?? "").trim().slice(0, 80);
  if (!from || !name) return;

  await db.blogArticle.updateMany({
    where: { authorName: from },
    data: { authorName: name, ...(role ? { authorRole: role } : {}) },
  });
  revalidatePath("/admin/blog/authors");
}

export default async function AuthorsPage() {
  const articles = await db.blogArticle.findMany({
    select: { authorName: true, authorRole: true, status: true, viewCount: true },
  });

  const map = new Map<string, { name: string; role: string; count: number; published: number; views: number }>();
  for (const a of articles) {
    const name = a.authorName.trim();
    if (!name) continue;
    const cur = map.get(name) ?? { name, role: a.authorRole, count: 0, published: 0, views: 0 };
    cur.count += 1;
    if (a.status === "published") cur.published += 1;
    cur.views += a.viewCount;
    if (!cur.role && a.authorRole) cur.role = a.authorRole;
    map.set(name, cur);
  }
  const authors = [...map.values()].sort((a, b) => b.count - a.count);
  const unattributed = articles.filter((a) => !a.authorName.trim()).length;

  return (
    <>
      <div className="bos-row bos-wrap" style={{ alignItems: "flex-start" }}>
        <div className="bos-grow">
          <h1 className="bos-page-title">Authors</h1>
          <p className="bos-page-sub">
            Bylines across the blog. Renaming updates every article by that author; set the
            role once and it applies everywhere.
          </p>
        </div>
      </div>

      <div className="bos-card" style={{ marginTop: "var(--bos-pad)" }}>
        {authors.length === 0 ? (
          <div className="bos-empty">No authors yet. Bylines appear as articles set them.</div>
        ) : (
          <div className="bos-table-scroll">
            <table className="bos-table">
              <thead>
                <tr>
                  <th>Author</th>
                  <th style={{ textAlign: "right" }}>Articles</th>
                  <th style={{ textAlign: "right" }}>Published</th>
                  <th style={{ textAlign: "right" }}>Views</th>
                  <th style={{ width: 320 }}>Update byline</th>
                </tr>
              </thead>
              <tbody>
                {authors.map((a) => (
                  <tr key={a.name}>
                    <td>
                      <Link
                        href={`/admin/blog/articles?q=${encodeURIComponent(a.name)}`}
                        style={{ color: "inherit", textDecoration: "none" }}
                      >
                        <span style={{ display: "block", fontWeight: 600 }}>{a.name}</span>
                      </Link>
                      <span style={{ fontSize: 12, color: "var(--bos-muted)" }}>
                        {a.role || "no role set"}
                      </span>
                    </td>
                    <td className="bos-num" style={{ textAlign: "right" }}>{a.count}</td>
                    <td className="bos-num" style={{ textAlign: "right" }}>{a.published}</td>
                    <td className="bos-num" style={{ textAlign: "right" }}>{a.views.toLocaleString("en")}</td>
                    <td>
                      <form action={updateAuthor} className="bos-row" style={{ gap: 6 }}>
                        <input type="hidden" name="from" value={a.name} />
                        <label className="sr-only" htmlFor={`an-${a.name}`}>New name for {a.name}</label>
                        <input
                          id={`an-${a.name}`}
                          name="name"
                          defaultValue={a.name}
                          className="bos-input"
                          style={{ height: 30, fontSize: 12, width: 120 }}
                        />
                        <label className="sr-only" htmlFor={`ar-${a.name}`}>Role for {a.name}</label>
                        <input
                          id={`ar-${a.name}`}
                          name="role"
                          defaultValue={a.role}
                          placeholder="Role"
                          className="bos-input"
                          style={{ height: 30, fontSize: 12, width: 110 }}
                        />
                        <button type="submit" className="bos-btn sm ghost">Save</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {unattributed > 0 && (
          <div className="bos-card-pad" style={{ paddingTop: 0 }}>
            <p style={{ margin: 0, fontSize: 12, color: "var(--bos-muted)" }}>
              {unattributed} article{unattributed === 1 ? "" : "s"} without an author.
            </p>
          </div>
        )}
      </div>
    </>
  );
}

