import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import {
  buildAiJsonFiles,
  buildAiTxt,
  buildLlmsFullTxt,
  buildLlmsTxt,
} from "@/lib/ai-discovery";
import { TOPIC_CLUSTERS } from "@/lib/content-launch-policy";
import { indexablePublicPages } from "@/lib/public-page-registry";
import { PUBLIC_SITE_UPDATED_AT } from "@/lib/brand";
import { PUBLIC_PLAN_PAGES } from "@/lib/offer-pages";

describe("truthful AI discovery files", () => {
  it("keeps the legacy generator entrypoint on the canonical discovery output", () => {
    execFileSync(process.execPath, ["scripts/gen-llms-txt.mjs"], {
      cwd: process.cwd(),
      stdio: "pipe",
    });

    expect(readFileSync("public/llms.txt", "utf8")).toBe(buildLlmsTxt());
    expect(readFileSync("public/llms-full.txt", "utf8")).toBe(buildLlmsFullTxt());
    expect(readFileSync("public/.well-known/ai.txt", "utf8")).toBe(buildAiTxt());
  });

  it("derives canonical pages and authority guides from the launch graph", () => {
    const llms = buildLlmsTxt();
    for (const page of indexablePublicPages()) {
      expect(llms).toContain(`https://fivemcoach.com${page.path === "/" ? "/" : page.path}`);
    }
    for (const cluster of TOPIC_CLUSTERS) {
      expect(llms).toContain(`https://fivemcoach.com${cluster.pillarPath}`);
    }
  });

  it("states exact offers and excludes unsupported legacy proof", () => {
    const content = `${buildLlmsTxt()}\n${buildLlmsFullTxt()}\n${buildAiTxt()}\n${JSON.stringify(buildAiJsonFiles())}`;
    expect(content).toContain("€49 monthly or €399 yearly");
    expect(content).toContain("€199 monthly or €1,669 yearly");
    expect(content).not.toMatch(/60,?000|30,?000|6x|Tebex Legend|#1 FiveM/i);
    expect(content).not.toMatch(/Builder|Elite/);
  });

  it("defines the product as learning plus bounded AI answers, private guidance, and scoped implementation", () => {
    const content = `${buildLlmsTxt()}\n${buildLlmsFullTxt()}\n${JSON.stringify(buildAiJsonFiles())}`;

    expect(content).toContain("AI answers for routine questions");
    expect(content).toContain("private guidance for project-specific decisions");
    expect(content).toContain("separately scoped implementation");
    expect(content).not.toMatch(/unlimited AI|AI replaces|guaranteed AI answers/i);
  });

  it("derives the Membership inclusion line from the shipped plan without selling AI or CLI", () => {
    const membership = PUBLIC_PLAN_PAGES.membership;
    const line = buildLlmsTxt()
      .split("\n")
      .find((value) => value.startsWith(`- ${membership.publicName}:`));

    expect(line).toBeTruthy();
    for (const feature of membership.features.slice(0, 5)) {
      expect(line).toContain(feature);
    }
    expect(line).not.toMatch(/\b(?:AI|CLI)\b/i);
  });

  it("attributes every machine-readable offer to approved evidence and its canonical page", () => {
    for (const offer of buildAiJsonFiles()["service.json"].offers) {
      expect(offer.url).toMatch(/^https:\/\/fivemcoach\.com\/plans\//);
      expect(offer).toHaveProperty("evidenceIds");
      expect((offer as typeof offer & { evidenceIds?: readonly string[] }).evidenceIds?.length).toBeGreaterThan(0);
    }
  });

  it("uses the canonical material review date across every AI artifact", () => {
    expect(PUBLIC_SITE_UPDATED_AT).toBe("2026-08-21");
    const output = `${buildLlmsTxt()}\n${buildLlmsFullTxt()}\n${buildAiTxt()}\n${JSON.stringify(buildAiJsonFiles())}`;
    expect(output).not.toContain("2026-08-20");
    expect(output.match(/2026-08-21/g)?.length).toBeGreaterThanOrEqual(5);
  });

  it("keeps checked-in discovery artifacts exactly synchronized with the canonical graph", () => {
    expect(readFileSync("public/llms.txt", "utf8")).toBe(buildLlmsTxt());
    expect(readFileSync("public/llms-full.txt", "utf8")).toBe(buildLlmsFullTxt());
    expect(readFileSync("public/.well-known/ai.txt", "utf8")).toBe(buildAiTxt());
    for (const [name, value] of Object.entries(buildAiJsonFiles())) {
      expect(readFileSync(`public/ai/${name}`, "utf8")).toBe(
        `${JSON.stringify(value, null, 2)}\n`,
      );
    }
  });
});
