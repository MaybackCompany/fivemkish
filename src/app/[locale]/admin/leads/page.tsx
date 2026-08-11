export const dynamic = "force-dynamic";

import Link from "next/link";
import { Inbox, ChevronLeft, ChevronRight, Search } from "lucide-react";

import { db } from "@/lib/db";
import CrmTabs from "../pipeline/CrmTabs";
import { PageHeader } from "../_ui/ui";
import { CrmList, type CrmRow, type CrmColumn, type CrmStat } from "../_ui/CrmList";
import LeadsCsvExport, { type LeadCsvRow } from "./LeadsCsvExport";

const PAGE_SIZE = 25;
const EXPORT_LIMIT = 5000;

const SOURCES = [
  { value: "", label: "All sources" },
  { value: "footer_form", label: "Form / FAQ" },
  { value: "exit_intent", label: "Exit intent" },
  { value: "time_popup", label: "Time popup" },
  { value: "blog_newsletter", label: "Blog newsletter" },
  { value: "lead_magnet", label: "Lead magnet" },
  { value: "quiz", label: "Checkup quiz" },
  { value: "audit", label: "Audit" },
  { value: "checkout_lead", label: "Checkout" },
] as const;

const COLUMNS: CrmColumn[] = [
  { key: "email", label: "Email", w: "1.8fr" },
  { key: "source", label: "Source", w: "1fr" },
  { key: "detail", label: "Detail", w: "2.4fr" },
  { key: "article", label: "Article", w: "1fr" },
  { key: "emails", label: "Emails", w: "0.7fr", align: "right" },
  { key: "status", label: "Status", w: "0.9fr" },
  { key: "captured", label: "Captured", w: "1.1fr", align: "right" },
];

type ParsedMagnet =
  | { kind: "faq"; question: string; whatsapp: string | null }
  | { kind: "mystery"; detail: string }
  | { kind: "other"; detail: string };

/** Lead magnets encode their payload in a `prefix:...` string. Decode for display. */
function parseLeadMagnet(magnet: string): ParsedMagnet {
  if (magnet.startsWith("faq-question:")) {
    const rest = magnet.slice("faq-question:".length);
    const firstColon = rest.indexOf(":");
    const waRaw = firstColon === -1 ? rest : rest.slice(0, firstColon);
    const question = firstColon === -1 ? "" : rest.slice(firstColon + 1);
    const whatsapp = waRaw && waRaw !== "no-whatsapp" ? waRaw : null;
    return { kind: "faq", question: question.trim(), whatsapp };
  }
  if (magnet.startsWith("mystery:")) {
    return { kind: "mystery", detail: magnet.slice("mystery:".length) };
  }
  return { kind: "other", detail: magnet };
}

const dateFmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

interface PageProps {
  searchParams: Promise<{ source?: string; q?: string; page?: string }>;
}

export default async function AdminLeadsPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const source = SOURCES.some((s) => s.value === sp.source) ? (sp.source ?? "") : "";
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);
  const skip = (page - 1) * PAGE_SIZE;

  const where = {
    ...(source ? { source } : {}),
    ...(q ? { email: { contains: q } } : {}),
  };

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [leads, total, faqCount, convertedCount, weekCount, exportLeads] = await Promise.all([
    db.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip,
      include: { _count: { select: { emails: true } } },
    }),
    db.lead.count({ where }),
    db.lead.count({ where: { leadMagnet: { startsWith: "faq-question:" } } }),
    db.lead.count({ where: { convertedToUser: true } }),
    db.lead.count({ where: { createdAt: { gte: weekAgo } } }),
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
    name: l.name ?? "",
    phone: l.phone ?? "",
    message: l.message ?? "",
    source: l.source,
    leadMagnet: l.leadMagnet,
    articleSlug: l.articleSlug ?? "",
    discordUsername: l.discordUsername ?? "",
    converted: l.convertedToUser,
    emailsSent: l._count.emails,
    createdAt: l.createdAt.toISOString(),
  }));

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const buildHref = (next: number) => {
    const params = new URLSearchParams();
    if (source) params.set("source", source);
    if (q) params.set("q", q);
    if (next > 1) params.set("page", String(next));
    const qs = params.toString();
    return `/admin/leads${qs ? `?${qs}` : ""}`;
  };

  const sourceHref = (value: string) => {
    const params = new URLSearchParams();
    if (value) params.set("source", value);
    if (q) params.set("q", q);
    const qs = params.toString();
    return `/admin/leads${qs ? `?${qs}` : ""}`;
  };

  const stats: CrmStat[] = [
    { label: "Total leads", value: String(total) },
    { label: "FAQ questions", value: String(faqCount) },
    { label: "Converted", value: String(convertedCount), tag: convertedCount > 0 ? "won" : undefined, tone: "ok" },
    { label: "Last 7 days", value: String(weekCount) },
  ];

  const rows: CrmRow[] = leads.map((lead) => {
    const parsed = parseLeadMagnet(lead.leadMagnet);
    const contactSub = [lead.name, lead.phone].filter(Boolean).join(" · ");

    const detail = lead.message ? (
      <div style={{ minWidth: 0 }}>
        <p className="crmx-cell-text" style={{ whiteSpace: "normal", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }} title={lead.message}>
          {lead.message}
        </p>
        {lead.metaJson !== "{}" ? (
          <p className="crmx-cell-sub" title={lead.metaJson}>
            {lead.metaJson}
          </p>
        ) : null}
      </div>
    ) : parsed.kind === "faq" ? (
      <div style={{ minWidth: 0 }}>
        <span className="crmx-pill accent">FAQ question</span>
        {parsed.question ? (
          <p className="crmx-cell-text" style={{ whiteSpace: "normal", marginTop: 4 }}>{parsed.question}</p>
        ) : (
          <p className="crmx-cell-sub" style={{ marginTop: 4 }}>(no message)</p>
        )}
        {parsed.whatsapp ? <p className="crmx-cell-sub">WhatsApp: {parsed.whatsapp}</p> : null}
      </div>
    ) : parsed.kind === "mystery" ? (
      <span className="crmx-cell-text" style={{ whiteSpace: "normal" }}>Mystery offer · {parsed.detail}</span>
    ) : lead.metaJson !== "{}" ? (
      <span className="crmx-cell-sub" title={lead.metaJson}>{lead.metaJson}</span>
    ) : (
      <span className="crmx-cell-text">{parsed.detail || "—"}</span>
    );

    return {
      id: lead.id,
      href: `/admin/pipeline?lead=${lead.id}`,
      cells: [
        { k: "entity", name: lead.email, sub: contactSub || undefined },
        { k: "badge", text: lead.source },
        { k: "node", node: detail },
        { k: "mono", text: lead.articleSlug ?? "—", color: "var(--c-muted)" },
        { k: "value", align: "right", text: String(lead._count.emails) },
        { k: "status", label: lead.convertedToUser ? "Converted" : "New", tone: lead.convertedToUser ? "ok" : "accent" },
        { k: "mono", text: dateFmt.format(lead.createdAt), color: "var(--c-muted)" },
      ],
    };
  });

  return (
    <div className="flex flex-col gap-5">
      <CrmTabs active="table" />

      <PageHeader
        icon={<Inbox className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Leads"
        sub={`${total} captured · table view`}
      />

      <CrmList
        stats={stats}
        toolbarLeft={
          <div className="flex flex-wrap gap-1.5">
            {SOURCES.map((s) => {
              const active = s.value === source;
              return (
                <Link
                  key={s.value || "all"}
                  href={sourceHref(s.value)}
                  className={`crmx-chip${active ? " selected" : ""}`}
                  aria-current={active ? "true" : undefined}
                >
                  {s.label}
                </Link>
              );
            })}
          </div>
        }
        toolbarRight={
          <div className="flex flex-wrap items-center gap-3">
            <form method="get" className="relative">
              {source ? <input type="hidden" name="source" value={source} /> : null}
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-mute)]" aria-hidden="true" />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search by email"
                aria-label="Search leads by email"
                className="cos-input w-56 pl-8"
              />
            </form>
            <LeadsCsvExport rows={csvRows} />
          </div>
        }
        columns={COLUMNS}
        rows={rows}
        minWidth={920}
        empty="No leads match these filters yet."
        footer={
          <div className="crmx-lfoot">
            <span className="count">
              {total === 0 ? "0" : `${skip + 1}-${Math.min(skip + PAGE_SIZE, total)}`} of {total}
            </span>
            <div className="crmx-pager">
              {page > 1 ? (
                <Link href={buildHref(page - 1)} className="crmx-pager-btn" aria-label="Previous page">
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : (
                <span className="crmx-pager-btn" aria-disabled="true" style={{ opacity: 0.6, cursor: "not-allowed" }}>
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
              {page < totalPages ? (
                <Link href={buildHref(page + 1)} className="crmx-pager-btn" aria-label="Next page">
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ) : (
                <span className="crmx-pager-btn" aria-disabled="true" style={{ opacity: 0.6, cursor: "not-allowed" }}>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </div>
          </div>
        }
      />
    </div>
  );
}

