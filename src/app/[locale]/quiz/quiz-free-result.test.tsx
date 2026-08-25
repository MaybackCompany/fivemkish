import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next-intl", () => ({ useLocale: () => "en" }));

import { ResultStep } from "./QuizClient";
import { generateIntakeRoadmap } from "@/lib/intake-roadmap";

describe("quiz free result", () => {
  it("routes to free resources without placeholders, billing copy, or a sales promise", () => {
    const html = renderToStaticMarkup(
      <ResultStep
        result={{ path: "server_owner", tier: "free", framework: "undecided", experience: "beginner" }}
        roadmap={null}
        intakeId={null}
        onBack={() => {}}
      />,
    );

    expect(html).not.toMatch(/placeholder|billed yearly|checkout|guarantee|result in/i);
    expect(html).toContain("Start with free School lessons and public guides");
    expect(html).toContain("Explore free lessons");
    expect(html).toContain('href="/school"');
  });

  it("routes Enterprise recommendations to qualification without publishing a package or checkout", () => {
    const html = renderToStaticMarkup(
      <ResultStep
        result={{ path: "server_owner", tier: "enterprise", framework: "undecided", experience: "advanced", hours: 40 }}
        roadmap={null}
        intakeId="intake-not-an-application"
        onBack={() => {}}
      />,
    );

    expect(html).toContain(
      'href="/apply?offer=enterprise&amp;path=server_owner&amp;source=quiz"',
    );
    expect(html).toContain("Apply for scoped Enterprise work");
    expect(html).not.toMatch(/\/checkout|\$[\d,.]+|one-time|hour package|book a call|call is optional/i);
  });

  it("renders the generated checklist without invented timing or matching claims", () => {
    const html = renderToStaticMarkup(
      <ResultStep
        result={{ path: "developer", tier: "pro", framework: "qbox", experience: "beginner" }}
        roadmap={generateIntakeRoadmap("developer", {})}
        intakeId="intake-1"
        onBack={() => {}}
      />,
    );

    expect(html).toContain("answer-based development checklist");
    expect(html).toContain("not personalized advice");
    expect(html).not.toMatch(/~\d+d|estimatedDays|matching you|right plan|your personalized plan/i);
  });
});
