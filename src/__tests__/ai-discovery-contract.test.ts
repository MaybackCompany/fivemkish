import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const readPublic = (path: string) => readFileSync(join(ROOT, "public", path), "utf8");

describe("AI discovery contract", () => {
  it("publishes the framework discovery files with complete factual shapes", () => {
    const summary = JSON.parse(readPublic("ai/summary.json"));
    const faq = JSON.parse(readPublic("ai/faq.json"));
    const service = JSON.parse(readPublic("ai/service.json"));
    const aiTxt = readPublic(".well-known/ai.txt");

    expect(summary.name).toBe("FiveMCoach");
    expect(summary.description.length).toBeGreaterThan(20);
    expect(faq.faqs.length).toBeGreaterThanOrEqual(5);
    expect(
      faq.faqs.every(
        (item: { question: string; answer: string }) =>
          item.question.length >= 10 && item.answer.length >= 20,
      ),
    ).toBe(true);
    expect(service.capabilities.length).toBeGreaterThanOrEqual(3);
    expect(service.provider).toBe("FiveMCoach");
    expect(aiTxt).toContain("https://fivemcoach.com/llms.txt");
  });

  it("advertises only the approved Membership, VIP, and Enterprise offers", () => {
    const content = [
      readPublic("ai/summary.json"),
      readPublic("ai/faq.json"),
      readPublic("ai/service.json"),
      readPublic(".well-known/ai.txt"),
    ].join("\n");

    expect(content).not.toMatch(/\b(?:Monthly|Annual|Builder|Elite|FiveM AI)\b/);
    expect(content).toContain("Membership");
    expect(content).toContain("VIP");
    expect(content).toContain("Enterprise");
  });

  it("uses FiveMCoach as the active entity without asserting unledgered relationships", () => {
    const content = [
      readPublic("ai/summary.json"),
      readPublic("ai/faq.json"),
      readPublic("ai/service.json"),
      readPublic(".well-known/ai.txt"),
      readPublic("llms.txt"),
      readPublic("llms-full.txt"),
    ].join("\n");

    expect(content).not.toContain("FiveM Coach by Quasar");
    expect(content).toContain("FiveMCoach");
    expect(content).not.toContain("same team");
    expect(content).not.toContain("related organizations");
    expect(content).not.toContain("Quasar Store");
  });

  it("does not advertise the unpublished statistics candidate", () => {
    const content = [
      readPublic("ai/summary.json"),
      readPublic("ai/faq.json"),
      readPublic("ai/service.json"),
      readPublic(".well-known/ai.txt"),
      readPublic("llms.txt"),
      readPublic("llms-full.txt"),
    ].join("\n");

    expect(content).not.toContain("/blog/fivem-server-statistics");
  });
});
