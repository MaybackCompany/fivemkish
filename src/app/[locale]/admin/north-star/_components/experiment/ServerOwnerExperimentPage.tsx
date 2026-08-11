import {
  CheckCircle2,
  CircleX,
  Clock3,
  FileCheck2,
  SearchCheck,
  ShieldCheck,
} from "lucide-react";

import { SERVER_OWNER_EXPERIMENT } from "@/lib/north-star-preview/server-owner-experiment";
import {
  ExperimentBadge,
  ExperimentKicker,
  ExperimentSection,
} from "./ExperimentPrimitives";
import { PreviewCheckoutCta } from "./PreviewCheckoutCta";
import { SampleXrayArtifact } from "./SampleXrayArtifact";

const copy = SERVER_OWNER_EXPERIMENT;

function OfferSnapshot() {
  return (
    <aside className="sxo-offer" aria-labelledby="sxo-offer-title">
      <div className="sxo-offer-topline">
        <ExperimentBadge>Current production snapshot</ExperimentBadge>
        <time dateTime={copy.offer.snapshotDate}>Checked {copy.offer.snapshotDate}</time>
      </div>
      <h2 id="sxo-offer-title">{copy.offer.name}</h2>
      <p className="sxo-price">
        {copy.offer.price}
        <span>{copy.offer.cadence}</span>
      </p>
      <ul className="sxo-offer-facts">
        <li>
          <SearchCheck aria-hidden="true" />
          Human review of your actual stack
        </li>
        <li>
          <FileCheck2 aria-hidden="true" />
          Prioritized written action plan
        </li>
        <li>
          <Clock3 aria-hidden="true" />
          {copy.offer.delivery}
        </li>
      </ul>
      <PreviewCheckoutCta label={copy.primaryCta} />
      <p className="sxo-source-note">{copy.offer.sourceOfTruth}</p>
    </aside>
  );
}

export function ServerOwnerExperimentPage() {
  return (
    <article
      className="ns-server-experiment"
      aria-labelledby="server-owner-experiment-title"
      lang="en"
    >
      <header className="sxo-hero">
        <div className="sxo-hero-copy">
          <ExperimentBadge tone="sample">Protected Phase 1A prototype</ExperimentBadge>
          <ExperimentKicker>{copy.eyebrow}</ExperimentKicker>
          <h1 id="server-owner-experiment-title">{copy.headline}</h1>
          <p className="sxo-hero-lede">{copy.subheadline}</p>
          <div className="sxo-mechanism-line" aria-label="Experiment mechanism">
            <span>Diagnose</span>
            <span aria-hidden="true">/</span>
            <span>Prioritize</span>
            <span aria-hidden="true">/</span>
            <span>Act</span>
          </div>
          <p className="sxo-hero-boundary">
            One decision first. No new membership ladder, AI promise, or implementation package is part of this test.
          </p>
        </div>
        <OfferSnapshot />
      </header>

      <div className="sxo-proof-row" aria-label="What this experiment promises">
        <span><SearchCheck aria-hidden="true" /> Read by hand</span>
        <span><FileCheck2 aria-hidden="true" /> Written priorities</span>
        <span><ShieldCheck aria-hidden="true" /> No player-count promise</span>
      </div>

      <ExperimentSection
        id="sample-xray"
        kicker="The central artifact"
        title="See the kind of decision the X-Ray is meant to produce."
        intro="This is a realistic document shape filled with invented test data. It demonstrates evidence, priorities, ownership, effort, and a definition of done without exposing a real server."
        className="sxo-artifact-section"
      >
        <SampleXrayArtifact artifact={copy.artifact} />
      </ExperimentSection>

      <ExperimentSection
        id="recognition"
        kicker="The problem"
        title="More features will not fix an unknown constraint."
        intro="The page should earn recognition before it asks for commitment. These are the situations the controlled test must validate with real Server Owners."
      >
        <ul className="sxo-recognition-grid">
          {copy.recognition.map((item, index) => (
            <li key={item}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <p>{item}</p>
            </li>
          ))}
        </ul>
      </ExperimentSection>

      <ExperimentSection
        id="how-it-works"
        kicker="The mechanism"
        title="Diagnosis first. A prioritized plan next."
      >
        <ol className="sxo-process-grid">
          {copy.process.map((item) => (
            <li key={item.step}>
              <span>{item.step}</span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </li>
          ))}
        </ol>
      </ExperimentSection>

      <ExperimentSection
        id="deliverables"
        kicker="What arrives"
        title="A useful report changes the order of work."
      >
        <div className="sxo-deliverables">
          {copy.deliverables.map((item) => (
            <article key={item.title}>
              <CheckCircle2 aria-hidden="true" />
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </article>
          ))}
        </div>
      </ExperimentSection>

      <ExperimentSection
        id="fit"
        kicker="Qualification"
        title="The X-Ray is useful only when there is something real to inspect."
      >
        <div className="sxo-fit-grid">
          <article>
            <h3><CheckCircle2 aria-hidden="true" /> Good fit</h3>
            <ul>
              {copy.fit.good.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </article>
          <article>
            <h3><CircleX aria-hidden="true" /> Wrong fit</h3>
            <ul>
              {copy.fit.wrong.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </article>
        </div>
      </ExperimentSection>

      <ExperimentSection
        id="terms"
        kicker="Current boundaries"
        title="What starts the clock, and what the X-Ray does not include."
      >
        <div className="sxo-terms-grid">
          <article>
            <h3>We need</h3>
            <ul>
              {copy.requirements.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </article>
          <article>
            <h3>Not included</h3>
            <ul>
              {copy.notIncluded.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </article>
          <aside>
            <ExperimentBadge tone="neutral">Current delivery remedy</ExperimentBadge>
            <p>{copy.offer.remedy}</p>
          </aside>
        </div>
      </ExperimentSection>

      <ExperimentSection
        id="faq"
        kicker="Before buying"
        title="Questions the page must answer without a sales call."
      >
        <div className="sxo-faq-list">
          {copy.faq.map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </ExperimentSection>

      <footer className="sxo-final-cta">
        <div>
          <ExperimentKicker>One next step</ExperimentKicker>
          <h2>Know what to fix before you spend again.</h2>
          <p>
            This protected action lets you evaluate the public-test CTA without opening a checkout or recording a conversion.
          </p>
        </div>
        <PreviewCheckoutCta label={copy.primaryCta} />
      </footer>
    </article>
  );
}

