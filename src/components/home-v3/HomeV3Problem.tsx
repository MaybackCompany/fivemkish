export function HomeV3Problem({
  headline,
  symptoms,
  bridge,
}: {
  headline: string;
  symptoms: readonly string[];
  bridge: string;
}) {
  return (
    <section className="px-4 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-4xl">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          {headline}
        </h2>
        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {symptoms.map((symptom, index) => (
            <article key={symptom} className="rounded-xl border border-border bg-card p-5">
              <span className="text-xs font-semibold tabular-nums text-accent">0{index + 1}</span>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{symptom}</p>
            </article>
          ))}
        </div>
        <p className="mt-8 max-w-3xl text-base leading-7 text-foreground">{bridge}</p>
      </div>
    </section>
  );
}

