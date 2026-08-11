import type { ReactNode } from "react";

export function ExperimentKicker({ children }: { children: ReactNode }) {
  return <p className="sxo-kicker">{children}</p>;
}

export function ExperimentSection({
  id,
  kicker,
  title,
  intro,
  children,
  className = "",
}: {
  id: string;
  kicker: string;
  title: string;
  intro?: string;
  children: ReactNode;
  className?: string;
}) {
  const headingId = `${id}-title`;

  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={`sxo-section ${className}`.trim()}
    >
      <header className="sxo-section-heading">
        <ExperimentKicker>{kicker}</ExperimentKicker>
        <h2 id={headingId}>{title}</h2>
        {intro ? <p>{intro}</p> : null}
      </header>
      {children}
    </section>
  );
}

export function ExperimentBadge({
  children,
  tone = "accent",
}: {
  children: ReactNode;
  tone?: "accent" | "sample" | "neutral";
}) {
  return <span className={`sxo-badge sxo-badge-${tone}`}>{children}</span>;
}

