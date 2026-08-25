import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (relativePath: string) =>
  readFileSync(join(process.cwd(), "src", relativePath), "utf8");

const routes = [
  "app/[locale]/(marketing)/audit/page.tsx",
  "app/[locale]/(marketing)/checkup/page.tsx",
  "app/[locale]/(marketing)/server-xray/page.tsx",
] as const;

describe("retained diagnostic page redesign", () => {
  it("keeps every diagnostic public-noindex and inside the route-local brand scope", () => {
    for (const route of routes) {
      const source = read(route);
      expect(source, route).toContain("publicPageRobots");
      expect(source, route).toContain('from "../Diagnostics.module.css"');
      expect(source, route).toContain('id="main-content"');
      expect(source, route).toContain("styles.page");
    }
  });

  it("keeps responsive, focus, and reduced-motion rules local to the diagnostics", () => {
    const css = read("app/[locale]/(marketing)/Diagnostics.module.css");
    expect(css).toContain("overflow: clip");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("@media (max-width: 700px)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("preserves the audit lead contract and recommendation query parameters", () => {
    const source = read("app/[locale]/(marketing)/audit/AuditForm.tsx");
    for (const contract of [
      'fetch("/api/leads"',
      'source: "audit"',
      "building: answers.building",
      "challenge: answers.challenge",
      "experience: answers.experience",
      "spent: answers.spent",
      'href: "/plans/vip"',
      'href: "/plans/membership"',
    ]) {
      expect(source, contract).toContain(contract);
    }
  });

  it("preserves Checkup analytics, requested email, and plan attribution", () => {
    const source = read("components/checkup/ServerCheckup.tsx");
    const resolver = read("lib/checkup-result.ts");
    for (const contract of [
      'trackEvent("quiz_started")',
      'trackEvent("quiz_step"',
      'trackEvent("quiz_completed"',
      'trackEvent("quiz_result_view"',
      'trackEvent("quiz_lead_submit"',
      'trackEvent("quiz_plan_click"',
      'fetch("/api/leads"',
      'source: "quiz"',
      'leadMagnet: "server-checkup"',
      "checkupAnswers: answers",
      "const [marketingConsent, setMarketingConsent] = useState(false)",
      "marketingConsent,",
      'type="checkbox"',
      "checked={marketingConsent}",
      "if (!response.ok)",
      'role="alert"',
    ]) {
      expect(source, contract).toContain(contract);
    }
    expect(resolver).toContain('source: "checkup"');
    expect(resolver).toContain('`/plans/${route}?${params}`');
    expect(source).not.toContain("/checkout");
    expect(source).not.toContain("encodeURIComponent(email");
  });

  it("presents the Checkup as a planning heuristic without guarantees or a public call", () => {
    const copy = [
      read("app/[locale]/(marketing)/checkup/page.tsx"),
      read("components/checkup/ServerCheckup.tsx"),
      read("messages/en.json"),
    ].join("\n");

    expect(copy).toMatch(/answer-based route/i);
    expect(copy).toContain("/sample-audit");
    expect(copy).not.toMatch(/planning score|0 to 100|scoreRing/i);
    expect(copy).not.toMatch(
      /clarity guarantee|credit it toward|scan your|single biggest thing holding|prescribed action|likely to break|scare players away|paying you back|calinlineembed|book a (quick|15-minute) call|full report and your roadmap/i,
    );
  });

  it("preserves X-Ray database-backed price, capacity, guarantee, and CTA analytics", () => {
    const page = read("app/[locale]/(marketing)/server-xray/page.tsx");
    for (const contract of [
      "xraySlotStatus()",
      "db.product.findUnique",
      "resolveAddon(product.price, currency).formatted",
      "slotCopy(slots",
      "getGuarantee(XRAY_SLUG)",
      "!slots.full",
      "remaining={slots.remaining}",
    ]) {
      expect(page, contract).toContain(contract);
    }

    const cta = read("app/[locale]/(marketing)/server-xray/XrayCta.tsx");
    expect(cta).toContain('trackEvent("xray_checkout_clicked"');
    expect(cta).toContain('source: "server-xray"');
    expect(cta).toContain("remaining,");
  });
});
