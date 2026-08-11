import Link from "next/link";

import type { NorthStarAudiencePreview } from "@/lib/north-star-preview/audiences";
import {
  NORTH_STAR_AI_ENTITLEMENT_HYPOTHESES,
  NORTH_STAR_DEFAULT_HELP_BY_AUDIENCE,
  recommendNorthStarOffers,
} from "@/lib/north-star-preview/config";
import { OfferHypothesisCard } from "./OfferHypothesisCard";
import { HypothesisBadge } from "./PreviewChrome";
import { RoleVisual } from "./RoleVisuals";

function SectionHeading({ eyebrow, children }: { eyebrow: string; children: React.ReactNode }) {
  return (
    <div className="mb-6 max-w-3xl">
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-accent">{eyebrow}</p>
      <h2 className="text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        {children}
      </h2>
    </div>
  );
}

export function RolePreviewPage({ audience }: { audience: NorthStarAudiencePreview }) {
  const defaultHelp = NORTH_STAR_DEFAULT_HELP_BY_AUDIENCE[audience.id];
  const fit = recommendNorthStarOffers(audience.id, defaultHelp);
  const ai = NORTH_STAR_AI_ENTITLEMENT_HYPOTHESES.find(
    ({ offerId }) => offerId === fit.recommended.id,
  );
  const pricingHref = `/admin/north-star/pricing?path=${audience.id}&help=${defaultHelp}`;

  return (
    <article aria-labelledby={`${audience.id}-candidate-title`} className="space-y-16 pb-4 sm:space-y-20">
      <header className="grid gap-8 rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-9 lg:grid-cols-[minmax(0,1.15fr)_minmax(18rem,0.85fr)] lg:items-center">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">
            {audience.eyebrow}
          </p>
          <h1
            id={`${audience.id}-candidate-title`}
            className="mt-4 text-balance text-3xl font-semibold leading-tight tracking-[-0.035em] text-foreground sm:text-5xl"
          >
            {audience.headline}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">
            {audience.subheadline}
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link
              href={pricingHref}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground outline-none ring-offset-background transition-colors hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {audience.navCta}
            </Link>
            <Link
              href="#sample-deliverable"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-background px-5 py-3 text-sm font-semibold text-foreground outline-none ring-offset-background transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Preview: inspect the sample artifact
            </Link>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            Both actions remain inside the protected preview. No form, checkout, or mutation is connected.
          </p>
        </div>

        <aside className="rounded-2xl border border-dashed border-amber-500/40 bg-amber-500/8 p-5" aria-label="Sample data disclosure">
          <HypothesisBadge>Illustrative data</HypothesisBadge>
          <p className="mt-4 text-sm leading-6 text-foreground">{audience.sampleDataLabel}</p>
        </aside>
      </header>

      <section aria-labelledby={`${audience.id}-evidence-title`}>
        <SectionHeading eyebrow="Relevant proof">
          <span id={`${audience.id}-evidence-title`}>{audience.evidencePlaceholder.title}</span>
        </SectionHeading>
        <div className="rounded-2xl border border-dashed border-border bg-muted/35 p-6">
          <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
            {audience.evidencePlaceholder.body}
          </p>
          <h3 className="mt-5 text-sm font-semibold text-foreground">Required before promotion</h3>
          <ul className="mt-3 grid gap-2 text-sm text-muted-foreground md:grid-cols-3">
            {audience.evidencePlaceholder.requiredBeforePromotion.map((item) => (
              <li key={item} className="rounded-xl border border-border bg-card p-3 leading-5">
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby={`${audience.id}-recognition-title`}>
        <SectionHeading eyebrow="Current situation">
          <span id={`${audience.id}-recognition-title`}>This candidate should feel specific within five seconds.</span>
        </SectionHeading>
        <ul className="grid gap-3 md:grid-cols-2">
          {audience.recognition.map((item) => (
            <li key={item} className="rounded-2xl border border-border bg-card p-5 text-sm leading-6 text-foreground">
              {item}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby={`${audience.id}-visual-title`}>
        <SectionHeading eyebrow="Proposed mechanism">
          <span id={`${audience.id}-visual-title`}>{audience.visual.title}</span>
        </SectionHeading>
        <p className="-mt-3 mb-6 max-w-3xl text-sm leading-6 text-muted-foreground">
          {audience.visual.intro}
        </p>
        <RoleVisual audience={audience} />
      </section>

      <section id="sample-deliverable" aria-labelledby={`${audience.id}-deliverable-title`} className="scroll-mt-8">
        <SectionHeading eyebrow="Visible result">
          <span id={`${audience.id}-deliverable-title`}>{audience.sampleDeliverable.title}</span>
        </SectionHeading>
        <div className="grid gap-5 rounded-3xl border border-border bg-card p-6 lg:grid-cols-[0.7fr_1.3fr] lg:p-8">
          <div>
            <HypothesisBadge>Sample artifact</HypothesisBadge>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              {audience.sampleDeliverable.description}
            </p>
            <h3 className="mt-6 text-sm font-semibold text-foreground">Proposed visible outcome</h3>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{audience.visibleOutcome}</p>
          </div>
          <dl className="grid gap-3">
            {audience.sampleDeliverable.fields.map((field, index) => (
              <div key={field} className="grid grid-cols-[auto_1fr] gap-3 rounded-xl border border-border bg-background p-4">
                <dt className="font-mono text-xs font-bold text-accent">{String(index + 1).padStart(2, "0")}</dt>
                <dd className="text-sm leading-6 text-foreground">{field}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section aria-labelledby={`${audience.id}-roles-title`}>
        <SectionHeading eyebrow="Responsibility split">
          <span id={`${audience.id}-roles-title`}>The proposed route says who does what.</span>
        </SectionHeading>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="font-semibold text-foreground">FiveMCoach would</h3>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">
              {audience.fiveMCoachRole.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6">
            <h3 className="font-semibold text-foreground">The customer would</h3>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">
              {audience.customerRole.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby={`${audience.id}-offer-title`}>
        <SectionHeading eyebrow="Commercial hypothesis">
          <span id={`${audience.id}-offer-title`}>One proposed fit, then two adjacent help levels.</span>
        </SectionHeading>
        <p className="-mt-3 mb-6 max-w-3xl text-sm leading-6 text-muted-foreground">
          This default is for evaluating the information architecture. It is not an approved recommendation or price.
        </p>
        <div className="grid gap-4 lg:grid-cols-3">
          <OfferHypothesisCard offer={fit.recommended} status="recommended" />
          {fit.alternatives.map((offer) => (
            <OfferHypothesisCard key={offer.id} offer={offer} status="alternative" />
          ))}
        </div>
        <div className="mt-6 rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center gap-2">
            <HypothesisBadge>Offer-path hypothesis</HypothesisBadge>
          </div>
          <ol className="mt-4 grid gap-3 md:grid-cols-4">
            {audience.proposedPath.map((step, index) => (
              <li key={step} className="rounded-xl bg-muted p-3 text-sm text-foreground">
                <span className="mr-2 font-mono text-xs font-bold text-accent">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby={`${audience.id}-ai-title`}>
        <SectionHeading eyebrow="AI and events">
          <span id={`${audience.id}-ai-title`}>Unavailable capabilities stay visibly unavailable.</span>
        </SectionHeading>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-rose-500/35 bg-rose-500/8 p-6">
            <HypothesisBadge>AI entitlement hypothesis - not available</HypothesisBadge>
            <p className="mt-4 text-sm leading-6 text-foreground">
              {ai
                ? `${ai.activeProjects} active projects and ${ai.workflowsPerMonth} workflows per month are configuration-only figures for ${ai.cadence}. No AI product or server-side limit enforcement exists.`
                : "No AI allowance is attached to this candidate offer."}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6">
            <HypothesisBadge>Event-benefit hypothesis</HypothesisBadge>
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              A proposed Ship Room would end with one milestone decision and next action. No event schedule or access promise is approved here.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby={`${audience.id}-boundaries-title`}>
        <SectionHeading eyebrow="Boundaries">
          <span id={`${audience.id}-boundaries-title`}>Who should not read more into the candidate.</span>
        </SectionHeading>
        <ul className="grid gap-3 md:grid-cols-2">
          {audience.boundaries.map((item) => (
            <li key={item} className="rounded-xl border border-border bg-card p-4 text-sm leading-6 text-muted-foreground">
              {item}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby={`${audience.id}-faq-title`}>
        <SectionHeading eyebrow="FAQ">
          <span id={`${audience.id}-faq-title`}>Questions this route must answer before promotion.</span>
        </SectionHeading>
        <div className="space-y-3">
          {audience.faq.map((item) => (
            <details key={item.question} className="group rounded-2xl border border-border bg-card p-5">
              <summary className="cursor-pointer list-none font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {item.question}
              </summary>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="rounded-3xl border border-accent/30 bg-accent/5 p-6 text-center sm:p-9">
        <HypothesisBadge>Internal preview action</HypothesisBadge>
        <h2 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
          Evaluate the {audience.label} fit in the draft pricing selector.
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          This link stays inside the admin preview. Promotion still requires Phase-1 evidence and explicit owner approval.
        </p>
        <Link
          href={pricingHref}
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-accent-foreground outline-none ring-offset-background hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Preview: compare the proposed fit
        </Link>
      </footer>
    </article>
  );
}

