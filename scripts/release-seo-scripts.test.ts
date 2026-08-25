import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (file: string) => readFileSync(file, "utf8");

describe("release SEO runtime wiring", () => {
  it("binds every runtime checker to the shared build proof", () => {
    for (const file of [
      "scripts/check-seo-urls.mjs",
      "scripts/seo-audit.mjs",
      "scripts/seo-crawl.mjs",
      "scripts/seo-browser-check.mjs",
      "scripts/seo-performance.mjs",
      "scripts/clean-launch-browser-qa.ts",
    ]) {
      expect(source(file), file).toContain("verifyRuntimeBuild");
    }
  });

  it("records build proof in every persisted browser/crawl/performance artifact", () => {
    for (const file of [
      "scripts/seo-crawl.mjs",
      "scripts/seo-performance.mjs",
      "scripts/clean-launch-browser-qa.ts",
    ]) {
      expect(source(file), file).toContain("buildEvidence");
    }
  });

  it("wires the comprehensive URL gate and maintained release-script lint", () => {
    const packageJson = JSON.parse(source("package.json"));
    expect(packageJson.scripts["seo:urls"]).toBe("node scripts/check-seo-urls.mjs");
    expect(packageJson.scripts.lint).toContain("eslint --no-ignore");
    for (const file of [
      "scripts/lib/build-contract.js",
      "scripts/lib/runtime-build.mjs",
      "scripts/check-seo-urls.mjs",
      "scripts/seo-audit.mjs",
      "scripts/seo-crawl.mjs",
      "scripts/seo-browser-check.mjs",
      "scripts/seo-performance.mjs",
      "scripts/clean-launch-browser-qa.ts",
    ]) {
      expect(packageJson.scripts.lint).toContain(file);
    }
  });

  it("runtime URL checks cover all discovery surfaces", () => {
    const check = source("scripts/check-seo-urls.mjs");
    for (const route of [
      "/robots.txt",
      "/rss.xml",
      "/llms.txt",
      "/llms-full.txt",
      "/.well-known/ai.txt",
    ]) {
      expect(check).toContain(route);
    }
    expect(check).toContain("public/ai");
  });

  it("documents Upstash as a fail-closed production requirement", () => {
    const example = source(".env.production.example");
    expect(example).toContain("Required in production: auth and public API throttling fails closed");
    expect(example).not.toMatch(/falls back to process-local/i);
  });
});
