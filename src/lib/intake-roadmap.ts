import type { ToolId } from "@/lib/tool-registry";
import type { UserPath } from "@/lib/user-path";

export interface IntakeRoadmapStep {
  phase: number;
  phaseTitle: string;
  title: string;
  description: string;
  linkedCourseSlug: string | null;
  linkedProductSlug: string | null;
  status: "pending";
  toolIds: ToolId[];
  lessonUrl: string | null;
  lessonLabel: string | null;
}

export interface IntakeRoadmapData {
  title: string;
  summary: string;
  steps: IntakeRoadmapStep[];
  warnings: string[];
}

type IntakeAnswers = Record<string, string | undefined>;

const step = (
  phase: number,
  phaseTitle: string,
  title: string,
  description: string,
  toolIds: ToolId[],
  lessonUrl: string,
  lessonLabel: string,
): IntakeRoadmapStep => ({
  phase,
  phaseTitle,
  title,
  description,
  linkedCourseSlug: null,
  linkedProductSlug: null,
  status: "pending",
  toolIds,
  lessonUrl,
  lessonLabel,
});

function warningsFor(answers: IntakeAnswers): string[] {
  const warnings: string[] = [];
  if (answers.budget === "low") {
    warnings.push("Treat the budget answer as a constraint only. Obtain current quotes before buying.");
  }
  if (answers.time === "under_5") {
    warnings.push("Your availability is an input, not a delivery estimate. Set milestones from your real capacity.");
  }
  if (answers.framework === "undecided") {
    warnings.push("Record the framework decision and compatibility requirements before selecting resources.");
  }
  if (answers.tried_before === "youtube") {
    warnings.push("Recheck third-party tutorials against current official documentation before applying them.");
  }
  if (answers.outcome_90d === "first_sale") {
    warnings.push("Verify current platform rules, licensing, support scope, and test evidence before publishing an offer.");
  }
  if (answers.support_style === "hands_on") {
    warnings.push("Hands-on implementation requires Enterprise qualification and a written scope before purchase.");
  }
  return warnings.slice(0, 3);
}

export function generateIntakeRoadmap(
  path: UserPath,
  answers: IntakeAnswers,
): IntakeRoadmapData {
  const summary =
    "This answer-based checklist orders review areas from your submitted choices. It is not personalized advice, a schedule, a technical inspection, or an outcome prediction.";
  const warnings = warningsFor(answers);

  if (path === "developer") {
    return {
      title: "Your answer-based development checklist",
      summary,
      warnings,
      steps: [
        step(1, "Inventory", "Record the target environment", "Document the framework, runtime, dependencies, and supported versions before implementation.", ["vscode", "git"], "/school", "Browse School"),
        step(1, "Inventory", "Review the relevant fundamentals", "Use current official documentation to verify Lua, FiveM runtime, and client-server boundaries.", ["lua", "fivem-docs"], "/school", "Browse School"),
        step(2, "Build", "Define one observable behavior", "Write the input, output, permissions, persistence, and failure conditions for a small test resource.", ["vscode", "git"], "/school", "Browse School"),
        step(2, "Build", "Implement and inspect the test resource", "Run it in a controlled environment and record console output and reproducible checks.", ["txadmin", "vscode"], "/sample-audit", "Review the sample audit"),
        step(3, "Verify", "Test only the targets you support", "Check the declared framework and dependency combinations, then document any unsupported cases.", ["txadmin", "fivem-docs"], "/sample-audit", "Review the sample audit"),
        step(3, "Verify", "Document release and support boundaries", "Record installation, licensing, update, rollback, and support terms before distribution.", ["github", "tebex"], "/school", "Browse School"),
      ],
    };
  }

  return {
    title: "Your answer-based server planning checklist",
    summary,
    warnings,
    steps: [
      step(1, "Inventory", "Record the current server state", "Document the framework, artifacts, resources, hosting constraints, and reported issues without inferring a cause.", ["txadmin", "fivem-docs"], "/sample-audit", "Review the sample audit"),
      step(1, "Inventory", "Confirm framework and dependency order", "List each required dependency and verify compatibility against current documentation before buying or installing resources.", ["fivem-docs", "git"], "/school", "Browse School"),
      step(2, "Verify", "Capture a baseline", "Back up configuration and data, then record console output and measurements before changing the stack.", ["txadmin", "mariadb"], "/sample-audit", "Review the sample audit"),
      step(2, "Verify", "Test changes in a controlled environment", "Change one scoped item at a time and record the steps, observed result, and rollback path.", ["txadmin", "vscode"], "/school", "Browse School"),
      step(3, "Prepare", "Define launch and operations checks", "Document ownership, permissions, backups, monitoring, support, and incident responsibilities.", ["txadmin", "discord"], "/school", "Browse School"),
      step(3, "Prepare", "Review acquisition and monetization assumptions", "Verify current platform policies and measure actual channel data before changing promotion or paid offers.", ["cfxportal", "tebex"], "/sample-audit", "Review the sample audit"),
    ],
  };
}
