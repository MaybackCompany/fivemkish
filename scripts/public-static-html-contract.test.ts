import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function staticHtmlFiles(root: string): string[] {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(root, entry.name);
    if (entry.isDirectory()) return staticHtmlFiles(file);
    return /\.html?$/i.test(entry.name) ? [file] : [];
  });
}

describe("public static HTML truth boundary", () => {
  it("keeps every static HTML file non-indexable and free of retired offers", () => {
    const publicRoot = path.join(process.cwd(), "public");
    const files = staticHtmlFiles(publicRoot);
    const retired =
      /FiveM Coach by Quasar|\b(?:Builder|Elite)\b|Most popular|\$97|\$249|\$2,?800|90-day growth map|weekly founder coaching|free[^.]{0,30}2-minute scan/i;

    expect(files.map((file) => path.relative(publicRoot, file))).not.toContain(
      "_brand-preview.html",
    );
    for (const file of files) {
      const html = readFileSync(file, "utf8");
      expect(html, file).toMatch(
        /<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i,
      );
      expect(html, file).not.toMatch(retired);
    }
  });
});
