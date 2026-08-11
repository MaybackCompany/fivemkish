"use client";

import { useMemo, useState } from "react";

import {
  NORTH_STAR_AI_ENTITLEMENT_HYPOTHESES,
  recommendNorthStarOffers,
  type NorthStarAudience,
  type NorthStarHelpLevel,
} from "@/lib/north-star-preview/config";
import { OfferHypothesisCard } from "./OfferHypothesisCard";
import { HypothesisBadge } from "./PreviewChrome";

const AUDIENCES: readonly Readonly<{ value: NorthStarAudience; label: string; note: string }>[] = [
  { value: "server", label: "A FiveM server", note: "Plan, build, stabilize, or scope implementation." },
  { value: "developer", label: "Scripts, maps, or MLOs", note: "Complete a release-ready creator project." },
  { value: "store", label: "A Tebex store", note: "Make a catalogue, product, or launch decision." },
];

const HELP_LEVELS: readonly Readonly<{ value: NorthStarHelpLevel; label: string; note: string }>[] = [
  { value: "plan", label: "I want a clear 30-day plan", note: "A diagnosis and ordered next actions." },
  { value: "independent", label: "I will execute independently", note: "Structure, group support, and reviews without private guidance." },
  { value: "guided", label: "I want an instructor guiding me", note: "A defined project with private milestone reviews." },
  { value: "advisory", label: "I need senior business advice", note: "Qualification-based operating and commercial judgment." },
  { value: "implementation", label: "I want implementation", note: "A separate written scope after project review." },
];

export function PricingPreviewClient({
  initialAudience,
  initialHelpLevel,
}: {
  initialAudience: NorthStarAudience;
  initialHelpLevel: NorthStarHelpLevel;
}) {
  const [audience, setAudience] = useState<NorthStarAudience>(initialAudience);
  const [helpLevel, setHelpLevel] = useState<NorthStarHelpLevel>(initialHelpLevel);
  const fit = useMemo(() => recommendNorthStarOffers(audience, helpLevel), [audience, helpLevel]);

  return (
    <article aria-labelledby="north-star-pricing-title" className="space-y-12 pb-4 sm:space-y-16">
      <header className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Role-aware pricing candidate</p>
        <h1
          id="north-star-pricing-title"
          className="mt-4 max-w-4xl text-balance text-3xl font-semibold leading-tight tracking-[-0.035em] text-foreground sm:text-5xl"
        >
          Recommend one help level instead of showing a wall of plans.
        </h1>
        <p className="mt-5 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
          Every amount, inclusion, guarantee, and entitlement below is an internal hypothesis. Nothing is connected to production pricing or checkout.
        </p>
      </header>

      <section aria-labelledby="fit-selector-title" className="rounded-3xl border border-border bg-card p-5 sm:p-8">
        <div className="mb-7">
          <HypothesisBadge>Recommendation-logic hypothesis</HypothesisBadge>
          <h2 id="fit-selector-title" className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
            Find the proposed fit
          </h2>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          <fieldset>
            <legend className="text-sm font-semibold text-foreground">What are you building?</legend>
            <div className="mt-3 grid gap-2">
              {AUDIENCES.map((option) => (
                <label
                  key={option.value}
                  className={`cursor-pointer rounded-xl border p-4 outline-none transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
                    audience === option.value ? "border-accent bg-accent/8" : "border-border bg-background hover:bg-muted/60"
                  }`}
                >
                  <span className="flex gap-3">
                    <input
                      type="radio"
                      name="north-star-audience"
                      value={option.value}
                      checked={audience === option.value}
                      onChange={() => setAudience(option.value)}
                      className="mt-1 h-4 w-4 accent-[var(--accent)]"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-foreground">{option.label}</span>
                      <span className="mt-1 block text-xs leading-5 text-muted-foreground">{option.note}</span>
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-semibold text-foreground">How much help do you need?</legend>
            <div className="mt-3 grid gap-2">
              {HELP_LEVELS.map((option) => (
                <label
                  key={option.value}
                  className={`cursor-pointer rounded-xl border p-4 outline-none transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
                    helpLevel === option.value ? "border-accent bg-accent/8" : "border-border bg-background hover:bg-muted/60"
                  }`}
                >
                  <span className="flex gap-3">
                    <input
                      type="radio"
                      name="north-star-help-level"
                      value={option.value}
                      checked={helpLevel === option.value}
                      onChange={() => setHelpLevel(option.value)}
                      className="mt-1 h-4 w-4 accent-[var(--accent)]"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-foreground">{option.label}</span>
                      <span className="mt-1 block text-xs leading-5 text-muted-foreground">{option.note}</span>
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      <section aria-labelledby="pricing-result-title">
        <div className="mb-6 max-w-3xl" aria-live="polite" aria-atomic="true">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Proposed result</p>
          <h2 id="pricing-result-title" className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {fit.recommended.name} is the current hypothesis.
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            The selector shows one proposed fit and {fit.alternatives.length} adjacent alternative{fit.alternatives.length === 1 ? "" : "s"}. No selection is saved or sent anywhere.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <OfferHypothesisCard offer={fit.recommended} status="recommended" showAi />
          {fit.alternatives.map((offer) => (
            <OfferHypothesisCard key={offer.id} offer={offer} status="alternative" showAi />
          ))}
        </div>
      </section>

      <section aria-labelledby="ai-capacity-title" className="rounded-3xl border border-rose-500/30 bg-rose-500/6 p-5 sm:p-8">
        <HypothesisBadge>AI entitlement hypotheses - not available</HypothesisBadge>
        <h2 id="ai-capacity-title" className="mt-3 text-2xl font-semibold tracking-tight text-foreground">
          Annual capacity is the only expanded hypothesis.
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
          These figures are configuration for evaluation only. No AI product, usage ledger, project memory, workflow counter, or server-side cutoff exists.
        </p>
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {["Lab", "Elite", "VIP"].map((tier) => {
            const rows = NORTH_STAR_AI_ENTITLEMENT_HYPOTHESES.filter(({ offerId }) =>
              offerId.startsWith(tier.toLowerCase()),
            );
            return (
              <section key={tier} aria-label={`${tier} AI capacity hypotheses`} className="rounded-2xl border border-border bg-card p-5">
                <h3 className="font-semibold text-foreground">{tier}</h3>
                <dl className="mt-4 space-y-3">
                  {rows.map((row) => (
                    <div key={row.offerId} className="rounded-xl bg-muted/55 p-3">
                      <dt className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-foreground">
                        <span>{row.cadence}</span>
                        <span>{row.capacity} hypothesis</span>
                      </dt>
                      <dd className="mt-2 text-xs leading-5 text-muted-foreground">
                        {row.activeProjects} project{row.activeProjects === 1 ? "" : "s"}, {row.workflowsPerMonth} workflows/month, {row.memory}. Not shipped.
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            );
          })}
        </div>
      </section>

      <footer className="rounded-3xl border border-border bg-card p-6 text-center sm:p-9">
        <HypothesisBadge>Internal preview only</HypothesisBadge>
        <h2 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">No commercial action is connected.</h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Prices, benefits, guarantees, AI limits, qualification rules, migration, and fulfillment capacity require evidence and explicit approval before any production use.
        </p>
      </footer>
    </article>
  );
}

