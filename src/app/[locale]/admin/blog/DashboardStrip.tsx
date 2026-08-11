// Blog OS dashboard strip: real stat cards + a needs-attention list computed
// server-side in page.tsx. No trends, no invented percentages.

export interface AttentionItem {
  id: string;
  title: string;
  reason: string;
}

/** One bucket of the 12-month leads trend (real Lead rows, no invented data). */
export interface MonthPoint {
  label: string;
  count: number;
}

export interface BlogStats {
  published: number;
  drafts: number;
  review: number;
  scheduled: number;
  totalViews: number;
  blogLeads30d: number;
  avgScore: number;
  needsAttention: AttentionItem[];
  leadsByMonth: MonthPoint[];
}

interface DashboardStripProps {
  stats: BlogStats;
  onOpen: (id: string) => void;
}

export function formatViews(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "m";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-2xl font-bold tabular-nums text-foreground">{value}</p>
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default function DashboardStrip({ stats, onOpen }: DashboardStripProps) {
  return (
    <div className="mb-6 space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        <StatCard label="Published" value={String(stats.published)} />
        <StatCard label="Drafts" value={String(stats.drafts)} />
        <StatCard label="In review" value={String(stats.review)} />
        <StatCard label="Scheduled" value={String(stats.scheduled)} />
        <StatCard label="Total views" value={formatViews(stats.totalViews)} />
        <StatCard label="Blog leads" value={String(stats.blogLeads30d)} hint="last 30 days" />
        <StatCard label="Avg QA score" value={`${stats.avgScore}`} hint="of 100" />
      </div>

      {stats.needsAttention.length > 0 && (
        <div className="rounded-xl border border-warning/40 bg-warning/5 p-4">
          <h2 className="text-sm font-bold text-foreground">
            Needs attention{" "}
            <span className="font-semibold text-warning">{stats.needsAttention.length}</span>
          </h2>
          <ul className="mt-2 divide-y divide-border/60">
            {stats.needsAttention.map((item) => (
              <li key={item.id + item.reason}>
                <button
                  type="button"
                  onClick={() => onOpen(item.id)}
                  className="flex w-full items-baseline justify-between gap-3 py-2 text-left hover:bg-warning/10"
                >
                  <span className="min-w-0 truncate text-sm font-medium text-foreground">{item.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{item.reason}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

