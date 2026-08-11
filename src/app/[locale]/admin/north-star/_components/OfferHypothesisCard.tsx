import {
  NORTH_STAR_AI_ENTITLEMENT_HYPOTHESES,
  type NorthStarOfferHypothesis,
} from "@/lib/north-star-preview/config";
import { HypothesisBadge } from "./PreviewChrome";

export function OfferHypothesisCard({
  offer,
  status,
  showAi = false,
}: {
  offer: NorthStarOfferHypothesis;
  status: "recommended" | "alternative";
  showAi?: boolean;
}) {
  const ai = showAi
    ? NORTH_STAR_AI_ENTITLEMENT_HYPOTHESES.find(({ offerId }) => offerId === offer.id)
    : undefined;
  const recommended = status === "recommended";

  return (
    <article
      className={`min-w-0 rounded-2xl border p-5 ${
        recommended ? "border-accent bg-accent/5 shadow-sm" : "border-border bg-card"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <HypothesisBadge>{offer.price.label}</HypothesisBadge>
        {recommended ? (
          <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground">
            Proposed fit
          </span>
        ) : (
          <span className="text-xs font-semibold text-muted-foreground">
            Alternative hypothesis
          </span>
        )}
      </div>

      <h3 className="mt-4 text-xl font-semibold tracking-tight text-foreground">
        {offer.name}
      </h3>
      <p className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-foreground">
        {offer.price.display}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{offer.price.cadence}</p>

      <div className="mt-5">
        <HypothesisBadge>{offer.benefitsLabel}</HypothesisBadge>
        <ul className="mt-3 space-y-2 text-sm leading-6 text-muted-foreground">
          {offer.benefits.map((benefit) => (
            <li key={benefit} className="flex gap-2">
              <span
                className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                aria-hidden="true"
              />
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 rounded-xl border border-dashed border-border bg-muted/40 p-3">
        <HypothesisBadge>{offer.guarantee.label}</HypothesisBadge>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          {offer.guarantee.text}
        </p>
      </div>

      {showAi ? (
        <div className="mt-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3">
          <HypothesisBadge>AI hypothesis - not available</HypothesisBadge>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            {ai
              ? `${ai.capacity} capacity: ${ai.activeProjects} proposed active project${ai.activeProjects === 1 ? "" : "s"} and ${ai.workflowsPerMonth} proposed workflows per month. No AI product or enforcement exists.`
              : "This offer has no proposed AI allowance."}
          </p>
        </div>
      ) : null}

      <div className="mt-5 min-h-11 rounded-xl border border-border bg-background px-4 py-3 text-sm font-semibold text-foreground">
        {offer.action.label}
        <span className="mt-1 block text-xs font-normal leading-5 text-muted-foreground">
          {offer.action.note}
        </span>
      </div>
    </article>
  );
}

