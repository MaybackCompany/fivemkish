import { Users, Package, Server, Award, type LucideIcon } from "lucide-react";

// Portable proof band — mirrors the landing ProofStrip's numbers but uses the
// GLOBAL design tokens (bg-card / border-border / text-accent), so it renders
// correctly on any marketing route, not just the landing's .lv2-root scope.
// Static text (no count-up): no client JS, no reveal-on-scroll dependency.

interface Stat {
  value: string;
  label: string;
  icon: LucideIcon;
}

const STATS: Stat[] = [
  { value: "30,000+", label: "Community members", icon: Users },
  { value: "60,000+", label: "Scripts sold", icon: Package },
  { value: "2,000+", label: "Servers launched", icon: Server },
  { value: "6x", label: "Tebex Legends Awards", icon: Award },
];

interface ProofStatsBandProps {
  lead?: string;
}

export function ProofStatsBand({ lead }: ProofStatsBandProps) {
  return (
    <section aria-label="Quasar track record" className="pb-14">
      {lead ? (
        <p className="mb-5 text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {lead}
        </p>
      ) : null}
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {STATS.map((s) => {
          const Ico = s.icon;
          return (
            <div
              key={s.label}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-card p-5 text-center"
            >
              {/* dt MUST precede dd in the DOM (HTML spec; screen readers need
                  the label before the value) — order-* keeps the visual
                  icon / value / label stacking. */}
              <span className="order-1 grid h-9 w-9 place-items-center rounded-lg bg-accent/10 text-accent">
                <Ico className="h-4 w-4" strokeWidth={2} aria-hidden />
              </span>
              <dt className="order-3 text-xs text-muted-foreground">{s.label}</dt>
              <dd className="order-2 font-display text-2xl font-semibold leading-none text-foreground">{s.value}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export default ProofStatsBand;

