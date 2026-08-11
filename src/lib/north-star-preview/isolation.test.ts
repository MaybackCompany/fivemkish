import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const SRC = join(ROOT, "src");
const PREVIEW_APP = join(SRC, "app", "[locale]", "admin", "north-star");
const PREVIEW_LIB = join(SRC, "lib", "north-star-preview");
const SERVER_EXPERIMENT_CSS = join(
  PREVIEW_APP,
  "server-owners",
  "server-owner-experiment.css",
);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(?:ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}

function normalized(path: string): string {
  return relative(ROOT, path).split(sep).join("/");
}

describe("north-star preview isolation", () => {
  it("keeps draft commercial configuration behind the admin preview boundary", () => {
    const importers = sourceFiles(SRC).filter((path) =>
      readFileSync(path, "utf8").includes("@/lib/north-star-preview/config"),
    );

    const escapedImporters = importers
      .filter((path) => !path.startsWith(PREVIEW_APP) && !path.startsWith(PREVIEW_LIB))
      .map(normalized);

    expect(escapedImporters).toEqual([]);
  });

  it("does not couple the draft config to production commerce, data, or entitlements", () => {
    const config = readFileSync(join(PREVIEW_LIB, "config.ts"), "utf8");

    expect(config).not.toMatch(/^\s*import\s/m);
    expect(config).not.toMatch(
      /@\/lib\/(?:pricing-matrix|offer-stack|access-control|billing)|@\/lib\/db|stripe|prisma|checkoutUrl|priceId|productId/i,
    );
  });

  it("keeps preview UI free of live actions and production data adapters", () => {
    const uiSource = sourceFiles(PREVIEW_APP)
      .filter((path) => !/\.(?:test|spec)\.tsx?$/.test(path))
      .map((path) => readFileSync(path, "utf8"))
      .join("\n");

    expect(uiSource).not.toMatch(/<form\b|\bfetch\s*\(|\btrackEvent\s*\(|href=["']\/checkout|href=["']\/apply/i);
    expect(uiSource).not.toMatch(
      /@\/(?:lib\/db|lib\/stripe|lib\/access-control|app\/api\/billing|components\/checkout)/i,
    );
  });

  it("keeps every literal preview navigation target inside the protected suite", () => {
    const uiSource = sourceFiles(PREVIEW_APP)
      .filter((path) => !/\.(?:test|spec)\.tsx?$/.test(path))
      .map((path) => readFileSync(path, "utf8"))
      .join("\n");
    const literalTargets = [...uiSource.matchAll(/href=["'](\/[^"']+)["']/g)].map(
      ([, href]) => href,
    );

    expect(literalTargets.length).toBeGreaterThan(0);
    expect(literalTargets.every((href) => href.startsWith("/admin/north-star"))).toBe(true);
  });

  it("scopes every Server Owner experiment selector beneath its protected root", () => {
    const css = readFileSync(SERVER_EXPERIMENT_CSS, "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    const selectorGroups = [...css.matchAll(/([^{}]+)\{/g)]
      .map(([, prelude]) => prelude.trim())
      .filter((prelude) => !prelude.startsWith("@"));
    const experimentSelectors = selectorGroups
      .flatMap((group) => group.split(","))
      .map((selector) => selector.trim())
      .filter((selector) => selector.includes(".sxo-"));

    expect(experimentSelectors.length).toBeGreaterThan(0);
    expect(
      experimentSelectors.filter(
        (selector) => !selector.includes(".ns-server-experiment"),
      ),
    ).toEqual([]);
    expect(css).not.toMatch(/(^|[,{]\s*)(?::root|html\b|body\b)/m);
    expect(css).not.toMatch(/--sxo-(?:blue|green)|#0866d5|#0054ba/i);
    expect(css).toContain("--sxo-accent: var(--orange)");
  });
});

