import type { ReactNode } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { CrmCell, type CellSpec, type Tone } from "./cells";

export interface CrmColumn {
  key: string;
  label: string;
  /** CSS grid track, e.g. "2fr", "1.4fr", "30px". */
  w: string;
  align?: "left" | "right";
}

export interface CrmStat {
  label: string;
  value: string;
  tag?: string;
  tone?: Tone;
}

export interface CrmTab {
  key: string;
  label: string;
  count?: number;
}

export interface CrmRow {
  id: string;
  href?: string;
  onClick?: () => void;
  cells: CellSpec[];
  selected?: boolean;
}

export interface CrmListProps {
  stats?: CrmStat[];
  toolbarLeft?: ReactNode;
  toolbarRight?: ReactNode;
  tabs?: CrmTab[];
  activeTab?: string;
  onTab?: (key: string) => void;
  search?: { value: string; onChange: (v: string) => void; placeholder?: string };
  /** Replaces the right side of the panel head (used instead of `search`). */
  headRight?: ReactNode;
  columns: CrmColumn[];
  rows: CrmRow[];
  empty?: ReactNode;
  footer?: ReactNode;
  minWidth?: number;
}

const TONE_TAG: Record<Tone, string> = {
  default: "",
  accent: "accent",
  ok: "ok",
  warn: "warn",
  crit: "crit",
};

export function CrmList({
  stats,
  toolbarLeft,
  toolbarRight,
  tabs,
  activeTab,
  onTab,
  search,
  headRight,
  columns,
  rows,
  empty,
  footer,
  minWidth = 720,
}: CrmListProps) {
  const grid = columns.map((c) => c.w).join(" ");
  const hasHead = Boolean(tabs?.length || search || headRight);

  return (
    <div>
      {stats && stats.length > 0 ? (
        <div className="crmx-stats">
          {stats.map((s) => (
            <div key={s.label} className="crmx-stat">
              <div className="crmx-stat-label">{s.label}</div>
              <div className="crmx-stat-row">
                <span className="crmx-stat-val">{s.value}</span>
                {s.tag ? <span className={`crmx-pill ${s.tone ? TONE_TAG[s.tone] : ""}`}>{s.tag}</span> : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {(toolbarLeft || toolbarRight) && (
        <div className="crmx-toolbar">
          {toolbarLeft}
          <span className="spacer" />
          {toolbarRight}
        </div>
      )}

      <div className="crmx-panel">
        {hasHead && (
          <div className="crmx-panel-head">
            {tabs && tabs.length > 0 ? (
              <div className="crmx-tabs" role="tablist">
                {tabs.map((t) => {
                  const on = t.key === activeTab;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      className={`crmx-tab ${on ? "active" : ""}`}
                      onClick={() => onTab?.(t.key)}
                    >
                      {t.label}
                      {t.count != null ? <span className="crmx-tab-count">{t.count}</span> : null}
                    </button>
                  );
                })}
              </div>
            ) : null}
            <span style={{ flex: 1 }} />
            {headRight ??
              (search ? (
                <div className="crmx-isearch">
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <input
                    value={search.value}
                    onChange={(e) => search.onChange(e.target.value)}
                    placeholder={search.placeholder ?? "Search…"}
                    aria-label={search.placeholder ?? "Search"}
                  />
                </div>
              ) : null)}
          </div>
        )}

        <div className="crmx-ltable">
          <div className="inner" style={{ minWidth }}>
            <div className="crmx-lhead" style={{ gridTemplateColumns: grid }}>
              {columns.map((c) => (
                <span key={c.key} className="th" style={c.align === "right" ? { textAlign: "right" } : undefined}>
                  {c.label}
                </span>
              ))}
            </div>

            {rows.length === 0 ? (
              <div className="crmx-lempty">{empty ?? "Nothing matches this filter."}</div>
            ) : (
              rows.map((row) => {
                const inner = columns.map((c, i) => <CrmCell key={c.key} cell={row.cells[i]} />);
                const style = { gridTemplateColumns: grid } as const;
                if (row.href) {
                  return (
                    <Link key={row.id} href={row.href} className={`crmx-lrow ${row.selected ? "selected" : ""}`} style={style}>
                      {inner}
                    </Link>
                  );
                }
                if (row.onClick) {
                  return (
                    <button key={row.id} type="button" onClick={row.onClick} className={`crmx-lrow ${row.selected ? "selected" : ""}`} style={style}>
                      {inner}
                    </button>
                  );
                }
                return (
                  <div key={row.id} className="crmx-lrow static" style={style}>
                    {inner}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {footer}
      </div>
    </div>
  );
}

