export const dynamic = "force-dynamic";

import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Calendar,
  Check,
  DollarSign,
  FileText,
  KanbanSquare,
  KeyRound,
  LayoutGrid,
  Tag,
  Ticket,
  Users,
} from "lucide-react";

import {
  getOverviewStats,
  buildTierCaption,
  buildLeadCaption,
  buildStoreCaption,
  type RevenuePoint,
} from "./_overview/overview-data";
import { getRecentActivity } from "./_overview/recent-activity";
import { RecentActivityTable } from "./_overview/RecentActivityTable";

/* ─── Helpers ────────────────────────────────────────────── */

function fmtMoney(n: number): string {
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

/* ─── KPI tile (design spec: mono eyebrow · mono number · delta + caption) ── */

interface KpiTileProps {
  label: string;
  value: string;
  Icon: React.ComponentType<{ className?: string }>;
  delta?: { text: string; dir: "up" | "down" | "flat" };
  sub?: string;
  href?: string;
}

function KpiTile({ label, value, Icon, delta, sub, href }: KpiTileProps) {
  const body = (
    <div className="crmx-kpi h-full">
      <div className="crmx-kpi-top">
        <span className="crmx-kpi-label">{label}</span>
        <span className="crmx-kpi-ic">
          <Icon className="h-[15px] w-[15px]" aria-hidden="true" />
        </span>
      </div>
      <div className="crmx-kpi-val">{value}</div>
      <div className="crmx-kpi-foot">
        {delta ? (
          <span className={`crmx-delta ${delta.dir === "up" ? "up" : delta.dir === "down" ? "down" : ""}`}>
            {delta.text}
          </span>
        ) : null}
        {sub ? <span className="crmx-kpi-sub">{sub}</span> : null}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}

/* ─── Revenue area chart (hand-built SVG, no chart lib) ───── */

function RevenueAreaChart({ series }: { series: RevenuePoint[] }) {
  if (series.length < 2) return null;
  const W = 760;
  const H = 220;
  const pad = 22;
  const values = series.map((s) => s.dollars);
  const min = Math.min(...values) * 0.92;
  const max = Math.max(...values) * 1.05;
  const range = max - min || 1;
  const n = values.length;
  const x = (i: number) => pad + (i / (n - 1)) * (W - 2 * pad);
  const y = (v: number) => H - pad - ((v - min) / range) * (H - 2 * pad);
  const pts = values.map((v, i) => ({ x: x(i), y: y(v) }));
  const line = "M" + pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" L");
  const area = `${line} L${(W - pad).toFixed(1)},${(H - pad).toFixed(1)} L${pad.toFixed(1)},${(H - pad).toFixed(1)} Z`;
  const last = pts[pts.length - 1];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="auto" style={{ display: "block" }} role="img" aria-label="Recurring revenue, last 6 months">
      <defs>
        <linearGradient id="crmx-rev" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--c-accent)" stopOpacity={0.28} />
          <stop offset="100%" stopColor="var(--c-accent)" stopOpacity={0} />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((f, i) => (
        <line
          key={i}
          x1={pad}
          x2={W - pad}
          y1={(pad + f * (H - 2 * pad)).toFixed(1)}
          y2={(pad + f * (H - 2 * pad)).toFixed(1)}
          stroke="var(--c-border)"
          strokeWidth={1}
          strokeDasharray="2 5"
        />
      ))}
      <path d={area} fill="url(#crmx-rev)" />
      <path d={line} fill="none" stroke="var(--c-accent)" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last.x} cy={last.y} r={4} fill="var(--c-accent)" stroke="var(--c-surface)" strokeWidth={2} />
      {pts.map((p, i) => (
        <text key={i} x={p.x} y={H - 4} fill="var(--c-faint)" fontSize={9.5} fontFamily="var(--font-mono, monospace)" textAnchor="middle">
          {series[i].label}
        </text>
      ))}
    </svg>
  );
}

/* ─── Manage launcher ────────────────────────────────────── */

const MANAGE = [
  { href: "/admin/clients", title: "Clients", desc: "Members, health scores and 360 profiles.", Icon: Users },
  { href: "/admin/pipeline", title: "Leads CRM", desc: "Board and table over every lead.", Icon: KanbanSquare },
  { href: "/admin/applications", title: "Applications", desc: "Review enterprise applications.", Icon: FileText },
  { href: "/admin/tickets", title: "Tickets", desc: "Resolve service delivery tickets.", Icon: Ticket },
  { href: "/admin/products", title: "Products", desc: "Plans, scripts and bundles.", Icon: Tag },
  { href: "/admin/events", title: "Events", desc: "Live sessions and workshops.", Icon: Calendar },
  { href: "/admin/access", title: "Access", desc: "Grant or revoke licenses.", Icon: KeyRound },
] as const;

/* ─── Page ───────────────────────────────────────────────── */

export default async function AdminDashboard() {
  const [stats, activity] = await Promise.all([getOverviewStats(), getRecentActivity()]);

  const tierCaption = buildTierCaption(stats.activeTiers);
  const leadCaption = buildLeadCaption(stats.openLeadStages);
  const storeCaption = buildStoreCaption(stats.storeProductKinds);

  const mrr = stats.mrrCents / 100;
  const storeRev = stats.storeRevenueCents / 100;

  // MoM delta from the real revenue series.
  const s = stats.revenueSeries;
  const prev = s.length >= 2 ? s[s.length - 2].dollars : 0;
  const curr = s.length >= 1 ? s[s.length - 1].dollars : 0;
  const momPct = prev > 0 ? Math.round(((curr - prev) / prev) * 1000) / 10 : null;
  const momUp = momPct !== null && momPct >= 0;
  const momText = momPct !== null ? `${momUp ? "+" : ""}${momPct}% MoM` : "memberships + store";

  return (
    <div className="space-y-4">
      {/* KPI grid */}
      <section aria-label="Key metrics" className="crmx-grid-4">
        <KpiTile
          label="Monthly revenue"
          value={fmtMoney(mrr)}
          Icon={DollarSign}
          delta={momPct !== null ? { text: momText, dir: momUp ? "up" : "down" } : undefined}
          sub={momPct !== null ? "vs last mo" : "memberships + store"}
        />
        <KpiTile label="Active members" value={String(stats.activeSubs)} Icon={Users} sub={tierCaption ?? "subscriptions"} />
        <KpiTile label="Open leads" value={String(stats.openLeads)} Icon={KanbanSquare} sub={leadCaption ?? "pipeline"} href="/admin/pipeline" />
        <KpiTile label="Store revenue" value={fmtMoney(storeRev)} Icon={Tag} sub={storeCaption ?? "this month"} />
        <KpiTile label="Total clients" value={String(stats.totalClients)} Icon={LayoutGrid} sub="all members" />
        <KpiTile
          label="Open tickets"
          value={String(stats.openTickets)}
          Icon={Ticket}
          delta={stats.openTickets > 0 ? { text: "needs action", dir: "down" } : undefined}
          sub={stats.openTickets > 0 ? undefined : "support"}
          href="/admin/tickets"
        />
        <KpiTile label="Leads · 7 days" value={String(stats.leads7d)} Icon={Activity} sub="new this week" />
        <KpiTile label="Leads converted" value={String(stats.leadsConverted)} Icon={Check} sub="became members" />
      </section>

      {/* Revenue chart + right rail */}
      <div className="crmx-dash-split">
        <div className="crmx-card" style={{ overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", padding: "18px 20px 4px" }}>
            <div>
              <div className="crmx-card-title">Recurring revenue</div>
              <div className="crmx-card-sub">Memberships + store · last 6 months</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div className="crmx-stat-mid" style={{ marginTop: 0 }}>{fmtMoney(mrr)}/mo</div>
              {momPct !== null ? (
                <div style={{ fontSize: 12, fontWeight: 600, fontFamily: "var(--font-mono, monospace)", color: momUp ? "var(--c-ok)" : "var(--c-crit)" }}>
                  {momText}
                </div>
              ) : null}
            </div>
          </div>
          <div style={{ padding: "8px 12px 14px" }}>
            <RevenueAreaChart series={stats.revenueSeries} />
          </div>
        </div>

        <div className="crmx-rail">
          <div className="crmx-card pad">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 12.5, color: "var(--c-muted)", fontWeight: 500 }}>Store revenue</span>
              <Link href="/admin/products" className="crmx-link-btn">View</Link>
            </div>
            <div className="crmx-stat-big">{fmtMoney(storeRev)}</div>
            <div style={{ fontSize: 11.5, color: "var(--c-muted)", marginTop: 3 }}>{storeCaption ?? "This month"}</div>
          </div>
          <div className="crmx-card pad" style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 12.5, color: "var(--c-muted)", fontWeight: 500 }}>Pipeline</span>
              <Link href="/admin/pipeline" className="crmx-link-btn">Open board</Link>
            </div>
            <div className="crmx-stat-mid">{stats.openLeads}</div>
            <div style={{ fontSize: 11.5, color: "var(--c-muted)", marginTop: 3 }}>{leadCaption ?? "Open leads in the pipeline"}</div>
          </div>
        </div>
      </div>

      {/* Recent member activity (auto-reskinned .cos-table panel) */}
      <RecentActivityTable rows={activity} />

      {/* Manage launcher */}
      <div>
        <div className="crmx-manage-label">Manage</div>
        <div className="crmx-grid-4">
          {MANAGE.map(({ href, title, desc, Icon }) => {
            const badge =
              href === "/admin/applications" && stats.pendingApplications > 0
                ? stats.pendingApplications
                : href === "/admin/tickets" && stats.openTickets > 0
                  ? stats.openTickets
                  : null;
            return (
              <Link key={href} href={href} className="crmx-manage">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span className="ic">
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  {badge !== null ? (
                    <span className="badge">{badge}</span>
                  ) : (
                    <ArrowRight className="h-4 w-4" style={{ color: "var(--c-faint)" }} aria-hidden="true" />
                  )}
                </div>
                <span className="ttl">{title}</span>
                <span className="desc">{desc}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

