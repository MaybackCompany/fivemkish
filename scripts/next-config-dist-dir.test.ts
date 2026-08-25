import { afterEach, describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PHASE_PRODUCTION_SERVER } from "next/constants";
import { RETRIEVAL_BOTS } from "../src/app/robots";
import { CRAWLER_UA } from "../src/lib/crawler-ua";
import { resolveDistDir } from "../next.config";
import configuredNext from "../next.config";

const fixtures: string[] = [];

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), "fivemcoach-next-config-"));
  fixtures.push(root);
  return root;
}

function build(root: string, name: string, complete = true) {
  const dir = path.join(root, name);
  const nextDir = path.join(dir, "release", ".next");
  const buildId = "fixture";
  mkdirSync(path.join(nextDir, "server"), { recursive: true });
  mkdirSync(path.join(nextDir, "static", buildId), { recursive: true });
  writeFileSync(path.join(nextDir, "BUILD_ID"), `${buildId}\n`);
  if (complete) {
    mkdirSync(path.join(dir, "release", "public"), { recursive: true });
    writeFileSync(path.join(dir, "release", "public", "llms.txt"), "fixture public\n");
    writeFileSync(path.join(nextDir, "build-manifest.json"), "{}\n");
    writeFileSync(path.join(nextDir, "prerender-manifest.json"), "{}\n");
    writeFileSync(path.join(nextDir, "routes-manifest.json"), "{}\n");
    writeFileSync(path.join(nextDir, "server", "app-paths-manifest.json"), "{}\n");
    writeFileSync(path.join(nextDir, "required-server-files.json"), '{"config":{}}\n');
    writeFileSync(path.join(nextDir, "static", buildId, "_buildManifest.js"), "fixture\n");
    writeFileSync(path.join(nextDir, "static", buildId, "_ssgManifest.js"), "fixture\n");
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
  for (const root of fixtures.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("Next.js production distDir selection", () => {
  it("uses the verified Webpack production builder", () => {
    const packageJson = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8"));

    expect(packageJson.scripts.build).toContain("next build --webpack");
  });

  it("uses the shared crawler policy for complete blocking HTML", async () => {
    const config = await configuredNext("phase-production-build");
    const htmlLimitedBots = config.htmlLimitedBots as RegExp;

    expect(htmlLimitedBots).toBe(CRAWLER_UA);
    expect(RETRIEVAL_BOTS.filter((bot) => !htmlLimitedBots.test(bot))).toEqual([]);
  });

  it("keeps the server sanitizer external so jsdom can resolve its runtime stylesheet", async () => {
    const config = await configuredNext("phase-production-build");
    expect(config.serverExternalPackages).toEqual(
      expect.arrayContaining(["isomorphic-dompurify", "jsdom"]),
    );
  });

  it("does not auto-select a rotated release when next start is run from the checkout", () => {
    const root = fixture();
    build(root, ".next-build8");
    build(root, ".next-build9", false);

    expect(resolveDistDir(PHASE_PRODUCTION_SERVER, root)).toBe(".next");
  });

  it("falls back to .next when no complete rotated build exists", () => {
    const root = fixture();
    build(root, ".next-build9", false);

    expect(resolveDistDir(PHASE_PRODUCTION_SERVER, root)).toBe(".next");
  });

  it("preserves an explicit build target during compilation", () => {
    vi.stubEnv("NEXT_DIST_DIR", ".next-build10");

    expect(resolveDistDir("phase-production-build", fixture())).toBe(".next-build10");
  });
});
