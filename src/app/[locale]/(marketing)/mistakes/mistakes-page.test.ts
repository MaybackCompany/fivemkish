import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MISTAKES, scoreTierFor } from "./mistakes-data";
import { mistakesReportEmail } from "@/lib/mistakes-email";
import { publicPageRecordForPath } from "@/lib/public-page-registry";

const read = (file: string) => readFileSync(join(__dirname, file), "utf8");

describe("mistakes page redesign", () => {
  it("keeps all seven truthful diagnostic records and score boundaries", () => {
    expect(MISTAKES).toHaveLength(7);
    expect(MISTAKES.map((mistake) => mistake.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(scoreTierFor(0).label).toBe("Review the details");
    expect(scoreTierFor(7).label).toBe("Plan the recovery sequence");
  });

  it("preserves the lead endpoint, attribution, analytics, and recovery state", () => {
    const source = read("MistakesClient.tsx");
    for (const contract of [
      'fetch("/api/mistakes/submit"',
      'trackEvent("lead_magnet_view"',
      'trackEvent("lead_magnet_scored"',
      'trackEvent("lead_magnet_mistake_checked"',
      'trackEvent("lead_magnet_submit"',
      "source: utmSource()",
      "setTurnstileReset",
      'role="alert"',
      'aria-live="polite"',
    ]) {
      expect(source, `missing ${contract}`).toContain(contract);
    }
  });

  it("keeps English SEO, canonical, robots, and only visible page schema", () => {
    const source = read("page.tsx");
    expect(source).toContain('pageAlternates(locale, "/mistakes")');
    expect(source).toContain('publicPageRobots(locale, "/mistakes")');
    expect(source).toContain("buildWebPage");
    expect(source).toContain("breadcrumbJsonLd");
    expect(source).not.toContain("faqJsonLd");
    expect(source).not.toContain('"@type":"FAQPage"');
  });

  it("includes labelled form, pressed controls, reduced motion, and overflow protection", () => {
    const client = read("MistakesClient.tsx");
    const css = read("Mistakes.module.css");
    expect(client).toContain('<label htmlFor="mistakes-email">Email address</label>');
    expect(client).toContain("aria-pressed={selected}");
    expect(client).toContain('role="progressbar"');
    expect(css).toContain("overflow-x: clip");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("keeps the indexable diagnostic and its email free of invented outcomes and legacy offers", () => {
    const client = read("MistakesClient.tsx");
    const page = read("page.tsx");
    const email = mistakesReportEmail([1, 2, 3, 4, 5, 6, 7]);
    const copy = `${JSON.stringify(MISTAKES)} ${client} ${page} ${email.subject} ${email.html}`;

    expect(copy).not.toMatch(
      /deadly|killing your|two-minute|2-minute|full fix report|want the fix|tens of thousands|within 5 seconds|pays for themselves|months 4 to 6|within 90 seconds|most common killer|ahead of most|hemorrhaging players|most of them this week|exact fix|#1 fix|order of impact|clients use|real case studies|free 15-minute audit|hello@quasaruniversity\.com/i,
    );
    expect(copy).toContain("planning heuristic");
    expect(email.html).toContain("/sample-audit");
    expect(publicPageRecordForPath("/mistakes")?.primaryIntent).toMatch(
      /operational patterns.*planning heuristic/i,
    );
  });

  it("keeps marketing opt-in separate from the requested report", () => {
    const client = read("MistakesClient.tsx");
    expect(client).toContain("marketingConsent");
    expect(client).toContain("Optional; unsubscribe anytime");
    expect(client).toContain("The requested summary is transactional");
  });
});
