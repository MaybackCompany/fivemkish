import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const LOCALES = ["en", "es", "fr"] as const;

function homeV3(locale: (typeof LOCALES)[number]): unknown {
  const raw = JSON.parse(
    readFileSync(join(process.cwd(), "src", "messages", `${locale}.json`), "utf8"),
  );
  return raw.homeV3;
}

function leaves(node: unknown, path = "", out = new Map<string, string>()): Map<string, string> {
  if (typeof node === "string") {
    out.set(path, node);
  } else if (node && typeof node === "object") {
    for (const [key, value] of Object.entries(node)) {
      leaves(value, path ? `${path}.${key}` : key, out);
    }
  }
  return out;
}

const placeholders = (text: string) => [...text.matchAll(/\{([\w]+)\}/g)].map((match) => match[1]).sort();

describe("Home V3 localized copy", () => {
  it("lands the same complete namespace in English, Spanish, and French", () => {
    const baseline = leaves(homeV3("en"));
    expect(baseline.size).toBeGreaterThan(40);

    for (const locale of LOCALES.slice(1)) {
      const localized = leaves(homeV3(locale));
      expect([...localized.keys()]).toEqual([...baseline.keys()]);
      for (const [key, english] of baseline) {
        expect(placeholders(localized.get(key) ?? ""), `${locale}:${key}`).toEqual(
          placeholders(english),
        );
      }
    }
  });

  it("keeps English marketing copy free of em dashes", () => {
    for (const [key, value] of leaves(homeV3("en"))) {
      expect(value, key).not.toContain("—");
    }
  });

  it("uses the specified month-full message and Checkup next step", () => {
    const messages = JSON.parse(
      readFileSync(join(process.cwd(), "src", "messages", "en.json"), "utf8"),
    );
    expect(messages.xraySlots.full).toContain("deliver by hand");
    expect(messages.xraySlots.full).toContain("Slots reopen on {opensAt}.");
    expect(messages.homeV3.hero.fullNextStep).toBe(
      "Meanwhile: run the free Server Checkup. 6 questions, no account.",
    );
    expect(messages.homeV3.closing.fullNextStep).toBe(
      messages.homeV3.hero.fullNextStep,
    );
  });
});

