import { describe, expect, it } from "vitest";
import { intakeRoadmapEmail } from "@/lib/lead-emails";
import { generateIntakeRoadmap } from "@/lib/intake-roadmap";

describe("answer-based intake roadmap truth", () => {
  it.each(["server_owner", "developer"] as const)(
    "keeps the %s checklist non-predictive and locally sourced",
    (path) => {
      const roadmap = generateIntakeRoadmap(path, {
        budget: "low",
        time: "under_5",
        framework: "undecided",
        tried_before: "youtube",
        outcome_90d: "first_sale",
        support_style: "hands_on",
      });
      const output = JSON.stringify(roadmap);

      expect(roadmap.summary).toMatch(/answer-based checklist/i);
      expect(output).not.toMatch(
        /estimatedDays|quasar|\$\d|under \d+|\d+ (?:days?|hours?|testers?|moderators?)|your personalized|matched to|right plan|bad reviews|retention|real operation|sellable|outdated|more modern/i,
      );
      expect(roadmap.steps.every((item) => item.lessonUrl?.startsWith("/"))).toBe(true);
    },
  );

  it("keeps the emailed checklist free of invented delivery dates", () => {
    const roadmap = generateIntakeRoadmap("server_owner", {});
    const email = intakeRoadmapEmail(roadmap);
    const output = email.html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

    expect(output).toMatch(/answer-based checklist/i);
    expect(output).not.toMatch(/About \d+ days?|duration (?:is|are) estimates?|your personalized|matched to/i);
  });
});
