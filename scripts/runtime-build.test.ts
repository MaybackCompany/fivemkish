import { afterEach, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  classifyExpectedEnvironment503,
  loadRuntimeBuildEvidence,
  verifyRuntimeBuild,
} from "./lib/runtime-build.mjs";

const fixtures: string[] = [];
const env = (values: Record<string, string> = {}) => ({ NODE_ENV: "test" as const, ...values });

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), "fivemcoach-runtime-build-"));
  fixtures.push(root);
  return root;
}

function completeBuild(root: string, name = ".next-test", buildId = "build-fixture") {
  const distDir = path.join(root, name);
  const nextDir = path.join(distDir, "release", ".next");
  const releaseDir = path.join(distDir, "release");
  const staticDir = path.join(nextDir, "static", buildId);
  mkdirSync(path.join(nextDir, "server"), { recursive: true });
  mkdirSync(staticDir, { recursive: true });
  mkdirSync(path.join(distDir, "release", "public", "ai"), { recursive: true });
  writeFileSync(path.join(distDir, "release", "public", "llms.txt"), "fixture public\n");
  writeFileSync(path.join(distDir, "release", "public", "ai", "summary.json"), "{}\n");
  const files: Record<string, string> = {
    BUILD_ID: `${buildId}\n`,
    "build-manifest.json": '{"pages":{"/":[]}}\n',
    "prerender-manifest.json": '{"version":4,"routes":{}}\n',
    "routes-manifest.json": '{"version":3,"redirects":[]}\n',
    "server/app-paths-manifest.json": '{"/page":"app/page.js"}\n',
    "required-server-files.json": '{"config":{"poweredByHeader":false}}\n',
    [`static/${buildId}/_buildManifest.js`]: "self.__BUILD_MANIFEST={};\n",
    [`static/${buildId}/_ssgManifest.js`]: "self.__SSG_MANIFEST=new Set;\n",
  };
  for (const [file, body] of Object.entries(files)) {
    writeFileSync(path.join(nextDir, file), body);
  }
  const operationalFiles = [
    "scripts/cron-runner.mjs",
    "scripts/check-seo-urls.mjs",
    "scripts/lib/runtime-build.mjs",
    "scripts/lib/build-contract.js",
    "src/lib/legacy-redirects.ts",
  ];
  for (const file of operationalFiles) {
    mkdirSync(path.dirname(path.join(releaseDir, file)), { recursive: true });
    writeFileSync(path.join(releaseDir, file), `fixture ${file}\n`);
  }
  return { distDir, nextDir, files, operationalFiles };
}

afterEach(() => {
  for (const root of fixtures.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("runtime build evidence", () => {
  it("requires one explicit QA/NEXT dist directory and reads every complete manifest", async () => {
    const root = fixture();
    completeBuild(root);

    await expect(loadRuntimeBuildEvidence({ cwd: root, env: env() })).rejects.toThrow(
      /QA_DIST_DIR or NEXT_DIST_DIR/,
    );
    await expect(
      loadRuntimeBuildEvidence({
        cwd: root,
        env: env({ QA_DIST_DIR: ".next-a", NEXT_DIST_DIR: ".next-b" }),
      }),
    ).rejects.toThrow(/different build directories/);

    const evidence = await loadRuntimeBuildEvidence({
      cwd: root,
      env: env({ QA_DIST_DIR: ".next-test" }),
    });
    expect(evidence).toMatchObject({
      distDir: ".next-test",
      buildId: "build-fixture",
    });
    expect(evidence.localManifestFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(evidence.publicManifestFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(evidence.publicSnapshotFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(evidence.operationalSnapshotFingerprint).toMatch(/^[a-f0-9]{64}$/);
    expect(evidence.releaseNextDir).toBe(".next-test/release/.next");
    expect(evidence.releasePublicDir).toBe(".next-test/release/public");
    expect(evidence.manifests).toEqual([
      "build-manifest.json",
      "prerender-manifest.json",
      "routes-manifest.json",
      "server/app-paths-manifest.json",
      "required-server-files.json",
      "static/build-fixture/_buildManifest.js",
      "static/build-fixture/_ssgManifest.js",
    ]);
  });

  it("rejects an incomplete build and changes the fingerprint when a manifest changes", async () => {
    const root = fixture();
    const { distDir, nextDir } = completeBuild(root);
    const buildEnv = env({ NEXT_DIST_DIR: ".next-test" });
    const first = await loadRuntimeBuildEvidence({ cwd: root, env: buildEnv });

    writeFileSync(path.join(nextDir, "routes-manifest.json"), '{"version":3,"redirects":[1]}\n');
    const changed = await loadRuntimeBuildEvidence({ cwd: root, env: buildEnv });
    expect(changed.localManifestFingerprint).not.toBe(first.localManifestFingerprint);

    writeFileSync(path.join(distDir, "release", "public", "llms.txt"), "changed public\n");
    const changedPublic = await loadRuntimeBuildEvidence({ cwd: root, env: buildEnv });
    expect(changedPublic.publicSnapshotFingerprint).not.toBe(first.publicSnapshotFingerprint);

    rmSync(path.join(nextDir, "prerender-manifest.json"));
    await expect(loadRuntimeBuildEvidence({ cwd: root, env: buildEnv })).rejects.toThrow(
      /prerender-manifest\.json/,
    );
  });

  it("rejects a symlinked public snapshot", async () => {
    const root = fixture();
    const { distDir } = completeBuild(root);
    const publicDir = path.join(distDir, "release", "public");
    const sharedPublic = path.join(root, "shared-public");
    mkdirSync(sharedPublic);
    writeFileSync(path.join(sharedPublic, "llms.txt"), "mutable public\n");
    rmSync(publicDir, { recursive: true });
    symlinkSync(sharedPublic, publicDir, process.platform === "win32" ? "junction" : "dir");

    await expect(
      loadRuntimeBuildEvidence({
        cwd: root,
        env: env({ QA_DIST_DIR: ".next-test" }),
      }),
    ).rejects.toThrow(/release\/public must be a physical directory/);
  });

  it("rejects a release missing its selected scheduler", async () => {
    const root = fixture();
    const { distDir } = completeBuild(root);
    rmSync(path.join(distDir, "release", "scripts", "cron-runner.mjs"));

    await expect(
      loadRuntimeBuildEvidence({
        cwd: root,
        env: env({ QA_DIST_DIR: ".next-test" }),
      }),
    ).rejects.toThrow(/release\/scripts\/cron-runner\.mjs/);
  });

  it("proves the target serves the exact local public build and SSG manifests", async () => {
    const root = fixture();
    const { files } = completeBuild(root);
    const seen: string[] = [];
    const evidence = await verifyRuntimeBuild("http://127.0.0.1:3999", {
      cwd: root,
      env: env({ QA_DIST_DIR: ".next-test" }),
      fetchImpl: async (input: string | URL | Request) => {
        const url = String(input);
        seen.push(url);
        const file = url.endsWith("/_buildManifest.js")
          ? "static/build-fixture/_buildManifest.js"
          : "static/build-fixture/_ssgManifest.js";
        return new Response(files[file], { status: 200 });
      },
    });

    expect(seen).toEqual([
      "http://127.0.0.1:3999/_next/static/build-fixture/_buildManifest.js",
      "http://127.0.0.1:3999/_next/static/build-fixture/_ssgManifest.js",
    ]);
    expect(evidence.servedPublicManifestFingerprint).toBe(
      evidence.publicManifestFingerprint,
    );

    await expect(
      verifyRuntimeBuild("http://127.0.0.1:3999", {
        cwd: root,
        env: env({ QA_DIST_DIR: ".next-test" }),
        fetchImpl: async () => new Response("stale build", { status: 200 }),
      }),
    ).rejects.toThrow(/does not serve the requested build/);
  });
});

describe("environment-only response classification", () => {
  const valid = {
    url: "http://127.0.0.1:3999/api/banner",
    status: 503,
    body: '{"error":"Request throttling is not configured."}',
    retryAfter: "60",
  };

  it("accepts only an allowlisted endpoint with the exact body and retry header", () => {
    expect(classifyExpectedEnvironment503(valid)).toBe(true);
    expect(classifyExpectedEnvironment503({ ...valid, url: "http://127.0.0.1:3999/api/other" })).toBe(false);
    expect(classifyExpectedEnvironment503({ ...valid, body: '{"error":"Database failed"}' })).toBe(false);
    expect(classifyExpectedEnvironment503({ ...valid, retryAfter: null })).toBe(false);
    expect(classifyExpectedEnvironment503({ ...valid, status: 500 })).toBe(false);
  });
});
