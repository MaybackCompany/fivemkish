"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { AlertTriangle, CheckCircle2, FileSearch, ListChecks } from "lucide-react";

import type { ServerOwnerExperiment } from "@/lib/north-star-preview/server-owner-experiment";
import { ExperimentBadge } from "./ExperimentPrimitives";

type Artifact = ServerOwnerExperiment["artifact"];
type ArtifactTab = "summary" | "findings" | "plan";

const TABS: readonly Readonly<{
  id: ArtifactTab;
  label: string;
  icon: typeof FileSearch;
}>[] = [
  { id: "summary", label: "Diagnosis", icon: FileSearch },
  { id: "findings", label: "Findings", icon: AlertTriangle },
  { id: "plan", label: "Priority plan", icon: ListChecks },
];

export function SampleXrayArtifact({ artifact }: { artifact: Artifact }) {
  const [activeTab, setActiveTab] = useState<ArtifactTab>("summary");
  const baseId = useId().replace(/:/g, "");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
    if (event.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = TABS.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <article className="sxo-report" aria-labelledby={`${baseId}-report-title`}>
      <header className="sxo-report-header">
        <div>
          <ExperimentBadge tone="sample">{artifact.label}</ExperimentBadge>
          <h3 id={`${baseId}-report-title`}>{artifact.server}</h3>
          <p>{artifact.notice}</p>
        </div>
        <dl className="sxo-report-meta">
          <div>
            <dt>Report</dt>
            <dd>{artifact.reportId}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>Sample complete</dd>
          </div>
        </dl>
      </header>

      <div className="sxo-report-tabs" role="tablist" aria-label="Sample X-Ray report views">
        {TABS.map((tab, index) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(element) => {
                tabRefs.current[index] = element;
              }}
              id={`${baseId}-${tab.id}-tab`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${baseId}-${tab.id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
            >
              <Icon aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <section
        id={`${baseId}-summary-panel`}
        role="tabpanel"
        aria-labelledby={`${baseId}-summary-tab`}
        hidden={activeTab !== "summary"}
        className="sxo-report-panel"
      >
        <p className="sxo-report-lead">{artifact.summary}</p>
        <dl className="sxo-health-grid">
          {artifact.health.map((item) => (
            <div key={item.label} data-tone={item.tone}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section
        id={`${baseId}-findings-panel`}
        role="tabpanel"
        aria-labelledby={`${baseId}-findings-tab`}
        hidden={activeTab !== "findings"}
        className="sxo-report-panel"
      >
        <ol className="sxo-findings">
          {artifact.findings.map((finding) => (
            <li key={finding.priority}>
              <span>{finding.priority}</span>
              <div>
                <h4>{finding.title}</h4>
                <p>{finding.evidence}</p>
                <strong>{finding.consequence}</strong>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section
        id={`${baseId}-plan-panel`}
        role="tabpanel"
        aria-labelledby={`${baseId}-plan-tab`}
        hidden={activeTab !== "plan"}
        className="sxo-report-panel"
      >
        <ol className="sxo-priority-plan">
          {artifact.priorities.map((priority) => (
            <li key={priority.order}>
              <div className="sxo-priority-order">
                <CheckCircle2 aria-hidden="true" />
                <span>{priority.order}</span>
              </div>
              <div>
                <h4>{priority.action}</h4>
                <dl>
                  <div>
                    <dt>Owner</dt>
                    <dd>{priority.owner}</dd>
                  </div>
                  <div>
                    <dt>Rough effort</dt>
                    <dd>{priority.effort}</dd>
                  </div>
                  <div>
                    <dt>Done means</dt>
                    <dd>{priority.done}</dd>
                  </div>
                </dl>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}

