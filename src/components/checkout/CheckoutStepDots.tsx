// 3-dot checkout progress, styled like the landing stepper: mono eyebrow
// labels with an accent active dot. Pure presentational, no state.

const STEPS = ["Account", "Plan", "Pay"] as const;

export type CheckoutStepLabel = (typeof STEPS)[number];

export interface CheckoutStepDotsProps {
  current: CheckoutStepLabel;
  className?: string;
}

export function CheckoutStepDots({ current, className = "" }: CheckoutStepDotsProps) {
  const currentIndex = STEPS.indexOf(current);
  return (
    <ol
      className={`co-eyebrow flex list-none items-center justify-center gap-5 ${className}`}
      aria-label="Checkout progress"
    >
      {STEPS.map((step, i) => {
        const isCurrent = i === currentIndex;
        const isDone = i < currentIndex;
        return (
          <li
            key={step}
            aria-current={isCurrent ? "step" : undefined}
            className="flex items-center gap-2"
          >
            <span
              aria-hidden="true"
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                isCurrent
                  ? "bg-accent"
                  : isDone
                    ? "bg-accent/40"
                    : "bg-muted-foreground/30"
              }`}
            />
            <span className={isCurrent ? "text-foreground" : undefined}>{step}</span>
          </li>
        );
      })}
    </ol>
  );
}

