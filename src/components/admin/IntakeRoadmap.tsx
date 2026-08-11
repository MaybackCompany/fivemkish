"use client";

import { CheckCircle2, Clock } from "lucide-react";
import {
  ClientIntakeData,
  ClientRoadmapData,
  PATH_LABELS,
  formatDate,
} from "./client-360-types";

interface IntakeRoadmapProps {
  intake: ClientIntakeData;
}

export function IntakeRoadmap({ intake }: IntakeRoadmapProps) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg bg-muted p-2">
          <p className="text-2xs text-muted-foreground">Path</p>
          <p className="text-xs font-medium text-foreground">
            {intake.derivedPath
              ? (PATH_LABELS[intake.derivedPath] ?? intake.derivedPath)
              : "-"}
          </p>
        </div>
        <div className="rounded-lg bg-muted p-2">
          <p className="text-2xs text-muted-foreground">Tier</p>
          <p className="text-xs font-medium capitalize text-foreground">
            {intake.derivedTier ?? "-"}
          </p>
        </div>
        <div className="rounded-lg bg-muted p-2">
          <p className="text-2xs text-muted-foreground">Framework</p>
          <p className="text-xs font-medium uppercase text-foreground">
            {intake.derivedFramework ?? "-"}
          </p>
        </div>
        <div className="rounded-lg bg-muted p-2">
          <p className="text-2xs text-muted-foreground">Experience</p>
          <p className="text-xs font-medium capitalize text-foreground">
            {intake.derivedExperience ?? "-"}
          </p>
        </div>
      </div>

      {intake.completedAt && (
        <p className="text-2xs text-muted-foreground">
          Completed {formatDate(intake.completedAt)}
        </p>
      )}

      {intake.roadmap && <Roadmap roadmap={intake.roadmap} />}
    </div>
  );
}

interface RoadmapProps {
  roadmap: ClientRoadmapData;
}

function Roadmap({ roadmap }: RoadmapProps) {
  let steps: Array<{
    phase: number;
    phaseTitle: string;
    title: string;
    description: string;
    estimatedDays: number;
    status: string;
  }> = [];
  let warnings: string[] = [];
  try {
    steps = JSON.parse(roadmap.stepsJson);
    warnings = JSON.parse(roadmap.warningsJson);
  } catch {
    return (
      <p className="text-xs text-muted-foreground">
        Roadmap data could not be loaded.
      </p>
    );
  }
  const completed = steps.filter((s) => s.status === "completed").length;

  const phases = steps.reduce(
    (acc, s) => {
      if (!acc[s.phase]) acc[s.phase] = { title: s.phaseTitle, steps: [] };
      acc[s.phase].steps.push(s);
      return acc;
    },
    {} as Record<number, { title: string; steps: typeof steps }>,
  );

  return (
    <div className="mt-2 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-foreground">{roadmap.title}</p>
        <span className="text-2xs text-muted-foreground">
          {completed}/{steps.length} steps
        </span>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {roadmap.summary}
      </p>

      {Object.entries(phases).map(([phaseNum, phase]) => (
        <div key={phaseNum}>
          <p className="mb-1 text-2xs font-medium text-muted-foreground">
            Phase {phaseNum}: {phase.title}
          </p>
          <div className="space-y-1">
            {phase.steps.map((step, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                {step.status === "completed" ? (
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-success" />
                ) : (
                  <Clock className="h-3 w-3 shrink-0 text-muted-foreground" />
                )}
                <span
                  className={
                    step.status === "completed"
                      ? "text-muted-foreground line-through"
                      : "text-foreground"
                  }
                >
                  {step.title}
                </span>
                <span className="ml-auto shrink-0 text-2xs text-muted-foreground">
                  ~{step.estimatedDays}d
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}

      {warnings.length > 0 && (
        <div className="mt-1 rounded-lg border border-warning/20 bg-warning/5 p-2">
          <p className="mb-1 text-2xs font-semibold text-foreground">
            AI Warnings
          </p>
          {warnings.map((w, i) => (
            <p key={i} className="text-2xs text-muted-foreground">
              &bull; {w}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

