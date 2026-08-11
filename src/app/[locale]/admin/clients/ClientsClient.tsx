"use client";

import { useCallback, useEffect, useState } from "react";
import { Users } from "lucide-react";
import { HealthBadge } from "@/components/admin/HealthBadge";
import { PageHeader, Pager } from "../_ui/ui";
import { CrmList, type CrmRow } from "../_ui/CrmList";
import { planColor } from "../_ui/cells";

/* ─── Types ──────────────────────────────────────────────── */

interface ClientSub {
  status: string;
  interval: string;
  cancelAtPeriodEnd: boolean;
  tier: { name: string; slug: string };
}

interface ClientRow {
  id: string;
  displayName: string;
  username: string;
  email: string | null;
  avatar: string | null;
  selectedPath: string | null;
  lastActiveAt: string | null;
  healthScore: number | null;
  createdAt: string;
  subscription: ClientSub | null;
  ltv: number;
}

interface ClientsResponse {
  clients: ClientRow[];
  total: number;
  page: number;
  totalPages: number;
}

/* ─── Constants ──────────────────────────────────────────── */

// Legacy "entrepreneur" rows render as "Script Creator". Never persisted going forward.
const PATH_LABELS: Record<string, string> = {
  server_owner: "Server Creator",
  developer: "Script Creator",
  entrepreneur: "Script Creator",
};

const TIER_TABS = [
  { key: "", label: "All" },
  { key: "pro", label: "Builder" },
  { key: "elite", label: "Elite" },
  { key: "enterprise", label: "Enterprise" },
  { key: "archive", label: "Archive" },
];

const PATH_OPTIONS = [
  { value: "", label: "All Paths" },
  { value: "server_owner", label: "Server Creator" },
  { value: "developer", label: "Script Creator" },
];

const HEALTH_OPTIONS = [
  { value: "", label: "All Health" },
  { value: "healthy", label: "Healthy (60+)" },
  { value: "warning", label: "Warning (30-59)" },
  { value: "at_risk", label: "At Risk (<30)" },
];

const SORT_OPTIONS = [
  { value: "recent", label: "Newest" },
  { value: "name", label: "Name A-Z" },
  { value: "health", label: "Health (Low to High)" },
  { value: "ltv", label: "LTV (High to Low)" },
];

const COLUMNS = [
  { key: "client", label: "Customer", w: "2.4fr" },
  { key: "path", label: "Path", w: "1.2fr" },
  { key: "tier", label: "Tier", w: "1.1fr" },
  { key: "health", label: "Health", w: "1fr" },
  { key: "rev", label: "Revenue", w: "0.9fr", align: "right" as const },
  { key: "active", label: "Last active", w: "1fr", align: "right" as const },
  { key: "chev", label: "", w: "30px" },
];

/* ─── Helpers ────────────────────────────────────────────── */

function formatRelativeDate(dateStr: string | null): string {
  if (!dateStr) return "Never";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays}d ago`;
  return `${Math.floor(diffDays / 30)}mo ago`;
}

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(0)}`;
}

function initialOf(name: string): string {
  return name.charAt(0).toUpperCase();
}

/* ─── Component ──────────────────────────────────────────── */

export default function ClientsPage() {
  const [data, setData] = useState<ClientsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [tier, setTier] = useState("");
  const [path, setPath] = useState("");
  const [health, setHealth] = useState("");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);

  const fetchClients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (tier) params.set("tier", tier);
      if (path) params.set("path", path);
      if (health) params.set("health", health);
      if (sort) params.set("sort", sort);
      params.set("page", String(page));
      params.set("limit", "25");

      const res = await fetch(`/api/admin/clients?${params}`);
      if (res.ok) {
        setData(await res.json());
      } else {
        setError("Failed to load clients. Please try again.");
      }
    } catch {
      setError("Failed to load clients. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [search, tier, path, health, sort, page]);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  // Debounced search
  const [searchInput, setSearchInput] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const rows: CrmRow[] = (data?.clients ?? []).map((c) => {
    const tierCell = c.subscription
      ? {
          k: "node" as const,
          node: (
            <span className="crmx-cell-text strong" style={{ color: planColor(c.subscription.tier.name) }}>
              {c.subscription.tier.name}
              {c.subscription.cancelAtPeriodEnd ? (
                <span style={{ color: "var(--c-crit)", fontWeight: 500, marginLeft: 6, fontSize: 11 }}>· canceling</span>
              ) : null}
            </span>
          ),
        }
      : { k: "text" as const, text: "Free" };

    return {
      id: c.id,
      href: `/admin/clients/${c.id}`,
      cells: [
        { k: "entity", img: c.avatar, init: initialOf(c.displayName), name: c.displayName, sub: c.email ?? c.username },
        { k: "text", text: c.selectedPath ? PATH_LABELS[c.selectedPath] ?? c.selectedPath : "—" },
        tierCell,
        { k: "node", node: <HealthBadge score={c.healthScore} /> },
        { k: "value", align: "right", text: c.ltv > 0 ? formatCents(c.ltv) : "—" },
        { k: "mono", text: formatRelativeDate(c.lastActiveAt), color: "var(--c-muted)" },
        { k: "chevron" },
      ],
    };
  });

  const select = (value: string, onChange: (v: string) => void, options: { value: string; label: string }[], label: string) => (
    <select
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
        setPage(1);
      }}
      className="cos-select"
      aria-label={label}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        icon={<Users className="h-[18px] w-[18px]" aria-hidden="true" />}
        title="Clients"
        sub={data ? `${data.total} total members` : "Members, health scores and 360 profiles"}
      />

      {error && !data ? (
        <div className="crmx-panel">
          <div className="crmx-lempty">
            <p style={{ color: "var(--c-crit)" }}>{error}</p>
            <button type="button" className="cos-btn xs" style={{ marginTop: 12 }} onClick={() => fetchClients()}>
              Retry
            </button>
          </div>
        </div>
      ) : (
        <CrmList
          toolbarLeft={
            <>
              {select(path, setPath, PATH_OPTIONS, "Filter by path")}
              {select(health, setHealth, HEALTH_OPTIONS, "Filter by health")}
              {select(sort, setSort, SORT_OPTIONS, "Sort clients")}
            </>
          }
          tabs={TIER_TABS}
          activeTab={tier}
          onTab={(k) => {
            setTier(k);
            setPage(1);
          }}
          search={{ value: searchInput, onChange: setSearchInput, placeholder: "Filter by name or server…" }}
          columns={COLUMNS}
          rows={rows}
          minWidth={860}
          empty={loading && !data ? "Loading clients…" : "No clients found."}
          footer={
            data && data.totalPages > 1 ? (
              <Pager
                text={`Page ${data.page} of ${data.totalPages} · ${data.total} clients`}
                page={page}
                totalPages={data.totalPages}
                onPrev={() => setPage((p) => Math.max(1, p - 1))}
                onNext={() => setPage((p) => Math.min(data.totalPages, p + 1))}
              />
            ) : data ? (
              <div className="crmx-lfoot">
                <span className="count">{data.total} clients</span>
              </div>
            ) : undefined
          }
        />
      )}
    </div>
  );
}

