import { afterEach, describe, expect, it } from "vitest";
import { chmodSync, cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const fixtures: string[] = [];

function executable(file: string, body: string) {
  writeFileSync(file, `#!/usr/bin/env bash\nset -eu\n${body}`);
  chmodSync(file, 0o755);
}

function completeBuild(root: string, name: string, publicBody = "previous public\n") {
  const dir = path.join(root, name);
  const nextDir = path.join(dir, "release", ".next");
  const releaseDir = path.join(dir, "release");
  const buildId = "fixture";
  mkdirSync(path.join(nextDir, "server"), { recursive: true });
  mkdirSync(path.join(nextDir, "static", buildId), { recursive: true });
  mkdirSync(path.join(dir, "release", "public"), { recursive: true });
  writeFileSync(path.join(dir, "release", "public", "llms.txt"), publicBody);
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
      ? '{"config":{"poweredByHeader":false}}\n'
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
    writeFileSync(path.join(releaseDir, file), `previous ${file}\n`);
  }
}

function createFixture() {
  const root = mkdtempSync(path.join(tmpdir(), "fivemcoach-deploy-"));
  fixtures.push(root);
  const scripts = path.join(root, "scripts");
  const scriptsLib = path.join(scripts, "lib");
  const bin = path.join(root, "fake-bin");
  mkdirSync(scriptsLib, { recursive: true });
  mkdirSync(bin);
  cpSync(path.join(process.cwd(), "scripts", "deploy.sh"), path.join(scripts, "deploy.sh"));
  const buildContract = path.join(process.cwd(), "scripts", "lib", "build-contract.js");
  cpSync(buildContract, path.join(scriptsLib, "build-contract.js"));
  writeFileSync(path.join(scripts, "cron-runner.mjs"), "candidate cron\n");
  writeFileSync(path.join(scripts, "check-seo-urls.mjs"), "candidate seo\n");
  writeFileSync(path.join(scriptsLib, "runtime-build.mjs"), "candidate runtime\n");
  mkdirSync(path.join(root, "src", "lib"), { recursive: true });
  writeFileSync(path.join(root, "src", "lib", "legacy-redirects.ts"), "candidate redirects\n");
  chmodSync(path.join(scripts, "deploy.sh"), 0o755);

  writeFileSync(path.join(root, "ecosystem.config.js"), 'module.exports={apps:[{args:"start -p 3001"}]};\n');
  writeFileSync(path.join(root, ".env.production"), "DATABASE_URL=postgresql://user:pass@db:5432/app\n");
  mkdirSync(path.join(root, "public"));
  writeFileSync(path.join(root, "public", "llms.txt"), "candidate public\n");
  completeBuild(root, ".next-build1");
  mkdirSync(path.join(root, ".deploy"));
  writeFileSync(path.join(root, ".deploy", "live-build"), ".next-build1\n");

  executable(
    path.join(bin, "git"),
    `
if [ "\${1:-}" = "status" ]; then exit 0; fi
if [ "\${1:-}" = "rev-parse" ]; then
  case "\${2:-}" in
    HEAD) echo "0123456789abcdef0123456789abcdef01234567" ;;
    --short) echo "01234567" ;;
    --abbrev-ref) echo "main" ;;
    *) exit 2 ;;
  esac
  exit 0
fi
exit 2
`,
  );
  executable(
    path.join(bin, "pnpm"),
    `
echo "pnpm $*" >> "$FAKE_LOG"
if [ "\${1:-}" = "exec" ]; then
  [ "\${FAKE_SCHEMA_FAIL:-0}" = "1" ] && exit 1
  exit 0
fi
if [ "\${1:-}" = "run" ] && [ "\${2:-}" = "build" ]; then
  printf 'post-prebuild public\n' > public/llms.txt
  mkdir -p "$NEXT_DIST_DIR/server" "$NEXT_DIST_DIR/static/fixture"
  printf 'fixture\n' > "$NEXT_DIST_DIR/BUILD_ID"
  printf '{}\n' > "$NEXT_DIST_DIR/build-manifest.json"
  printf '{}\n' > "$NEXT_DIST_DIR/prerender-manifest.json"
  printf '{}\n' > "$NEXT_DIST_DIR/routes-manifest.json"
  [ "\${FAKE_MISSING_SELECTED_MANIFEST:-0}" = "1" ] || printf '{}\n' > "$NEXT_DIST_DIR/server/app-paths-manifest.json"
  printf '{"config":{"poweredByHeader":false}}\n' > "$NEXT_DIST_DIR/required-server-files.json"
  printf 'fixture\n' > "$NEXT_DIST_DIR/static/fixture/_buildManifest.js"
  printf 'fixture\n' > "$NEXT_DIST_DIR/static/fixture/_ssgManifest.js"
  exit 0
fi
if [ "\${1:-}" = "seo:urls" ]; then
  [ "\${FAKE_STALE_SERVED_CANDIDATE:-0}" = "1" ] && exit 1
  exit 0
fi
if [ "\${1:-}" = "indexnow:changed" ]; then exit 0; fi
exit 2
`,
  );
  executable(path.join(bin, "pm2"), 'echo "pm2 $*" >> "$FAKE_LOG"\nexit 0\n');
  executable(
    path.join(bin, "curl"),
    `
echo "curl $*" >> "$FAKE_LOG"
if [ "\${FAKE_CURL_FAIL_CANDIDATE:-0}" = "1" ] && [ "$(tr -d '\\r\\n' < .deploy/live-build)" = ".next-build2" ]; then
  exit 22
fi
exit 0
`,
  );

  return { root, bin, log: path.join(root, "commands.log") };
}

function deploy(
  fixture: ReturnType<typeof createFixture>,
  extraEnv: Record<string, string> = {},
) {
  return spawnSync("bash", ["scripts/deploy.sh", ".next-build2"], {
    cwd: fixture.root,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${fixture.bin}:${process.env.PATH ?? ""}`,
      FAKE_LOG: fixture.log,
      DEPLOY_HEALTH_ATTEMPTS: "1",
      DEPLOY_HEALTH_DELAY_SECONDS: "0",
      ...extraEnv,
    },
  });
}

afterEach(() => {
  for (const fixture of fixtures.splice(0)) rmSync(fixture, { recursive: true, force: true });
});

describe("production deploy gates", () => {
  it("stops before build and promotion when schema sync fails", () => {
    const fixture = createFixture();
    const result = deploy(fixture, { FAKE_SCHEMA_FAIL: "1" });

    expect(result.status).toBe(1);
    expect(readFileSync(path.join(fixture.root, ".deploy", "live-build"), "utf8").trim()).toBe(
      ".next-build1",
    );
    const commands = readFileSync(fixture.log, "utf8");
    expect(commands).toContain("pnpm exec prisma db push");
    expect(commands).not.toContain("pnpm run build");
    expect(commands).not.toContain("pm2 restart");
  });

  it("restores and verifies the previous build when candidate health fails", () => {
    const fixture = createFixture();
    const result = deploy(fixture, { FAKE_CURL_FAIL_CANDIDATE: "1" });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("rollback complete");
    expect(readFileSync(path.join(fixture.root, ".deploy", "live-build"), "utf8").trim()).toBe(
      ".next-build1",
    );
    expect(
      readFileSync(path.join(fixture.root, ".next-build1", "release", "public", "llms.txt"), "utf8"),
    ).toBe("previous public\n");
    expect(
      readFileSync(path.join(fixture.root, ".next-build2", "release", "public", "llms.txt"), "utf8"),
    ).toBe("post-prebuild public\n");
    const commands = readFileSync(fixture.log, "utf8");
    expect(commands.match(/pm2 restart/g)).toHaveLength(2);
    expect(commands.match(/curl /g)).toHaveLength(3);
  });

  it("records live and rollback pointers only after candidate health succeeds", () => {
    const fixture = createFixture();
    const result = deploy(fixture);

    expect(result.status).toBe(0);
    expect(readFileSync(path.join(fixture.root, ".deploy", "live-build"), "utf8").trim()).toBe(
      ".next-build2",
    );
    expect(readFileSync(path.join(fixture.root, ".deploy", "previous-build"), "utf8").trim()).toBe(
      ".next-build1",
    );
    expect(
      readFileSync(path.join(fixture.root, ".next-build2", "release", "public", "llms.txt"), "utf8"),
    ).toBe("post-prebuild public\n");
    expect(lstatSync(path.join(fixture.root, ".next-build2", "release", ".next")).isDirectory()).toBe(true);
    expect(readFileSync(path.join(fixture.root, ".next-build2", "release", ".next", "BUILD_ID"), "utf8")).toBe("fixture\n");
    expect(
      readFileSync(
        path.join(fixture.root, ".next-build2", "release", "scripts", "cron-runner.mjs"),
        "utf8",
      ),
    ).toBe("candidate cron\n");
    const commands = readFileSync(fixture.log, "utf8");
    expect(commands.match(/pm2 restart/g)).toHaveLength(1);
    expect(commands.match(/curl /g)).toHaveLength(2);
    expect(commands).toContain("http://127.0.0.1:3001/api/health/ready");
    expect(commands.indexOf("pnpm seo:urls http://127.0.0.1:3001")).toBeGreaterThan(
      commands.indexOf("pm2 restart ecosystem.config.js --update-env"),
    );
    expect(commands.indexOf("pnpm indexnow:changed")).toBeGreaterThan(
      commands.indexOf("pnpm seo:urls http://127.0.0.1:3001"),
    );
  });

  it("rejects a candidate missing any selected manifest before promotion", () => {
    const fixture = createFixture();
    const result = deploy(fixture, { FAKE_MISSING_SELECTED_MANIFEST: "1" });

    expect(result.status).toBe(1);
    expect(readFileSync(path.join(fixture.root, ".deploy", "live-build"), "utf8").trim()).toBe(
      ".next-build1",
    );
    const commands = readFileSync(fixture.log, "utf8");
    expect(commands).not.toContain("pm2 restart");
    expect(commands).not.toContain("indexnow:changed");
  });

  it("rolls back a candidate whose restarted origin serves stale manifests", () => {
    const fixture = createFixture();
    const result = deploy(fixture, { FAKE_STALE_SERVED_CANDIDATE: "1" });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain("rollback complete");
    expect(readFileSync(path.join(fixture.root, ".deploy", "live-build"), "utf8").trim()).toBe(
      ".next-build1",
    );
    const commands = readFileSync(fixture.log, "utf8");
    expect(commands).toContain("pnpm seo:urls http://127.0.0.1:3001");
    expect(commands).not.toContain("indexnow:changed");
  });
});
