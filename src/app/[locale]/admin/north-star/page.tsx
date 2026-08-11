import { ArrowRight, CircleAlert, CircleDashed, LockKeyhole, Route } from "lucide-react";

import {
  NORTH_STAR_PREVIEW_ROUTES,
  NORTH_STAR_UPDATED_AT,
} from "@/lib/north-star-preview/config";
import { PreviewActionLink } from "./_components/PreviewChrome";

const ROUTE_DETAILS = {
  "/admin/north-star": {
    title: "Preview control board",
    shortTitle: "Control board",
    description: "Governance, release assumptions and unresolved owner decisions.",
    artifact: "Release control board",
  },
  "/admin/north-star/server-owners": {
    title: "Server Owner candidate",
    shortTitle: "Server owners",
    description: "A six-gate roadmap for choosing a stack, controlling scope and reaching launch review.",
    artifact: "Server roadmap",
  },
  "/admin/north-star/developers": {
    title: "Developer candidate",
    shortTitle: "Developers",
    description: "A completion-led path from product specification through QA, documentation and release.",
    artifact: "Release pipeline",
  },
  "/admin/north-star/tebex-stores": {
    title: "Tebex Store candidate",
    shortTitle: "Tebex stores",
    description: "A commercial decision route for stores with a product, catalogue or capable team.",
    artifact: "Opportunity scorecard",
  },
  "/admin/north-star/pricing": {
    title: "Role-aware pricing candidate",
    shortTitle: "Pricing fit",
    description: "A fit selector that recommends one hypothesis and no more than two alternatives.",
    artifact: "Fit selector",
  },
} as const;

const EVIDENCE_FIELDS = [
  "Documented reach",
  "X-Ray conversion",
  "Buyer type",
  "Delivery time and cost",
  "Customer feedback",
  "Upsell interest",
  "Architecture conflicts",
] as const;

export default function NorthStarPreviewIndex() {
  const control = NORTH_STAR_PREVIEW_ROUTES[0];
  const candidates = NORTH_STAR_PREVIEW_ROUTES.slice(1);

  return (
    <article className="ns-preview-page" aria-labelledby="north-star-title">
      <header className="ns-preview-index-hero">
        <div>
          <p className="ns-preview-eyebrow">
            <LockKeyhole aria-hidden="true" /> Internal release control
          </p>
          <h1 id="north-star-title">North-star architecture preview</h1>
          <p className="ns-preview-lede">
            Evaluate three specialized buyer routes and a shared pricing system without changing
            the public homepage, live commercial terms or checkout behavior.
          </p>
        </div>
        <dl className="ns-preview-hero-facts" aria-label="Preview status">
          <div>
            <dt>Suite status</dt>
            <dd>Internal draft</dd>
          </div>
          <div>
            <dt>Production impact</dt>
            <dd>None</dd>
          </div>
          <div>
            <dt>Last updated</dt>
            <dd>
              <time dateTime={NORTH_STAR_UPDATED_AT}>{NORTH_STAR_UPDATED_AT}</time>
            </dd>
          </div>
        </dl>
      </header>

      <section className="ns-preview-governance-grid" aria-labelledby="gate-title">
        <div className="ns-preview-gate-card">
          <div className="ns-preview-section-heading">
            <span className="ns-preview-section-icon">
              <Route aria-hidden="true" />
            </span>
            <div>
              <p>Governing decision</p>
              <h2 id="gate-title">Phase-1 evidence gate</h2>
            </div>
          </div>
          <ul className="ns-preview-check-list">
            <li>
              <CircleDashed aria-hidden="true" />
              At least three X-Ray sales from documented reach
            </li>
            <li>
              <CircleDashed aria-hidden="true" />
              At least one X-Ray delivered on time
            </li>
          </ul>
          <p className="ns-preview-card-note">
            Evidence is not loaded into this preview. Gate status must be reported and reviewed
            separately before any promotion decision.
          </p>
        </div>

        <div className="ns-preview-gate-card ns-preview-gate-card-warning">
          <div className="ns-preview-section-heading">
            <span className="ns-preview-section-icon">
              <CircleAlert aria-hidden="true" />
            </span>
            <div>
              <p>Non-production boundary</p>
              <h2>Safe evaluation data</h2>
            </div>
          </div>
          <ul className="ns-preview-plain-list">
            <li>Sample and synthetic examples only</li>
            <li>No customer, Quasar or payment information</li>
            <li>No checkout, form, product or mutation connections</li>
            <li>Prices, benefits, guarantees and AI access remain hypotheses</li>
          </ul>
        </div>
      </section>

      <section className="ns-preview-control-status" aria-labelledby="control-status-title">
        <div className="ns-preview-section-heading">
          <span className="ns-preview-section-icon">
            <LockKeyhole aria-hidden="true" />
          </span>
          <div>
            <p>{control.status}</p>
            <h2 id="control-status-title">{ROUTE_DETAILS[control.href].title}</h2>
          </div>
        </div>
        <div className="ns-preview-control-columns">
          <div>
            <h3>Assumption</h3>
            <ul>
              {control.assumptions.map((assumption) => (
                <li key={assumption}>{assumption}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Unresolved decision</h3>
            <ul>
              {control.unresolvedDecisions.map((decision) => (
                <li key={decision}>{decision}</li>
              ))}
            </ul>
          </div>
          <div className="ns-preview-control-meta">
            <span>Approval</span>
            <strong>Internal draft only</strong>
            <span>Last updated</span>
            <time dateTime={control.lastUpdated}>{control.lastUpdated}</time>
          </div>
        </div>
      </section>

      <section aria-labelledby="candidate-routes-title">
        <div className="ns-preview-section-intro">
          <div>
            <p className="ns-preview-eyebrow">Candidate surfaces</p>
            <h2 id="candidate-routes-title">Review each route in context</h2>
          </div>
          <p>
            Server Owner remains the default first promotion candidate unless measured buyer
            evidence clearly favors Developers or Tebex Stores.
          </p>
        </div>

        <div className="ns-preview-route-grid">
          {candidates.map((route) => {
            const details = ROUTE_DETAILS[route.href];

            return (
              <article className="ns-preview-route-card" key={route.href}>
                <div className="ns-preview-route-card-topline">
                  <span className="ns-preview-status">{route.status}</span>
                  <time dateTime={route.lastUpdated}>Updated {route.lastUpdated}</time>
                </div>
                <div>
                  <p className="ns-preview-artifact">{details.artifact}</p>
                  <h3>{details.title}</h3>
                  <p className="ns-preview-route-description">{details.description}</p>
                </div>

                <div className="ns-preview-route-detail">
                  <h4>Assumptions</h4>
                  <ul>
                    {route.assumptions.map((assumption) => (
                      <li key={assumption}>{assumption}</li>
                    ))}
                  </ul>
                </div>

                <div className="ns-preview-route-detail ns-preview-route-detail-open">
                  <h4>Unresolved decisions</h4>
                  <ul>
                    {route.unresolvedDecisions.map((decision) => (
                      <li key={decision}>{decision}</li>
                    ))}
                  </ul>
                </div>

                <PreviewActionLink
                  href={route.href}
                  label={`Review ${details.shortTitle}`}
                  variant={route.href === "/admin/north-star/server-owners" ? "primary" : "secondary"}
                />
              </article>
            );
          })}
        </div>
      </section>

      <section className="ns-preview-evidence" aria-labelledby="evidence-title">
        <div>
          <p className="ns-preview-eyebrow">Required review packet</p>
          <h2 id="evidence-title">Evidence needed after the gate is met</h2>
          <p>
            Meeting the gate opens this review. The evidence determines which route and terms may
            be considered first. It does not publish the suite.
          </p>
        </div>
        <ul>
          {EVIDENCE_FIELDS.map((field) => (
            <li key={field}>
              <ArrowRight aria-hidden="true" />
              {field}
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}

