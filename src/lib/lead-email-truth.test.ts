import { describe, expect, it } from "vitest";
import {
  checkupResultEmail,
  getLeadEmailTemplate,
  intakeRoadmapEmail,
  NURTURE_SCHEDULE,
} from "@/lib/lead-emails";
import { SITE_URL } from "@/lib/brand";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";
import {
  SERVER_COST_EMAIL_MESSAGE_CLASS,
  serverCostReportEmail,
} from "@/lib/server-cost-email";

function text(subject: string, html: string): string {
  return `${subject} ${html.replace(/<[^>]*>/g, " ")}`.replace(/\s+/g, " ");
}

function renderedCheckupEmail(route: "Membership" | "VIP" | "Enterprise" | "Compare plans") {
  const slug = route === "Membership" ? "membership" : route === "VIP" ? "vip" : route === "Enterprise" ? "apply?offer=enterprise" : "plans";
  return checkupResultEmail({
    subject: "Your FiveMCoach plan finder result",
    heading: "Your FiveMCoach route",
    routeName: route,
    description: "Review the path that matches how you want to work.",
    reasons: ["Your support preference decides this route.", "Your project is in progress."],
    why: "Why this route matches your answers",
    cta: `Review ${route}`,
    destination: `/${slug}?path=server_owner&source=checkup`,
    boundary: "This is based on your answers, not a technical scan or promise of results.",
  });
}

function renderedLeadEmails(): Array<{ id: string; subject: string; html: string }> {
  const nurture = NURTURE_SCHEDULE.map(({ template }) => ({
    id: `nurture:${template}`,
    ...getLeadEmailTemplate(template, "EUR"),
  }));
  const checkups = (["Membership", "VIP", "Enterprise", "Compare plans"] as const).map((route) => ({
    id: `checkup:${route}`,
    ...renderedCheckupEmail(route),
  }));
  const roadmap = {
    id: "intake:roadmap",
    ...intakeRoadmapEmail({
      title: "Server launch plan",
      summary: "Review the dependencies before implementation.",
      steps: [
        {
          phase: 1,
          phaseTitle: "Scope",
          title: "Inventory the stack",
          description: "Record the current framework and resources.",
          estimatedDays: 2,
        },
      ],
      warnings: ["Confirm third-party license terms."],
    }),
  };
  const cost = {
    id: "lead-magnet:server-cost",
    ...serverCostReportEmail([1, 2, 3, 4, 5, 6, 7, 8, 9]),
  };

  return [...nurture, ...checkups, roadmap, cost];
}

describe("active non-campaign lead email truth", () => {
  it("removes unsupported identity, outcomes, promotions, and public call promises", () => {
    const banned = [
      /\bquasar\b/i,
      /hello@quasaruniversity\.com/i,
      /#1 mistake|most new server owners|members? learned|members? are building/i,
      /players on your server|motivation is gone|actually unblocks|bleeding your server/i,
      /community, the scripts, and the mentorship|monthly giveaways|script vault|new scripts monthly/i,
      /15%|CHECKUP15|free 15-minute|cal\.com\/kishi\/fivemaudit/i,
    ];
    const offenders: string[] = [];

    for (const email of renderedLeadEmails()) {
      const output = text(email.subject, email.html);
      for (const pattern of banned) {
        const match = output.match(pattern);
        if (match) offenders.push(`${email.id}: ${match[0]}`);
      }
      expect(email.html, `${email.id} must use the canonical fallback contact`).toContain(
        "mailto:contact@fivemcoach.com",
      );
    }

    expect(offenders.join("\n")).toBe("");
  });

  it("keeps the Checkup email aligned with the route and removes the old score", () => {
    for (const route of ["Membership", "VIP", "Enterprise", "Compare plans"] as const) {
      const email = renderedCheckupEmail(route);
      const output = text(email.subject, email.html);

      expect(output).toContain(route);
      expect(output).not.toMatch(/\b\d{1,3}\/100\b|planning score/i);
      expect(email.html).toContain("source=checkup");
    }
  });

  it("keeps the VIP nurture offer aligned with the canonical public plan", () => {
    const email = getLeadEmailTemplate("offer_day5", "EUR");
    const output = text("", email.html);

    for (const feature of PUBLIC_PLAN_PAGES.vip.features) {
      expect(output).toContain(feature);
    }
    expect(output).toMatch(/(?:€\s*199(?:[.,]00)?|199(?:[.,]00)?\s*€)\s+EUR\/mo/);
    expect(email.html).toContain(PUBLIC_PLAN_PAGES.vip.path);
  });

  it("labels the cost report as planning data and routes to reviewable evidence", () => {
    const email = serverCostReportEmail([1, 5, 9]);
    const output = text(email.subject, email.html);

    expect(SERVER_COST_EMAIL_MESSAGE_CLASS).toBe("transactional");
    expect(output).toMatch(/planning estimates?/i);
    expect(output).not.toMatch(
      /Membership|VIP|Enterprise|€49|€199|from EUR 590|one payment|no subscription|we work until|Discord/i,
    );
    expect(output).not.toMatch(/EUR\s*[\d,.]+|€\s*[\d,.]+/i);
    expect(output).toMatch(/current vendor quotes|dated source review/i);
    expect(email.html).toContain(`href="${SITE_URL}/sample-audit"`);
    expect(email.html).toContain("mailto:contact@fivemcoach.com");
  });
});
