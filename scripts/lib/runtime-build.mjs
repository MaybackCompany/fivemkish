import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import buildContract from "./build-contract.js";

const { inspectCompleteBuild, JSON_MANIFESTS } = buildContract;

const ENVIRONMENT_ONLY_503_PATHS = new Set([
  "/api/auth/providers",
  "/api/banner",
  "/api/blog/view",
]);

function fingerprint(entries) {
  const hash = createHash("sha256");
  for (const [name, body] of entries) {
    hash.update(name);
    hash.update("\0");
    hash.update(String(Buffer.byteLength(body)));
    hash.update("\0");
    hash.update(body);
    hash.update("\0");
  }
  return hash.digest("hex");
}

async function readTree(root, relative = "") {
  const entries = [];
  const children = await readdir(path.join(root, relative), { withFileTypes: true });
  children.sort((a, b) => a.name.localeCompare(b.name));
  for (const child of children) {
    const name = path.join(relative, child.name);
    if (child.isDirectory()) entries.push(...(await readTree(root, name)));
    else if (child.isFile()) entries.push([name.split(path.sep).join("/"), await readFile(path.join(root, name))]);
    else throw new Error(`${path.join(root, name)} is not a regular public file`);
  }
  return entries;
}

function configuredDistDir(env) {
  const qa = env.QA_DIST_DIR?.trim();
  const next = env.NEXT_DIST_DIR?.trim();
  if (qa && next && path.normalize(qa) !== path.normalize(next)) {
    throw new Error(
      `QA_DIST_DIR (${qa}) and NEXT_DIST_DIR (${next}) name different build directories`,
    );
  }
  const distDir = qa || next;
  if (!distDir) {
    throw new Error(
      "Runtime release checks require QA_DIST_DIR or NEXT_DIST_DIR to name the built app",
    );
  }
  return distDir;
}

async function readBuild(cwd, env) {
  const distDir = configuredDistDir(env);
  const {
    buildId,
    manifests,
    releaseNextDir,
    releasePublicDir,
    operationalFiles,
  } = inspectCompleteBuild(cwd, distDir);
  const absoluteNextDir = path.resolve(cwd, releaseNextDir);
  const publicManifests = manifests.filter((manifest) => !JSON_MANIFESTS.includes(manifest));
  const entries = [];
  for (const manifest of manifests) {
    let body;
    try {
      body = await readFile(path.join(absoluteNextDir, manifest));
    } catch (error) {
      throw new Error(`${distDir}/${manifest} is missing: ${error.message}`);
    }
    if (body.length === 0) throw new Error(`${distDir}/${manifest} is empty`);
    if (JSON_MANIFESTS.includes(manifest)) {
      try {
        JSON.parse(body.toString("utf8"));
      } catch (error) {
        throw new Error(`${distDir}/${manifest} is not valid JSON: ${error.message}`);
      }
    }
    entries.push([manifest, body]);
  }

  const publicEntries = entries.filter(([name]) => publicManifests.includes(name));
  const publicSnapshotEntries = await readTree(path.resolve(cwd, releasePublicDir));
  const releaseRoot = path.dirname(path.resolve(cwd, releaseNextDir));
  const operationalEntries = [];
  for (const file of operationalFiles) {
    operationalEntries.push([file, await readFile(path.join(releaseRoot, file))]);
  }
  if (publicSnapshotEntries.length === 0) throw new Error(`${releasePublicDir} is empty`);
  return {
    distDir,
    buildId,
    manifests,
    releaseNextDir,
    releasePublicDir,
    entries,
    publicEntries,
    publicSnapshotEntries,
    operationalEntries,
    localManifestFingerprint: fingerprint(entries),
    publicManifestFingerprint: fingerprint(publicEntries),
    publicSnapshotFingerprint: fingerprint(publicSnapshotEntries),
    operationalSnapshotFingerprint: fingerprint(operationalEntries),
  };
}

export async function loadRuntimeBuildEvidence({
  cwd = process.cwd(),
  env = process.env,
} = {}) {
  const build = await readBuild(cwd, env);
  return {
    distDir: build.distDir,
    buildId: build.buildId,
    manifests: build.manifests,
    releaseNextDir: build.releaseNextDir,
    releasePublicDir: build.releasePublicDir,
    localManifestFingerprint: build.localManifestFingerprint,
    publicManifestFingerprint: build.publicManifestFingerprint,
    publicSnapshotFingerprint: build.publicSnapshotFingerprint,
    operationalSnapshotFingerprint: build.operationalSnapshotFingerprint,
  };
}

export async function verifyRuntimeBuild(
  baseUrl,
  { cwd = process.cwd(), env = process.env, fetchImpl = fetch } = {},
) {
  const build = await readBuild(cwd, env);
  const origin = baseUrl.replace(/\/$/, "");
  const servedEntries = [];
  for (const [manifest, localBody] of build.publicEntries) {
    const publicName = path.basename(manifest);
    const url = `${origin}/_next/static/${build.buildId}/${publicName}`;
    const response = await fetchImpl(url, {
      cache: "no-store",
      redirect: "manual",
      headers: { "user-agent": "fivemcoach-build-proof/1.0" },
      signal: AbortSignal.timeout(20_000),
    });
    if (response.status !== 200) {
      throw new Error(`${url} returned ${response.status}; target is not build ${build.buildId}`);
    }
    const servedBody = Buffer.from(await response.arrayBuffer());
    if (!servedBody.equals(localBody)) {
      throw new Error(`${url} does not serve the requested build ${build.buildId}`);
    }
    servedEntries.push([manifest, servedBody]);
  }

  return {
    distDir: build.distDir,
    buildId: build.buildId,
    manifests: build.manifests,
    releaseNextDir: build.releaseNextDir,
    releasePublicDir: build.releasePublicDir,
    localManifestFingerprint: build.localManifestFingerprint,
    publicManifestFingerprint: build.publicManifestFingerprint,
    publicSnapshotFingerprint: build.publicSnapshotFingerprint,
    operationalSnapshotFingerprint: build.operationalSnapshotFingerprint,
    servedPublicManifestFingerprint: fingerprint(servedEntries),
  };
}

export function classifyExpectedEnvironment503({
  url,
  status,
  body,
  retryAfter,
}) {
  if (status !== 503 || !ENVIRONMENT_ONLY_503_PATHS.has(new URL(url).pathname)) {
    return false;
  }
  if (!/^\d+$/.test(retryAfter ?? "")) return false;
  try {
    const parsed = JSON.parse(body);
    return (
      Object.keys(parsed).length === 1 &&
      parsed.error === "Request throttling is not configured."
    );
  } catch {
    return false;
  }
}
