"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { BlogArticleInput } from "@/lib/blog-qa";
import { formatViews } from "../DashboardStrip";
import type { BlogArticleRow } from "../blog-admin-data";
import { BosIcon, ScoreRing, StatusBadge, relativeTime } from "../bos-ui";

// Blog OS articles manager: the BlogAdminClient list reskinned with bos-
// primitives. Same endpoints and the same row actions (duplicate, archive,
// unpublish); editing happens in /admin/blog/editor/[id].

interface ArticleFull extends BlogArticleInput {
  id?: string;
  status: string;
  canonicalUrl: string;
  noindex: boolean;
  authorRole: string;
  reviewerRole: string;
  secondaryCta: string;
  heroImage: string;
  ogImage: string;
  videoUrl: string;
  faqJson: string;
  sourcesJson: string;
  scheduledAt: string | null;
}

const EMPTY: ArticleFull = {
  status: "draft",
  slug: "",
  title: "",
  metaTitle: "",
  metaDescription: "",
  excerpt: "",
  canonicalUrl: "",
  noindex: false,
  authorName: "",
  authorRole: "FiveM Coach",
  reviewerName: "",
  reviewerRole: "",
  category: "",
  cluster: "setup",
  pillarPath: "",
  funnelStage: "tofu",
  targetQueryTheme: "",
  primaryCta: "server-plan",
  secondaryCta: "",
  heroImage: "",
  ogImage: "",
  videoUrl: "",
  readingTime: 6,
  quickAnswer: "",
  bodyMd: "",
  checklistMd: "",
  tableMd: "",
  commonMistakesMd: "",
  quasarOpinionMd: "",
  faqJson: "[]",
  sourcesJson: "[]",
  relatedSlugsJson: "[]",
  scheduledAt: null,
};

type Tab = "all" | "published" | "scheduled" | "review" | "draft" | "archived";
type Sort = "updated" | "views" | "score";

const TABS: ReadonlyArray<readonly [Tab, string]> = [
  ["all", "All"],
  ["published", "Published"],
  ["scheduled", "Scheduled"],
  ["review", "Review"],
  ["draft", "Drafts"],
  ["archived", "Archived"],
];

const scheduledFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

export interface ArticlesViewProps {
  initialArticles: BlogArticleRow[];
  autoNew: boolean;
}

export default function ArticlesView({ initialArticles, autoNew }: ArticlesViewProps) {
  const router = useRouter();
  const [articles, setArticles] = useState<BlogArticleRow[]>(initialArticles);
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<Sort>("updated");
  const [query, setQuery] = useState("");
  const [rowBusy, setRowBusy] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const autoNewFired = useRef(false);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(t);
  }, [notice]);

  // Close the row menu on outside click or Escape.
  useEffect(() => {
    if (!menuFor) return;
    const onClick = () => setMenuFor(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuFor(null);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuFor]);

  const refresh = useCallback(async () => {
    const res = await fetch("/api/admin/blog");
    if (res.ok) setArticles(await res.json());
  }, []);

  const fetchFull = useCallback(async (id: string): Promise<ArticleFull | null> => {
    const res = await fetch(`/api/admin/blog/${id}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.article ? { ...EMPTY, ...data.article } : null;
  }, []);

  // Create a fresh draft via the existing POST endpoint, then jump to the
  // editor. Slug gets a unique placeholder so the slug rule passes.
  const createArticle = useCallback(async () => {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...EMPTY,
          title: "Untitled article",
          slug: `untitled-${Date.now().toString(36)}`,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        setError(data.error || "Could not create article");
        return;
      }
      router.push(`/admin/blog/editor/${data.id}`);
    } finally {
      setCreating(false);
    }
  }, [router]);

  useEffect(() => {
    if (!autoNew || autoNewFired.current) return;
    autoNewFired.current = true;
    // Strip ?new=1 so a refresh or back-navigation does not create again.
    window.history.replaceState(null, "", "/admin/blog/articles");
    void createArticle();
  }, [autoNew, createArticle]);

  // Row action: copy an article into a fresh draft with a deduped slug.
  const duplicate = useCallback(
    async (id: string) => {
      setRowBusy(id);
      setError(null);
      try {
        const article = await fetchFull(id);
        if (!article) {
          setError("Failed to load article");
          return;
        }
        const slugs = new Set(articles.map((a) => a.slug));
        const base = `${article.slug}-copy`;
        let slug = base;
        for (let i = 2; slugs.has(slug); i++) slug = `${base}-${i}`;
        const res = await fetch("/api/admin/blog", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...article, id: undefined, slug, status: "draft", duplicate: true }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error || "Duplicate failed");
          return;
        }
        setNotice("Duplicated");
        await refresh();
      } finally {
        setRowBusy(null);
      }
    },
    [articles, fetchFull, refresh],
  );

  // Row action: status change without opening the editor (archive/unpublish).
  const setStatusById = useCallback(
    async (id: string, status: string) => {
      setRowBusy(id);
      setError(null);
      try {
        const article = await fetchFull(id);
        if (!article) {
          setError("Failed to load article");
          return;
        }
        const res = await fetch(`/api/admin/blog/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...article, status }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(data.error || "Update failed");
          return;
        }
        setNotice(status === "archived" ? "Archived" : status === "draft" ? "Unpublished" : "Updated");
        await refresh();
      } finally {
        setRowBusy(null);
      }
    },
    [fetchFull, refresh],
  );

  const counts: Record<Tab, number> = {
    all: articles.length,
    published: articles.filter((a) => a.status === "published").length,
    scheduled: articles.filter((a) => a.status === "scheduled").length,
    review: articles.filter((a) => a.status === "review").length,
    draft: articles.filter((a) => a.status === "draft").length,
    archived: articles.filter((a) => a.status === "archived").length,
  };
  const list = articles
    .filter(
      (a) =>
        (tab === "all" || a.status === tab) &&
        (query === "" ||
          (a.title + " " + a.targetQueryTheme + " " + a.cluster)
            .toLowerCase()
            .includes(query.toLowerCase())),
    )
    .sort((a, b) =>
      sort === "views"
        ? b.viewCount - a.viewCount
        : sort === "score"
          ? b.score - a.score
          : b.updatedAt.localeCompare(a.updatedAt),
    );

  return (
    <>
      <div className="bos-row bos-wrap" style={{ alignItems: "flex-start" }}>
        <div className="bos-grow">
          <h1 className="bos-page-title">Articles</h1>
          <p className="bos-page-sub">
            {counts.published} live · {counts.scheduled} scheduled · {counts.draft} drafts ·{" "}
            {counts.review} in review
          </p>
        </div>
        <button
          type="button"
          className="bos-btn primary"
          disabled={creating}
          onClick={() => void createArticle()}
        >
          <BosIcon name="plus" size={14} />
          {creating ? "Creating draft..." : "New article"}
        </button>
      </div>

      {error && (
        <p role="alert" style={{ margin: 0, fontSize: 13, fontWeight: 500, color: "var(--bos-bad)" }}>
          {error}
        </p>
      )}

      <div className="bos-row bos-wrap">
        <div className="bos-seg">
          {TABS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              data-active={String(tab === value)}
              onClick={() => setTab(value)}
            >
              {label} {counts[value]}
            </button>
          ))}
        </div>
        <div className="bos-right bos-row" style={{ gap: 8 }}>
          <div className="bos-search">
            <BosIcon name="search" size={14} />
            <input
              className="bos-input"
              style={{ width: 260 }}
              placeholder="Search title, keyword, cluster"
              aria-label="Search articles"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            className="bos-select"
            style={{ width: 150 }}
            aria-label="Sort articles"
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
          >
            <option value="updated">Last edited</option>
            <option value="views">Most views</option>
            <option value="score">QA score</option>
          </select>
        </div>
      </div>

      <div className="bos-card">
        <div className="bos-table-scroll">
          <table className="bos-table" style={{ minWidth: 1080 }}>
            <thead>
              <tr>
                <th style={{ width: "32%" }}>Article</th>
                <th>Status</th>
                <th>QA</th>
                <th>Views</th>
                <th>Keyword</th>
                <th>Author</th>
                <th>Updated</th>
                <th style={{ width: 120 }} aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="bos-empty">
                      {articles.length === 0
                        ? "No articles yet. Create the first one."
                        : "No articles match this filter."}
                    </div>
                  </td>
                </tr>
              ) : (
                list.map((a) => (
                  <tr
                    key={a.id}
                    style={{ cursor: "pointer" }}
                    onClick={() => router.push(`/admin/blog/editor/${a.id}`)}
                  >
                    <td>
                      <div className="bos-ellipsis" style={{ fontWeight: 600, maxWidth: 340 }}>
                        {a.title || a.slug}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--bos-muted)", marginTop: 2 }}>
                        <span style={{ fontWeight: 600, color: "var(--bos-accent)" }}>
                          {a.cluster || "-"}
                        </span>
                        {" · "}
                        {a.readingTime} min read
                      </div>
                    </td>
                    <td>
                      <StatusBadge status={a.status} />
                      {a.status === "scheduled" && a.scheduledAt && (
                        <div
                          style={{ fontSize: 10.5, color: "var(--bos-muted)", marginTop: 3 }}
                          suppressHydrationWarning
                        >
                          {scheduledFmt.format(new Date(a.scheduledAt))}
                        </div>
                      )}
                    </td>
                    <td>
                      <ScoreRing value={a.score} pass={a.qaPass} />
                    </td>
                    <td className="bos-num" style={{ color: "var(--bos-muted)" }}>
                      {a.viewCount ? formatViews(a.viewCount) : "-"}
                    </td>
                    <td>
                      <span className="bos-mono" style={{ fontSize: 11.5, color: "var(--bos-ink-2)" }}>
                        {a.targetQueryTheme || "-"}
                      </span>
                    </td>
                    <td style={{ color: "var(--bos-muted)" }}>{a.authorName || "-"}</td>
                    <td
                      style={{ fontSize: 12, color: "var(--bos-muted)", whiteSpace: "nowrap" }}
                      suppressHydrationWarning
                    >
                      {relativeTime(a.updatedAt)}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div
                        className="bos-row"
                        style={{ gap: 2, justifyContent: "flex-end", position: "relative" }}
                      >
                        <Link
                          href={`/admin/blog/editor/${a.id}`}
                          className="bos-btn ghost icon sm"
                          title="Edit"
                          aria-label={`Edit ${a.title || a.slug}`}
                        >
                          <BosIcon name="pen" size={13} />
                        </Link>
                        {a.status === "published" && (
                          <a
                            href={`/blog/${a.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bos-btn ghost icon sm"
                            title="View live"
                            aria-label={`View ${a.title || a.slug} live`}
                          >
                            <BosIcon name="eye" size={13} />
                          </a>
                        )}
                        <button
                          type="button"
                          className="bos-btn ghost icon sm"
                          title="More actions"
                          aria-label={`More actions for ${a.title || a.slug}`}
                          aria-haspopup="menu"
                          aria-expanded={menuFor === a.id}
                          disabled={rowBusy === a.id}
                          onClick={() => setMenuFor(menuFor === a.id ? null : a.id)}
                        >
                          <BosIcon name="more" size={13} />
                        </button>
                        {menuFor === a.id && (
                          <div className="bos-menu" role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              className="bos-btn ghost sm"
                              disabled={rowBusy === a.id}
                              onClick={() => {
                                setMenuFor(null);
                                void duplicate(a.id);
                              }}
                            >
                              <BosIcon name="copy" size={13} />
                              Duplicate
                            </button>
                            {a.status === "published" && (
                              <button
                                type="button"
                                role="menuitem"
                                className="bos-btn ghost sm"
                                disabled={rowBusy === a.id}
                                onClick={() => {
                                  setMenuFor(null);
                                  void setStatusById(a.id, "draft");
                                }}
                              >
                                <BosIcon name="file" size={13} />
                                Unpublish
                              </button>
                            )}
                            {a.status !== "archived" && (
                              <button
                                type="button"
                                role="menuitem"
                                className="bos-btn ghost sm"
                                disabled={rowBusy === a.id}
                                onClick={() => {
                                  setMenuFor(null);
                                  void setStatusById(a.id, "archived");
                                }}
                              >
                                <BosIcon name="archive" size={13} />
                                Archive
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {notice && (
        <div className="bos-toast" role="status">
          {notice}
        </div>
      )}
    </>
  );
}

