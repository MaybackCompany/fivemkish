import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { generateIntakeRoadmap } from "@/lib/intake-roadmap";
import { IntakeRoadmap } from "./IntakeRoadmap";

describe("IntakeRoadmap", () => {
  it("renders the shared answer-based checklist without invented durations or AI attribution", () => {
    const roadmap = generateIntakeRoadmap("server_owner", { budget: "low" });
    const html = renderToStaticMarkup(
      createElement(IntakeRoadmap, {
        intake: {
          id: "intake-1",
          derivedPath: "server_owner",
          derivedTier: "pro",
          derivedFramework: "qbcore",
          derivedExperience: "beginner",
          completedAt: "2026-08-20T00:00:00.000Z",
          roadmap: {
            id: "roadmap-1",
            title: roadmap.title,
            summary: roadmap.summary,
            stepsJson: JSON.stringify(roadmap.steps),
            warningsJson: JSON.stringify(roadmap.warnings),
            generatedAt: "2026-08-20T00:00:00.000Z",
          },
        },
      }),
    );

    expect(html).toContain("Planning constraints");
    expect(html).not.toMatch(/~(?:undefined)?d|AI Warnings/);
  });
});
