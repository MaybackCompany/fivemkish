import Link from "next/link";

export interface HomeV3RouteItem {
  id: "builder" | "elite" | "enterprise";
  title: string;
  body: string;
  price: string;
}

export function HomeV3Routes({
  headline,
  routes,
  compareHref,
  compareLabel,
}: {
  headline: string;
  routes: readonly HomeV3RouteItem[];
  compareHref: string;
  compareLabel: string;
}) {
  return (
    <section className="px-4 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-6xl">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          {headline}
        </h2>
        <div className="mt-9 grid gap-4 lg:grid-cols-3">
          {routes.map((route) => (
            <article key={route.id} className="flex flex-col rounded-xl border border-border bg-card p-6">
              <h3 className="font-display text-xl font-semibold text-foreground">{route.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{route.body}</p>
              <p className="mt-6 font-display text-lg font-semibold tabular-nums text-foreground">
                {route.price}
              </p>
            </article>
          ))}
        </div>
        <Link
          href={compareHref}
          className="mt-7 inline-block text-sm font-medium text-foreground underline decoration-border underline-offset-4 hover:text-accent"
        >
          {compareLabel}
        </Link>
      </div>
    </section>
  );
}

