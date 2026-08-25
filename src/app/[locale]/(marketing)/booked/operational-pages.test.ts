import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { firstForwardedParam } from "./booked-params";

const routeSource = (route: "apply" | "booked", file: string) =>
  readFileSync(join(process.cwd(), "src/app/[locale]/(marketing)", route, file), "utf8");

describe("retained operational pages", () => {
  it("keeps Cal query normalization safe and length-capped", () => {
    expect(firstForwardedParam(["  Server audit  ", "ignored"])).toBe("Server audit");
    expect(firstForwardedParam(" ")).toBeNull();
    expect(firstForwardedParam("x".repeat(80))).toHaveLength(60);
  });

  it("keeps the booked query aliases, actions, and noindex contract", () => {
    const page = routeSource("booked", "page.tsx");
    for (const contract of [
      "sp.name ?? sp.attendeeName ?? sp.invitee",
      "sp.eventType ?? sp.event ?? sp.title ?? sp.type",
      "robots: { index: false, follow: false }",
      "DISCORD_INVITE",
      'localizedPath(locale, "/dashboard")',
    ]) {
      expect(page, `booked lost ${contract}`).toContain(contract);
    }
  });

  it("keeps every application field and routes each application kind to its endpoint", () => {
    const client = routeSource("apply", "ApplyClient.tsx");
    for (const field of [
      "name",
      "email",
      "discordUsername",
      "phone",
      "goals",
      "scope",
      "projectStage",
      "teamSize",
      "projectDescription",
      "budgetRange",
      "startWindow",
      "preferredContact",
      "contactConsent",
      "marketingConsent",
    ]) {
      expect(client, `apply lost ${field}`).toContain(field);
    }
    expect(client).toContain('"/api/coaching/apply"');
    expect(client).toContain('"/api/services/apply"');
    expect(client).toContain('"/api/enterprise/apply"');
    expect(client).toContain("body: JSON.stringify({");
    expect(client).toContain('state === "submitting"');
    expect(client).toContain('state === "error"');
    expect(client).toContain('type QualificationStatus = "qualified" | "review" | "not_qualified"');
    expect(client).toContain('status === "qualified"');
    expect(client).toContain('review: {');
    expect(client).toContain('status === "not_qualified"');
  });

  it("keeps apply public and explicitly noindex through the route policy", () => {
    const page = routeSource("apply", "page.tsx");
    expect(page).toContain('publicPageRobots(locale, "/apply")');
    expect(page).toContain("OperationalPageShell");
  });
});
