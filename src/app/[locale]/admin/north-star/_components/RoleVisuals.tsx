import type {
  NorthStarAudiencePreview,
  NorthStarVisualItem,
} from "@/lib/north-star-preview/audiences";

function ServerRoadmap({ items }: { items: readonly NorthStarVisualItem[] }) {
  return (
    <ol className="grid gap-3 md:grid-cols-2" aria-label="Illustrative server roadmap steps">
      {items.map((item, index) => (
        <li
          key={item.label}
          className="relative min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm"
        >
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent font-mono text-sm font-bold text-accent-foreground">
              {item.label}
            </span>
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Gate {index + 1}
            </span>
          </div>
          <p className="text-sm leading-6 text-foreground">{item.detail}</p>
        </li>
      ))}
    </ol>
  );
}

function CreatorPipeline({ items }: { items: readonly NorthStarVisualItem[] }) {
  return (
    <ol className="relative grid gap-3" aria-label="Illustrative creator release pipeline">
      {items.map((item, index) => (
        <li
          key={item.label}
          className="grid min-w-0 grid-cols-[auto_1fr] gap-4 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[3rem_minmax(7rem,0.35fr)_1fr] sm:items-center"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-muted font-mono text-xs font-bold text-muted-foreground">
            {String(index + 1).padStart(2, "0")}
          </span>
          <strong className="col-start-2 text-sm text-foreground sm:col-start-auto">
            {item.label}
          </strong>
          <p className="col-span-2 text-sm leading-6 text-muted-foreground sm:col-span-1">
            {item.detail}
          </p>
        </li>
      ))}
    </ol>
  );
}

function StoreScorecard({ items }: { items: readonly NorthStarVisualItem[] }) {
  return (
    <dl className="grid gap-3 md:grid-cols-2" aria-label="Illustrative store opportunity scorecard">
      {items.map((item) => (
        <div key={item.label} className="min-w-0 rounded-2xl border border-border bg-card p-5">
          <dt className="flex flex-wrap items-start justify-between gap-2">
            <strong className="text-sm text-foreground">{item.label}</strong>
            {item.value ? (
              <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                {item.value}
              </span>
            ) : null}
          </dt>
          <dd className="mt-3 text-sm leading-6 text-muted-foreground">{item.detail}</dd>
        </div>
      ))}
    </dl>
  );
}

export function RoleVisual({ audience }: { audience: NorthStarAudiencePreview }) {
  switch (audience.visual.kind) {
    case "server-roadmap":
      return <ServerRoadmap items={audience.visual.items} />;
    case "creator-pipeline":
      return <CreatorPipeline items={audience.visual.items} />;
    case "store-scorecard":
      return <StoreScorecard items={audience.visual.items} />;
  }
}

