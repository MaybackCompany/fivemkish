import { afterEach, describe, expect, it } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const fixtures: string[] = [];

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), "fivemcoach-ecosystem-"));
  fixtures.push(root);
  cpSync(path.join(process.cwd(), "ecosystem.config.js"), path.join(root, "ecosystem.config.js"));
  mkdirSync(path.join(root, "scripts", "lib"), { recursive: true });
  cpSync(
    path.join(process.cwd(), "scripts", "lib", "build-contract.js"),
    path.join(root, "scripts", "lib", "build-contract.js"),
  );
  writeFileSync(path.join(root, ".env.production"), "RUNTIME_ENV_SENTINEL=loaded-from-repo\n");
  return root;
}

function build(root: string, name: string, buildId = "fixture") {
  const dir = path.join(root, name);
  const nextDir = path.join(dir, "release", ".next");
  const releaseDir = path.join(dir, "release");
  mkdirSync(path.join(nextDir, "server"), { recursive: true });
  mkdirSync(path.join(nextDir, "static", buildId), { recursive: true });
  mkdirSync(path.join(dir, "release", "public"), { recursive: true });
  writeFileSync(path.join(dir, "release", "public", "llms.txt"), "fixture public\n");
  for (const file of [
    "BUILD_ID",
    "build-manifest.json",
    "prerender-manifest.json",
    "routes-manifest.json",
    "server/app-paths-manifest.json",
    "required-server-files.json",
    `static/${buildId}/_buildManifest.js`,
    `static/${buildId}/_ssgManifest.js`,
  ]) {
    const body = file === "required-server-files.json"
      ? '{"config":{"poweredByHeader":false,"htmlLimitedBots":"fixture-bot"}}\n'
      : file.endsWith(".json")
        ? "{}\n"
        : `${buildId}\n`;
    writeFileSync(path.join(nextDir, file), body);
  }
  for (const file of [
    "scripts/cron-runner.mjs",
    "scripts/check-seo-urls.mjs",
    "scripts/lib/runtime-build.mjs",
    "scripts/lib/build-contract.js",
    "src/lib/legacy-redirects.ts",
  ]) {
    mkdirSync(path.dirname(path.join(releaseDir, file)), { recursive: true });
    writeFileSync(path.join(releaseDir, file), `fixture ${file}\n`);
  }
}

function selectedBuild(root: string) {
  return spawnSync(
    process.execPath,
    ["-e", "const c=require('./ecosystem.config.js');process.stdout.write(c.apps[0].env.NEXT_DIST_DIR)"],
    { cwd: root, encoding: "utf8" },
  );
}

function selectedApp(root: string) {
  return spawnSync(
    process.execPath,
    ["-e", "const c=require('./ecosystem.config.js');process.stdout.write(JSON.stringify(c.apps[0]))"],
    { cwd: root, encoding: "utf8" },
  );
}

function selectedCron(root: string) {
  return spawnSync(
    process.execPath,
    ["-e", "const c=require('./ecosystem.config.js');process.stdout.write(JSON.stringify(c.apps[1]))"],
    { cwd: root, encoding: "utf8" },
  );
}

afterEach(() => {
  for (const root of fixtures.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("PM2 build selection", () => {
  it("starts Next from the selected release root so public rotates with the build", () => {
    const root = fixture();
    build(root, ".next-build8");
    mkdirSync(path.join(root, ".deploy"));
    writeFileSync(path.join(root, ".deploy", "live-build"), ".next-build8\n");

    const result = selectedApp(root);
    expect(result.status).toBe(0);
    const app = JSON.parse(result.stdout);
    expect(app.cwd).toBe(realpathSync(root));
    expect(app.args).toBe("start .next-build8/release -p 3001");
    expect(app.node_args).toBe("--env-file=.env.production");
    expect(app.env).not.toHaveProperty("NEXT_DIST_DIR");
    expect(JSON.parse(app.env.__NEXT_PRIVATE_STANDALONE_CONFIG)).toMatchObject({
      distDir: ".next",
      distDirRoot: ".next",
      poweredByHeader: false,
      htmlLimitedBots: "fixture-bot",
    });

    const envProbe = spawnSync(
      process.execPath,
      [app.node_args, "-e", "process.stdout.write(process.env.RUNTIME_ENV_SENTINEL ?? '')"],
      { cwd: root, encoding: "utf8" },
    );
    expect(envProbe.status).toBe(0);
    expect(envProbe.stdout).toBe("loaded-from-repo");

    const cronResult = selectedCron(root);
    expect(cronResult.status).toBe(0);
    const cron = JSON.parse(cronResult.stdout);
    expect(cron.script).toBe(".next-build8/release/scripts/cron-runner.mjs");
    expect(cron.cwd).toBe(realpathSync(root));
    expect(cron.node_args).toBe("--env-file=.env.production");
    expect(cron.env).toMatchObject({ NODE_ENV: "production", QA_DIST_DIR: ".." });
  });

  it("rejects a live pointer whose build is missing a selected manifest", () => {
    const root = fixture();
    build(root, ".next-build8");
    rmSync(path.join(root, ".next-build8", "release", ".next", "static", "fixture", "_ssgManifest.js"));
    mkdirSync(path.join(root, ".deploy"));
    writeFileSync(path.join(root, ".deploy", "live-build"), ".next-build8\n");

    const result = selectedBuild(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("Invalid or incomplete deployment pointer");
  });
});
