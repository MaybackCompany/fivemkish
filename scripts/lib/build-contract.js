const fs = require("node:fs");
const path = require("node:path");

const BUILD_NAME = /^\.next-build\d+$/;
const JSON_MANIFESTS = [
  "build-manifest.json",
  "prerender-manifest.json",
  "routes-manifest.json",
  "server/app-paths-manifest.json",
  "required-server-files.json",
];
const RELEASE_ROOT = "release";
const RELEASE_NEXT = `${RELEASE_ROOT}/.next`;
const RELEASE_PUBLIC = `${RELEASE_ROOT}/public`;
const OPERATIONAL_FILES = [
  "scripts/cron-runner.mjs",
  "scripts/check-seo-urls.mjs",
  "scripts/lib/runtime-build.mjs",
  "scripts/lib/build-contract.js",
  "src/lib/legacy-redirects.ts",
];

function requiredBuildManifests(buildId) {
  return [
    ...JSON_MANIFESTS,
    `static/${buildId}/_buildManifest.js`,
    `static/${buildId}/_ssgManifest.js`,
  ];
}

function inspectCompleteBuild(rootDir, name) {
  if (typeof name !== "string" || name.length === 0) throw new Error("Build directory is required");
  const distDir = path.resolve(rootDir, name);
  const nextDir = path.join(distDir, RELEASE_NEXT);
  if (!fs.lstatSync(nextDir).isDirectory()) {
    throw new Error(`${name}/${RELEASE_NEXT} must be a physical directory`);
  }
  const buildId = fs.readFileSync(path.join(nextDir, "BUILD_ID"), "utf8").trim();
  if (!/^[A-Za-z0-9_-]+$/.test(buildId)) throw new Error(`${name}/BUILD_ID is empty or unsafe`);

  const manifests = requiredBuildManifests(buildId);
  for (const manifest of manifests) {
    const body = fs.readFileSync(path.join(nextDir, manifest));
    if (body.length === 0) throw new Error(`${name}/${manifest} is empty`);
    if (JSON_MANIFESTS.includes(manifest)) JSON.parse(body.toString("utf8"));
  }

  if (!fs.lstatSync(path.join(distDir, RELEASE_PUBLIC)).isDirectory()) {
    throw new Error(`${name}/${RELEASE_PUBLIC} must be a physical directory`);
  }
  if (fs.readFileSync(path.join(distDir, RELEASE_PUBLIC, "llms.txt")).length === 0) {
    throw new Error(`${name}/${RELEASE_PUBLIC}/llms.txt is empty`);
  }
  for (const file of OPERATIONAL_FILES) {
    const releaseFile = path.join(distDir, RELEASE_ROOT, file);
    if (!fs.lstatSync(releaseFile).isFile()) {
      throw new Error(`${name}/${RELEASE_ROOT}/${file} must be a physical file`);
    }
    if (fs.readFileSync(releaseFile).length === 0) {
      throw new Error(`${name}/${RELEASE_ROOT}/${file} is empty`);
    }
  }

  const runtimeFiles = JSON.parse(
    fs.readFileSync(path.join(nextDir, "required-server-files.json"), "utf8"),
  );
  if (!runtimeFiles.config || typeof runtimeFiles.config !== "object") {
    throw new Error(`${name}/${RELEASE_NEXT}/required-server-files.json has no runtime config`);
  }

  return {
    buildId,
    manifests,
    releaseRoot: path.join(name, RELEASE_ROOT),
    releaseNextDir: path.join(name, RELEASE_NEXT),
    releasePublicDir: path.join(name, RELEASE_PUBLIC),
    operationalFiles: OPERATIONAL_FILES,
    runtimeConfig: runtimeFiles.config,
  };
}

function isCompleteBuildDir(rootDir, name) {
  if (!BUILD_NAME.test(name)) return false;
  try {
    inspectCompleteBuild(rootDir, name);
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  BUILD_NAME,
  JSON_MANIFESTS,
  OPERATIONAL_FILES,
  RELEASE_NEXT,
  RELEASE_PUBLIC,
  RELEASE_ROOT,
  inspectCompleteBuild,
  isCompleteBuildDir,
  requiredBuildManifests,
};

if (require.main === module) {
  try {
    const name = process.argv[2] ?? "";
    if (!BUILD_NAME.test(name)) throw new Error(`Invalid rotated build name: ${name}`);
    inspectCompleteBuild(process.cwd(), name);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
