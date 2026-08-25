import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { FAQ_ITEMS } from "../src/data/faq";
import { writeSupportCorpus } from "./export-support-corpus";

const fixtures: string[] = [];

afterEach(() => {
  for (const fixture of fixtures.splice(0)) rmSync(fixture, { recursive: true, force: true });
});

describe("support corpus publication boundary", () => {
  it("rejects incomplete answers before touching existing reviewed files", () => {
    const outDir = mkdtempSync(path.join(tmpdir(), "fivemcoach-support-corpus-"));
    fixtures.push(outDir);
    writeFileSync(path.join(outDir, "README.md"), "instructions\n");
    writeFileSync(path.join(outDir, "reviewed.md"), "reviewed\n");

    expect(() =>
      writeSupportCorpus(
        [{ id: "faq-q1", question: "Question?", answer: "", source: "faq", tags: [] }],
        outDir,
      ),
    ).toThrow(/answer/i);
    expect(readFileSync(path.join(outDir, "reviewed.md"), "utf8")).toBe("reviewed\n");
  });

  it("replaces stale generated Markdown only after every entry validates", () => {
    const outDir = mkdtempSync(path.join(tmpdir(), "fivemcoach-support-corpus-"));
    fixtures.push(outDir);
    writeFileSync(path.join(outDir, "README.md"), "instructions\n");
    writeFileSync(path.join(outDir, "stale.md"), "stale\n");

    expect(
      writeSupportCorpus(
        [
          {
            id: "approved-1",
            question: "How does support work?",
            answer: "Use the documented support channel for scoped guidance.",
            source: "dev_help",
            tags: ["support"],
          },
        ],
        outDir,
      ),
    ).toBe(1);
    expect(existsSync(path.join(outDir, "stale.md"))).toBe(false);
    expect(readFileSync(path.join(outDir, "README.md"), "utf8")).toBe("instructions\n");
    expect(readFileSync(path.join(outDir, "how-does-support-work.md"), "utf8")).toContain(
      "Use the documented support channel",
    );
  });

  it("keeps the repository corpus disabled while canonical FAQ answers are empty", () => {
    const corpusDir = path.join(process.cwd(), "docs", "support-faq");
    const generated = readdirMarkdown(corpusDir).filter((file) => file !== "README.md");

    expect(FAQ_ITEMS.some((item) => item.a.trim() === "")).toBe(true);
    expect(FAQ_ITEMS.map((item) => item.q).join(" ")).not.toMatch(/\b(?:Builder|Elite)\b/);
    expect(generated).toEqual([]);
    expect(readFileSync(path.join(corpusDir, "README.md"), "utf8")).toMatch(
      /disabled|not approved/i,
    );
  });
});

function readdirMarkdown(dir: string): string[] {
  return readdirSync(dir).filter((file) => file.endsWith(".md"));
}
