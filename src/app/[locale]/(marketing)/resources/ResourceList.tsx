"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Server, Code, Sparkles, ArrowRight, Clock, BarChart2, LayoutGrid,
} from "lucide-react";
import type { ResourceSummary, ResourcePathValue } from "./[slug]/content";
import { localizedPath } from "@/lib/member-navigation";

type Filter = "all" | ResourcePathValue;

const PATH_META: Record<ResourcePathValue, { label: string; icon: React.ReactNode; tone: string }> = {
  server_owner: {
    label: "Server Creator",
    icon: <Server className="h-4 w-4" />,
    tone: "text-accent",
  },
  developer: {
    label: "Script Creator",
    icon: <Code className="h-4 w-4" />,
    tone: "text-info",
  },
};

const FILTER_LABELS: Record<Filter, string> = {
  all: "All guides",
  server_owner: "Server Creator",
  developer: "Script Creator",
};

interface Props {
  resources: ResourceSummary[];
  initialPath: ResourcePathValue | null;
  locale: string;
}

export function ResourceList({ resources, initialPath, locale }: Props) {
  const [filter, setFilter] = useState<Filter>(initialPath ?? "all");

  const counts = useMemo(() => {
    const c: Record<Filter, number> = {
      all: resources.length,
      server_owner: 0,
      developer: 0,
    };
    for (const r of resources) c[r.path]++;
    return c;
  }, [resources]);

  const filtered = useMemo(() => {
    if (filter === "all") return resources;
    return resources.filter((r) => r.path === filter);
  }, [resources, filter]);

  return (
    <>
      {/* Filter tabs */}
      <div role="tablist" aria-label="Filter resources by path" className="flex flex-wrap gap-2 mb-8 border-b border-border pb-4">
        <FilterButton
          active={filter === "all"}
          onClick={() => setFilter("all")}
          icon={<LayoutGrid className="h-4 w-4" />}
          label={FILTER_LABELS.all}
          count={counts.all}
        />
        {(Object.keys(PATH_META) as ResourcePathValue[]).map((p) => (
          <FilterButton
            key={p}
            active={filter === p}
            onClick={() => setFilter(p)}
            icon={<span className={PATH_META[p].tone}>{PATH_META[p].icon}</span>}
            label={FILTER_LABELS[p]}
            count={counts[p]}
            highlight={initialPath === p}
          />
        ))}
      </div>

      {/* Cards */}
      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">No guides match this filter yet. Switch to another path.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((r) => {
            const meta = PATH_META[r.path];
            const recommended = initialPath === r.path && filter === "all";
            return (
              <Link
                key={r.slug}
                href={localizedPath(locale, `/resources/${r.slug}`)}
                className="group rounded-xl border border-border bg-card p-5 transition-colors hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <span className="text-3xl shrink-0" aria-hidden="true">{r.emoji}</span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-md border border-border bg-background ${meta.tone}`}
                  >
                    {meta.icon}
                    {meta.label}
                  </span>
                </div>

                <h2 className="font-display text-lg font-semibold text-foreground mb-1.5 group-hover:text-accent transition-colors">
                  {r.title}
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed mb-4 line-clamp-3">
                  {r.intro}
                </p>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {r.duration && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {r.duration}
                      </span>
                    )}
                    {r.difficulty && (
                      <span className="inline-flex items-center gap-1">
                        <BarChart2 className="h-3 w-3" />
                        {r.difficulty}
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-accent">
                    Open guide
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>

                {recommended && (
                  <div className="mt-4 pt-3 border-t border-border inline-flex items-center gap-1.5 text-[11px] font-medium text-accent">
                    <Sparkles className="h-3 w-3" />
                    Picked for your path
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}

interface FilterButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  count: number;
  highlight?: boolean;
}

function FilterButton({ active, onClick, icon, label, count, highlight }: FilterButtonProps) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`
        relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors
        focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring
        ${active
          ? "bg-accent text-accent-foreground"
          : "border border-border bg-card text-foreground hover:border-accent/40"}
      `}
    >
      {icon}
      {label}
      <span className={`text-xs tabular-nums ${active ? "opacity-90" : "text-muted-foreground"}`}>
        {count}
      </span>
      {highlight && !active && (
        <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-accent" aria-label="Your path" />
      )}
    </button>
  );
}

