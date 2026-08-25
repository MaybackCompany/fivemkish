"use client";

import { useMemo, useRef, useState } from "react";
import { MemberShell } from "@/components/account/MemberShell";
import { ToolIcon } from "@/components/tools/ToolIcon";
import {
  TOOL_AUDIENCE_META,
  type PublicTool,
  type ToolAudience,
} from "@/lib/tools-config";
import { TOOL_CATEGORIES } from "@/lib/tools-registry";
import { ToolEntryCard } from "./ToolEntryCard";

interface ToolsClientProps {
  locale: string;
  tools: PublicTool[];
  /** Viewer-persona audience, pre-selected on first render. */
  defaultAudience: ToolAudience;
}

interface CategoryGroup {
  category: string;
  tools: PublicTool[];
}

function groupByCategory(tools: PublicTool[]): CategoryGroup[] {
  const order: string[] = [];
  const map = new Map<string, PublicTool[]>();
  for (const tool of tools) {
    const key = tool.category || "More";
    if (!map.has(key)) {
      map.set(key, []);
      order.push(key);
    }
    map.get(key)!.push(tool);
  }
  const categoryOrder = new Map<string, number>(
    TOOL_CATEGORIES.map((category, index) => [category, index]),
  );
  order.sort(
    (a, b) =>
      (categoryOrder.get(a) ?? Number.MAX_SAFE_INTEGER) -
      (categoryOrder.get(b) ?? Number.MAX_SAFE_INTEGER),
  );
  return order.map((category) => ({ category, tools: map.get(category)! }));
}

export function ToolsClient({
  locale,
  tools,
  defaultAudience,
}: ToolsClientProps) {
  const [active, setActive] = useState<ToolAudience>(defaultAudience);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const tool of tools) c[tool.audience] = (c[tool.audience] ?? 0) + 1;
    return c;
  }, [tools]);

  const activeTools = useMemo(
    () => tools.filter((t) => t.audience === active),
    [tools, active],
  );
  const groups = useMemo(() => groupByCategory(activeTools), [activeTools]);
  const activeMeta = TOOL_AUDIENCE_META.find((m) => m.id === active)!;

  // The whole registry is empty (e.g. migration not yet applied). Show one
  // tasteful empty state instead of four empty tabs.
  const registryEmpty = tools.length === 0;

  // Roving arrow-key navigation across the tablist.
  function onTabKeyDown(e: React.KeyboardEvent, index: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const dir = e.key === "ArrowRight" ? 1 : -1;
    const next =
      (index + dir + TOOL_AUDIENCE_META.length) % TOOL_AUDIENCE_META.length;
    const nextId = TOOL_AUDIENCE_META[next].id;
    setActive(nextId);
    tabRefs.current[nextId]?.focus();
  }

  return (
    <MemberShell>
      <main id="main-content" className="mx-auto max-w-[1192px] px-4 py-5 sm:px-6">
        <div className="flex flex-col gap-2 pb-6 pt-6 sm:pt-9">
          <span className="text-[11px] font-mono font-medium uppercase tracking-wide text-muted-foreground">
            Toolkit
          </span>
          <h1 className="font-display text-3xl font-semibold leading-tight tracking-[-0.025em] text-foreground">
            FiveM builder toolkit
          </h1>
          <p className="max-w-[60ch] text-pretty text-[15px] leading-relaxed text-muted-foreground">
            A curated directory for building, hosting, monetizing, and securing
            a FiveM server.
          </p>
        </div>

        {registryEmpty ? (
          <EmptyRegistry />
        ) : (
          <>
            {/* Audience tabs */}
            <div
              role="tablist"
              aria-label="Tool audience"
              className="flex flex-wrap gap-2 border-b border-border pb-3"
            >
              {TOOL_AUDIENCE_META.map((meta, index) => {
                const isActive = meta.id === active;
                return (
                  <button
                    key={meta.id}
                    ref={(el) => {
                      tabRefs.current[meta.id] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`tools-tab-${meta.id}`}
                    aria-selected={isActive}
                    aria-controls={`tools-panel-${meta.id}`}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => setActive(meta.id)}
                    onKeyDown={(e) => onTabKeyDown(e, index)}
                    className={`inline-flex items-center gap-2 rounded-[var(--r-ctl)] border px-3.5 py-2 text-[13px] font-medium transition-[color,background-color,border-color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isActive
                        ? "border-accent/40 bg-[var(--accent-tint)] text-foreground"
                        : "border-border bg-[var(--surface)] text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <ToolIcon
                      iconKey={meta.iconKey}
                      className={`h-4 w-4 ${isActive ? "text-accent" : ""}`}
                    />
                    {meta.label}
                    <span className="rounded-full bg-muted px-1.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                      {counts[meta.id] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>

            <section
              role="tabpanel"
              id={`tools-panel-${active}`}
              aria-labelledby={`tools-tab-${active}`}
              className="pt-6"
            >
              <p className="mb-6 text-[14px] leading-relaxed text-muted-foreground">
                {activeMeta.blurb}
              </p>

              {groups.length === 0 ? (
                <div className="rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-8 text-center">
                  <p className="text-[15px] text-muted-foreground">
                    No {activeMeta.label.toLowerCase()} tools yet. Check another
                    tab, or come back soon.
                  </p>
                </div>
              ) : (
                <div className="space-y-8">
                  {groups.map((group) => (
                    <div key={group.category} className="flex flex-col gap-4">
                      <h2 className="text-[11px] font-mono font-medium uppercase tracking-wide text-muted-foreground">
                        {group.category}
                      </h2>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {group.tools.map((tool) => (
                          <ToolEntryCard
                            key={tool.id}
                            tool={tool}
                            locale={locale}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </MemberShell>
  );
}

// Shown when the Tool registry has zero published rows (migration pending or a
// fresh environment). Calm, on-brand, never a crash.
function EmptyRegistry() {
  return (
    <div className="mt-2 rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-8 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-[var(--r-ctl)] border border-border bg-muted text-muted-foreground">
        <ToolIcon iconKey="Wrench" className="h-5 w-5" />
      </span>
      <h2 className="mt-4 font-display text-lg font-semibold text-foreground">
        The toolkit is being stocked
      </h2>
      <p className="mx-auto mt-2 max-w-[42ch] text-[14px] leading-relaxed text-muted-foreground">
        Curated tools and reference links will appear here after the registry is
        seeded. Check back shortly.
      </p>
    </div>
  );
}
