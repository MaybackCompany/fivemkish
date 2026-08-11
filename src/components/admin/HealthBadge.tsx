interface HealthBadgeProps {
  score: number | null;
  size?: "sm" | "md";
}

export function HealthBadge({ score, size = "sm" }: HealthBadgeProps) {
  if (score === null || score === undefined) {
    return (
      <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-2xs font-medium text-muted-foreground">
        -
      </span>
    );
  }

  const label =
    score >= 60 ? "Healthy" : score >= 30 ? "Warning" : "At Risk";
  const colorClasses =
    score >= 60
      ? "bg-success/10 text-success"
      : score >= 30
        ? "bg-warning/10 text-warning"
        : "bg-destructive/10 text-destructive";

  const sizeClasses =
    size === "md"
      ? "px-2.5 py-1 text-xs"
      : "px-2 py-0.5 text-2xs";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ${colorClasses} ${sizeClasses}`}
    >
      <span
        className={`inline-block rounded-full ${
          score >= 60
            ? "bg-success"
            : score >= 30
              ? "bg-warning"
              : "bg-destructive"
        }`}
        style={{ width: size === "md" ? 7 : 6, height: size === "md" ? 7 : 6 }}
        aria-hidden="true"
      />
      {score} · {label}
    </span>
  );
}

