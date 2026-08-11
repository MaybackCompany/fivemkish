export const dynamic = "force-dynamic";

import Link from "next/link";
import { FileText, Inbox, Users } from "lucide-react";
import { db } from "@/lib/db";

// Global admin search: clients, leads, blog articles in one sweep.
// Contains-match on the obvious fields; each hit links to its surface.

interface PageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function AdminSearchPage({ searchParams }: PageProps) {
  const { q: raw } = await searchParams;
  const q = (raw ?? "").trim().slice(0, 80);

  const [clients, leads, articles] = q
    ? await Promise.all([
        db.user.findMany({
          where: {
            OR: [
              { email: { contains: q } },
              { displayName: { contains: q } },
              { name: { contains: q } },
            ],
          },
          select: { id: true, email: true, displayName: true, role: true, permissionLevel: true },
          take: 10,
        }),
        db.lead.findMany({
          where: {
            OR: [{ email: { contains: q } }, { name: { contains: q } }, { message: { contains: q } }],
          },
          select: { id: true, email: true, name: true, source: true, stage: true },
          take: 10,
        }),
        db.blogArticle.findMany({
          where: { OR: [{ title: { contains: q } }, { slug: { contains: q } }] },
          select: { id: true, title: true, slug: true, status: true },
          take: 10,
        }),
      ])
    : [[], [], []];

  const total = clients.length + leads.length + articles.length;

  return (
    <div className="max-w-3xl space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold">Search</h1>
        <p className="t2 mt-1 text-sm">
          {q ? (
            <>
              {total} result{total === 1 ? "" : "s"} for <span className="font-semibold text-foreground">&ldquo;{q}&rdquo;</span>
            </>
          ) : (
            "Type in the top bar to search clients, leads, and articles."
          )}
        </p>
      </header>

      {q && total === 0 && (
        <div className="cos-empty">
          <span className="ic">
            <Inbox className="h-4 w-4" aria-hidden="true" />
          </span>
          Nothing matched. Try a shorter fragment of the email or title.
        </div>
      )}

      {clients.length > 0 && (
        <section aria-label="Clients" className="cos-panel">
          <div className="cos-panel-head">
            <Users className="h-4 w-4" aria-hidden="true" /> Clients
          </div>
          <ul role="list">
            {clients.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/clients/${c.id}`} className="cos-list-row flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">
                      {c.displayName ?? c.email ?? c.id}
                    </span>
                    {c.email && <span className="t2 block truncate text-xs">{c.email}</span>}
                  </span>
                  <span className="t2 shrink-0 font-mono text-[10px] uppercase tabular-nums">
                    {c.role === "admin" ? "admin" : `level ${c.permissionLevel}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {leads.length > 0 && (
        <section aria-label="Leads" className="cos-panel">
          <div className="cos-panel-head">
            <Inbox className="h-4 w-4" aria-hidden="true" /> Leads
          </div>
          <ul role="list">
            {leads.map((l) => (
              <li key={l.id}>
                <Link href={`/admin/pipeline?lead=${l.id}`} className="cos-list-row flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{l.name || l.email}</span>
                    <span className="t2 block truncate text-xs">{l.source}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] uppercase tabular-nums">{l.stage}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {articles.length > 0 && (
        <section aria-label="Articles" className="cos-panel">
          <div className="cos-panel-head">
            <FileText className="h-4 w-4" aria-hidden="true" /> Articles
          </div>
          <ul role="list">
            {articles.map((a) => (
              <li key={a.id}>
                <Link href={`/admin/blog/editor/${a.id}`} className="cos-list-row flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{a.title || a.slug}</span>
                    <span className="t2 block truncate font-mono text-xs">/blog/{a.slug}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] uppercase tabular-nums">{a.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

