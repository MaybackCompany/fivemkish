import Link from "next/link";

export interface HomeV3ProofItem {
  value: string;
  label: string;
  href: string;
  ariaLabel: string;
  external?: boolean;
}

export function HomeV3Proof({ kicker, items }: { kicker: string; items: readonly HomeV3ProofItem[] }) {
  return (
    <section className="border-y border-border bg-secondary/50 px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {kicker}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border lg:grid-cols-4">
          {items.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              aria-label={item.ariaLabel}
              target={item.external ? "_blank" : undefined}
              rel={item.external ? "noreferrer" : undefined}
              className="bg-card px-5 py-6 transition-colors hover:bg-secondary"
            >
              <span className="block font-display text-2xl font-semibold tabular-nums text-foreground">
                {item.value}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

