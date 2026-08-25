export const FIVEM_SERVER_STATISTICS_SLUG = "fivem-server-statistics" as const;
export const FIVEM_SERVER_STATISTICS_PATH = `/blog/${FIVEM_SERVER_STATISTICS_SLUG}` as const;

export type StatisticsPublicationState = "unpublished" | "review" | "published";

export interface StatisticsArticleContent {
  slug?: string;
  title: string;
  metaTitle?: string;
  metaDescription?: string;
  excerpt: string;
  canonicalUrl?: string;
  noindex?: boolean;
  authorName?: string;
  authorRole?: string;
  reviewerName?: string;
  reviewerRole?: string;
  category?: string;
  cluster?: string;
  pillarPath?: string;
  funnelStage?: string;
  targetQueryTheme?: string;
  primaryCta?: string;
  secondaryCta?: string;
  stickyCtaMode?: string;
  stickyCtaLabel?: string;
  stickyCtaHref?: string;
  heroImage?: string;
  ogImage?: string;
  videoUrl?: string;
  readingTime?: number;
  quickAnswer: string;
  bodyMd: string;
  checklistMd: string;
  tableMd: string;
  commonMistakesMd: string;
  quasarOpinionMd: string;
  faqJson?: string;
  sourcesJson?: string;
  relatedSlugsJson?: string;
  pricingJson?: string;
  leadMagnetJson?: string;
  stepsMd?: string;
  blocksJson?: string;
}

export interface StatisticsDerivedFormula {
  id: string;
  outputMetricId: string;
  operation: "ratio-percent";
  numeratorMetricId: string;
  denominatorMetricId: string;
  precision: number;
  definition: string;
  expression: string;
  sourceMetricIds: string[];
}

export interface StatisticsPublicationArtifact {
  revision: string;
  metricResults: Array<{
    metricId: string;
    value: string;
    version: string;
  }>;
  contentDigestSha256: string;
}

export type StatisticsSource =
  | {
      kind: "private-export";
      id: string;
      exportId: string;
      sha256: string;
      version: string;
    }
  | {
      kind: "public-source";
      id: string;
      url: string;
      publisher: string;
      authorityBasis: string;
      version: string;
      retrievedAt: string;
      snapshotSha256: string;
    };

export interface StatisticsPublicationContract {
  path: string;
  publicationState: StatisticsPublicationState;
  datasetAuthorization: { owner: string; scope: string; authorizedAt: string };
  sources: StatisticsSource[];
  observation: { startsAt: string; endsAt: string; timezone: string };
  population: { definition: string; samplingFrame: string; sampleSize: number | null };
  metrics: Array<{
    kind: "observed" | "derived";
    id: string;
    name: string;
    definition: string;
    unit: string;
    sourceIds: string[];
  }>;
  missingValuePolicy: string;
  deduplication: { identity: string; rules: string };
  derivedFormulas: StatisticsDerivedFormula[];
  publicationArtifact: StatisticsPublicationArtifact;
  reproducibility: { instructions: string; codeRevision: string };
  privacy: {
    aggregationLevel: string;
    smallCellMinimum: number | null;
    smallCellRule: string;
  };
  review: { reviewer: string; reviewedAt: string };
  limitations: string[];
  freshness: { updatedAt: string; maxAgeDays: number | null };
  destinations: {
    primary: "/for/server-owners";
    secondary: "/plans/membership";
  };
  titleYear: number | null;
  h1Year: number | null;
}

export type StatisticsPublicationCheckId =
  | "evergreen_path"
  | "publication_state"
  | "dataset_authorization"
  | "sources"
  | "observation_period"
  | "population_sample"
  | "metric_definitions"
  | "missing_values"
  | "deduplication"
  | "derived_formulas"
  | "source_integrity"
  | "publication_artifact"
  | "reproducibility"
  | "privacy"
  | "review"
  | "limitations"
  | "freshness"
  | "destinations"
  | "display_year";

export interface FailedStatisticsPublicationCheck {
  id: StatisticsPublicationCheckId;
  reason: string;
}

export interface StatisticsPublicationValidation {
  canPublish: boolean;
  failedChecks: FailedStatisticsPublicationCheck[];
}

/** Reserved candidate. Evidence fields stay empty until an authorized export exists. */
export const FIVEM_SERVER_STATISTICS_CANDIDATE: StatisticsPublicationContract = {
  path: FIVEM_SERVER_STATISTICS_PATH,
  publicationState: "unpublished",
  datasetAuthorization: { owner: "", scope: "", authorizedAt: "" },
  sources: [],
  observation: { startsAt: "", endsAt: "", timezone: "" },
  population: { definition: "", samplingFrame: "", sampleSize: null },
  metrics: [],
  missingValuePolicy: "",
  deduplication: { identity: "", rules: "" },
  derivedFormulas: [],
  publicationArtifact: {
    revision: "",
    metricResults: [],
    contentDigestSha256: "",
  },
  reproducibility: { instructions: "", codeRevision: "" },
  privacy: { aggregationLevel: "", smallCellMinimum: null, smallCellRule: "" },
  review: { reviewer: "", reviewedAt: "" },
  limitations: [],
  freshness: { updatedAt: "", maxAgeDays: null },
  destinations: {
    primary: "/for/server-owners",
    secondary: "/plans/membership",
  },
  titleYear: null,
  h1Year: null,
};

function dateValue(value: string): number {
  if (!value.trim()) return Number.NaN;
  return Date.parse(value);
}

/**
 * Audited first-party public sources accepted for this asset. Adding a host is
 * a code-reviewed evidence decision, not an author-entered assertion.
 */
export const FIVEM_SERVER_STATISTICS_PUBLIC_SOURCE_AUTHORITIES = {
  "docs.fivem.net": {
    evidenceId: "cfx-official-documentation",
    publisher: "Cfx.re documentation team",
    authorityBasis: "Official first-party FiveM server documentation published by Cfx.re.",
  },
} as const;

const PLACEHOLDER_EVIDENCE_RE =
  /(?:placeholder|dummy|example|unknown|todo|tbd|n\/a|test(?:ing)?|latest|current|draft)/i;

function isSpecificEvidenceText(value: string, minLength: number): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    normalized.length >= minLength &&
    !PLACEHOLDER_EVIDENCE_RE.test(normalized)
  );
}

function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format(0);
    return Boolean(value.trim());
  } catch {
    return false;
  }
}

function hasUniqueIds(items: readonly { id: string }[]): boolean {
  const ids = items.map((item) => item.id.trim());
  return ids.every(Boolean) && new Set(ids).size === ids.length;
}

function hasUniqueStrings(items: readonly string[]): boolean {
  const values = items.map((item) => item.trim());
  return values.every(Boolean) && new Set(values).size === values.length;
}

function isImmutableVersion(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    /^[a-z0-9][a-z0-9._:-]{7,}$/i.test(normalized) &&
    /\d/.test(normalized) &&
    !PLACEHOLDER_EVIDENCE_RE.test(normalized) &&
    normalized !== "version1"
  );
}

function isNontrivialHex(
  value: string,
  minLength: number,
  maxLength: number,
  minimumUniqueCharacters: number,
): boolean {
  const normalized = value.trim().toLowerCase();
  if (
    normalized.length < minLength ||
    normalized.length > maxLength ||
    !/^[a-f0-9]+$/.test(normalized) ||
    new Set(normalized).size < minimumUniqueCharacters
  ) {
    return false;
  }

  // Reject short motifs repeated to look like a digest/revision.
  for (let width = 1; width <= Math.min(16, normalized.length / 2); width += 1) {
    if (
      normalized.length % width === 0 &&
      normalized === normalized.slice(0, width).repeat(normalized.length / width)
    ) {
      return false;
    }
  }
  return true;
}

function auditedPublicSource(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
    return FIVEM_SERVER_STATISTICS_PUBLIC_SOURCE_AUTHORITIES[
      parsed.hostname.toLowerCase() as keyof typeof FIVEM_SERVER_STATISTICS_PUBLIC_SOURCE_AUTHORITIES
    ] ?? null;
  } catch {
    return null;
  }
}

function normalizedMetricId(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function ratioFormulaSemanticsValid(
  formula: StatisticsDerivedFormula,
): boolean {
  const declared = formula.sourceMetricIds.map(normalizedMetricId);
  const numerator = normalizedMetricId(formula.numeratorMetricId);
  const denominator = normalizedMetricId(formula.denominatorMetricId);
  const expectedExpression = `${numerator}/${denominator}*100`;
  return (
    formula.operation === "ratio-percent" &&
    Number.isInteger(formula.precision) &&
    formula.precision >= 0 &&
    formula.precision <= 6 &&
    numerator.length > 0 &&
    denominator.length > 0 &&
    numerator !== denominator &&
    hasUniqueStrings(declared) &&
    declared.length === 2 &&
    formula.sourceMetricIds.includes(formula.numeratorMetricId) &&
    formula.sourceMetricIds.includes(formula.denominatorMetricId) &&
    declared.includes(numerator) &&
    declared.includes(denominator) &&
    formula.expression.toLowerCase().replace(/\s+/g, "") === expectedExpression
  );
}

function finiteNumericResult(value: string): number | null {
  const normalized = value.trim();
  if (!/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) {
    return null;
  }
  const number = Number(normalized);
  return Number.isFinite(number) ? number : null;
}

function formulaResultMatches(
  formula: StatisticsDerivedFormula,
  results: ReadonlyMap<string, string>,
): boolean {
  if (!ratioFormulaSemanticsValid(formula)) return false;
  const numerator = finiteNumericResult(results.get(formula.numeratorMetricId) ?? "");
  const denominator = finiteNumericResult(results.get(formula.denominatorMetricId) ?? "");
  const actual = finiteNumericResult(results.get(formula.outputMetricId) ?? "");
  if (numerator == null || denominator == null || denominator === 0 || actual == null) {
    return false;
  }
  const factor = 10 ** formula.precision;
  const expected = Math.round((numerator / denominator) * 100 * factor) / factor;
  return actual === expected;
}

const SHA256_CONSTANTS = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotateRight(value: number, bits: number): number {
  return (value >>> bits) | (value << (32 - bits));
}

/** Browser-safe synchronous SHA-256 for deterministic editorial integrity. */
function sha256Hex(value: string): string {
  const bytes = new TextEncoder().encode(value);
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const bitLength = bytes.length * 8;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x1_0000_0000));
  view.setUint32(paddedLength - 4, bitLength >>> 0);

  const state = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const words = new Uint32Array(64);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let index = 0; index < 16; index += 1) {
      words[index] = view.getUint32(offset + index * 4);
    }
    for (let index = 16; index < 64; index += 1) {
      const previous15 = words[index - 15];
      const previous2 = words[index - 2];
      const sigma0 = rotateRight(previous15, 7) ^ rotateRight(previous15, 18) ^ (previous15 >>> 3);
      const sigma1 = rotateRight(previous2, 17) ^ rotateRight(previous2, 19) ^ (previous2 >>> 10);
      words[index] = (words[index - 16] + sigma0 + words[index - 7] + sigma1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = state;
    for (let index = 0; index < 64; index += 1) {
      const sum1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choose = (e & f) ^ (~e & g);
      const temp1 = (h + sum1 + choose + SHA256_CONSTANTS[index] + words[index]) >>> 0;
      const sum0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (sum0 + majority) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    state[0] = (state[0] + a) >>> 0;
    state[1] = (state[1] + b) >>> 0;
    state[2] = (state[2] + c) >>> 0;
    state[3] = (state[3] + d) >>> 0;
    state[4] = (state[4] + e) >>> 0;
    state[5] = (state[5] + f) >>> 0;
    state[6] = (state[6] + g) >>> 0;
    state[7] = (state[7] + h) >>> 0;
  }

  return [...state].map((word) => word.toString(16).padStart(8, "0")).join("");
}

export function statisticsPublicationArtifactDigest(
  artifact: StatisticsPublicationArtifact,
  content: StatisticsArticleContent,
): string {
  const metricResults = [...artifact.metricResults]
    .map(({ metricId, value, version }) => ({ metricId, value, version }))
    .sort((left, right) =>
      left.metricId < right.metricId ? -1 : left.metricId > right.metricId ? 1 : 0,
    );
  return sha256Hex(JSON.stringify({
    revision: artifact.revision,
    metricResults,
    content: {
      slug: content.slug ?? "",
      title: content.title,
      metaTitle: content.metaTitle ?? "",
      metaDescription: content.metaDescription ?? "",
      excerpt: content.excerpt,
      canonicalUrl: content.canonicalUrl ?? "",
      noindex: content.noindex ?? false,
      authorName: content.authorName ?? "",
      authorRole: content.authorRole ?? "",
      reviewerName: content.reviewerName ?? "",
      reviewerRole: content.reviewerRole ?? "",
      category: content.category ?? "",
      cluster: content.cluster ?? "",
      pillarPath: content.pillarPath ?? "",
      funnelStage: content.funnelStage ?? "",
      targetQueryTheme: content.targetQueryTheme ?? "",
      primaryCta: content.primaryCta ?? "",
      secondaryCta: content.secondaryCta ?? "",
      stickyCtaMode: content.stickyCtaMode ?? "",
      stickyCtaLabel: content.stickyCtaLabel ?? "",
      stickyCtaHref: content.stickyCtaHref ?? "",
      heroImage: content.heroImage ?? "",
      ogImage: content.ogImage ?? "",
      videoUrl: content.videoUrl ?? "",
      readingTime: content.readingTime ?? null,
      quickAnswer: content.quickAnswer,
      bodyMd: content.bodyMd,
      checklistMd: content.checklistMd,
      tableMd: content.tableMd,
      commonMistakesMd: content.commonMistakesMd,
      quasarOpinionMd: content.quasarOpinionMd,
      faqJson: content.faqJson ?? "[]",
      sourcesJson: content.sourcesJson ?? "[]",
      relatedSlugsJson: content.relatedSlugsJson ?? "[]",
      pricingJson: content.pricingJson ?? "[]",
      leadMagnetJson: content.leadMagnetJson ?? "{}",
      stepsMd: content.stepsMd ?? "",
      blocksJson: content.blocksJson ?? "[]",
    },
  }));
}

export function validateStatisticsPublication(
  contract: StatisticsPublicationContract,
  now = new Date(),
): StatisticsPublicationValidation {
  const failedChecks: FailedStatisticsPublicationCheck[] = [];
  const fail = (id: StatisticsPublicationCheckId, reason: string) => {
    failedChecks.push({ id, reason });
  };
  const nowMs = now.getTime();
  const authorizedAt = dateValue(contract.datasetAuthorization.authorizedAt);
  const startsAt = dateValue(contract.observation.startsAt);
  const endsAt = dateValue(contract.observation.endsAt);
  const updatedAt = dateValue(contract.freshness.updatedAt);
  const reviewedAt = dateValue(contract.review.reviewedAt);

  if (
    contract.path !== FIVEM_SERVER_STATISTICS_PATH ||
    /(?:^|[-/])(19|20)\d{2}(?:$|[-/])/.test(contract.path)
  ) {
    fail("evergreen_path", `Use the reserved yearless path ${FIVEM_SERVER_STATISTICS_PATH}.`);
  }
  if (contract.publicationState !== "published") {
    fail("publication_state", "The asset must remain unpublished until every evidence check passes.");
  }
  if (
    !contract.datasetAuthorization.owner.trim() ||
    !contract.datasetAuthorization.scope.trim() ||
    !Number.isFinite(authorizedAt) ||
    authorizedAt > nowMs
  ) {
    fail("dataset_authorization", "Record the authorized dataset owner, scope, and authorization date.");
  }

  const validSources =
    contract.sources.length > 0 &&
    hasUniqueIds(contract.sources) &&
    contract.sources.every((source) => {
      if (!isImmutableVersion(source.version)) return false;
      if (source.kind === "private-export") {
        return (
          source.exportId.trim().length >= 8 &&
          isNontrivialHex(source.sha256, 64, 64, 8)
        );
      }
      const retrievedAt = dateValue(source.retrievedAt);
      const authority = auditedPublicSource(source.url);
      return (
        authority !== null &&
        isSpecificEvidenceText(source.publisher, 4) &&
        source.publisher.trim() === authority?.publisher &&
        isSpecificEvidenceText(source.authorityBasis, 20) &&
        source.authorityBasis.trim() === authority?.authorityBasis &&
        isNontrivialHex(source.snapshotSha256, 64, 64, 8) &&
        Number.isFinite(retrievedAt) &&
        retrievedAt <= nowMs &&
        (!Number.isFinite(updatedAt) || retrievedAt <= updatedAt) &&
        (!Number.isFinite(endsAt) || retrievedAt >= endsAt)
      );
    });
  if (!validSources) {
    fail(
      "sources",
      "Use unique, immutable private-export provenance or authoritative HTTPS public-source provenance.",
    );
  }
  if (
    !Number.isFinite(startsAt) ||
    !Number.isFinite(endsAt) ||
    startsAt > endsAt ||
    endsAt > nowMs ||
    !isValidTimeZone(contract.observation.timezone)
  ) {
    fail("observation_period", "Record a valid past observation period and timezone.");
  }
  if (
    !contract.population.definition.trim() ||
    !contract.population.samplingFrame.trim() ||
    !Number.isInteger(contract.population.sampleSize) ||
    (contract.population.sampleSize ?? 0) <= 0
  ) {
    fail("population_sample", "Define the population, sampling frame, and positive sample size.");
  }

  const validMetrics =
    contract.metrics.length > 0 &&
    hasUniqueIds(contract.metrics) &&
    contract.metrics.every(
      (metric) =>
        ["observed", "derived"].includes(metric.kind) &&
        metric.id.trim() &&
        metric.name.trim() &&
        metric.definition.trim() &&
        metric.unit.trim() &&
        metric.sourceIds.length > 0,
    );
  if (!validMetrics) {
    fail("metric_definitions", "Define every metric, unit, and source relationship exactly.");
  }
  if (!contract.missingValuePolicy.trim()) {
    fail("missing_values", "State how missing and unknown values affect each denominator.");
  }
  if (!contract.deduplication.identity.trim() || !contract.deduplication.rules.trim()) {
    fail("deduplication", "Define the deduplication identity and conflict rules.");
  }

  const formulaShapesValid =
    hasUniqueIds(contract.derivedFormulas) &&
    contract.derivedFormulas.every(
      (formula) =>
        formula.id.trim() &&
        formula.outputMetricId.trim() &&
        formula.definition.trim() &&
        formula.expression.trim() &&
        formula.sourceMetricIds.length > 0 &&
        ratioFormulaSemanticsValid(formula),
    );
  const sourceIds = new Set(contract.sources.map((source) => source.id));
  const observedMetricIds = new Set(
    contract.metrics
      .filter((metric) => metric.kind === "observed")
      .map((metric) => metric.id),
  );
  const derivedMetricIds = new Set(
    contract.metrics
      .filter((metric) => metric.kind === "derived")
      .map((metric) => metric.id),
  );
  const outputCounts = new Map<string, number>();
  for (const formula of contract.derivedFormulas) {
    outputCounts.set(
      formula.outputMetricId,
      (outputCounts.get(formula.outputMetricId) ?? 0) + 1,
    );
  }
  const formulasMapDerivedMetricsExactlyOnce =
    formulaShapesValid &&
    (derivedMetricIds.size > 0
      ? contract.derivedFormulas.length > 0
      : contract.derivedFormulas.length === 0) &&
    contract.derivedFormulas.every(
      (formula) =>
        derivedMetricIds.has(formula.outputMetricId) &&
        // ponytail: derived-on-derived chains stay disabled until a DAG/cycle
        // validator is justified; observed-only inputs make cycles impossible.
        formula.sourceMetricIds.every((id) => observedMetricIds.has(id)),
    ) &&
    [...derivedMetricIds].every((id) => outputCounts.get(id) === 1) &&
    [...outputCounts].every(([id, count]) => derivedMetricIds.has(id) && count === 1);
  if (!formulasMapDerivedMetricsExactlyOnce) {
    fail(
      "derived_formulas",
      "Each derived metric needs exactly one formula with observed-only inputs; observed-only datasets need no formulas.",
    );
  }
  if (
    !validSources ||
    !validMetrics ||
    !formulaShapesValid ||
    contract.metrics.some((metric) => metric.sourceIds.some((id) => !sourceIds.has(id))) ||
    !formulasMapDerivedMetricsExactlyOnce
  ) {
    fail("source_integrity", "Every metric and formula must resolve to a versioned source or metric.");
  }

  const artifact = contract.publicationArtifact;
  const metricIds = new Set(contract.metrics.map((metric) => metric.id));
  const artifactResultCounts = new Map<string, number>();
  const artifactResultValues = new Map<string, string>();
  for (const result of artifact.metricResults) {
    artifactResultCounts.set(
      result.metricId,
      (artifactResultCounts.get(result.metricId) ?? 0) + 1,
    );
    artifactResultValues.set(result.metricId, result.value);
  }
  const derivedResultsMatch = contract.derivedFormulas.every((formula) =>
    formulaResultMatches(formula, artifactResultValues),
  );
  const publicationArtifactPassed =
    isImmutableVersion(artifact.revision) &&
    isNontrivialHex(artifact.contentDigestSha256, 64, 64, 8) &&
    artifact.metricResults.length === metricIds.size &&
    artifact.metricResults.every(
      (result) =>
        metricIds.has(result.metricId) &&
        result.value.trim().length > 0 &&
        isImmutableVersion(result.version),
    ) &&
    [...metricIds].every((id) => artifactResultCounts.get(id) === 1) &&
    [...artifactResultCounts].every(
      ([id, count]) => metricIds.has(id) && count === 1,
    ) &&
    derivedResultsMatch;
  if (!publicationArtifactPassed) {
    fail(
      "publication_artifact",
      "Bind one versioned result per metric to the exact reviewed article-content digest.",
    );
  }
  if (
    !contract.reproducibility.instructions.trim() ||
    !isNontrivialHex(contract.reproducibility.codeRevision, 7, 40, 4)
  ) {
    fail("reproducibility", "Record rerun instructions and the exact code revision.");
  }
  if (
    !contract.privacy.aggregationLevel.trim() ||
    !Number.isInteger(contract.privacy.smallCellMinimum) ||
    (contract.privacy.smallCellMinimum ?? 0) < 5 ||
    !contract.privacy.smallCellRule.trim()
  ) {
    fail("privacy", "Aggregate results and suppress cells below a documented minimum of five.");
  }
  if (
    !contract.review.reviewer.trim() ||
    !Number.isFinite(reviewedAt) ||
    reviewedAt > nowMs ||
    (Number.isFinite(updatedAt) && reviewedAt < updatedAt)
  ) {
    fail("review", "Record a reviewer and a review date on or after the data update.");
  }
  if (contract.limitations.length === 0 || contract.limitations.some((item) => !item.trim())) {
    fail("limitations", "Publish at least one specific limitation.");
  }

  const maxAgeDays = contract.freshness.maxAgeDays;
  const freshnessPassed =
    Number.isFinite(updatedAt) &&
    updatedAt <= nowMs &&
    Number.isInteger(maxAgeDays) &&
    (maxAgeDays ?? 0) > 0 &&
    (maxAgeDays ?? 0) <= 366 &&
    nowMs - updatedAt <= (maxAgeDays ?? 0) * 86_400_000 &&
    Number.isFinite(endsAt) &&
    nowMs - endsAt <= (maxAgeDays ?? 0) * 86_400_000 &&
    updatedAt >= endsAt;
  if (!freshnessPassed) {
    fail("freshness", "The update date must cover the observation period and remain within its freshness window.");
  }
  if (
    contract.destinations.primary !== "/for/server-owners" ||
    contract.destinations.secondary !== "/plans/membership"
  ) {
    fail("destinations", "Keep the server-owner page primary and Membership secondary.");
  }

  const currentYear = now.getUTCFullYear();
  const hasNoDisplayYear = contract.titleYear == null && contract.h1Year == null;
  const hasCurrentDisplayYear =
    freshnessPassed &&
    contract.titleYear === currentYear &&
    contract.h1Year === currentYear &&
    new Date(endsAt).getUTCFullYear() === currentYear &&
    new Date(updatedAt).getUTCFullYear() === currentYear;
  if (!hasNoDisplayYear && !hasCurrentDisplayYear) {
    fail("display_year", "Title and H1 may use only the current year while the dataset is fresh.");
  }

  return { canPublish: failedChecks.length === 0, failedChecks };
}

export function validateStatisticsArticlePublication(
  contract: StatisticsPublicationContract,
  content: StatisticsArticleContent,
  now = new Date(),
): StatisticsPublicationValidation {
  const validation = validateStatisticsPublication(contract, now);
  const digestMatches =
    validation.failedChecks.every((check) => check.id !== "publication_artifact") &&
    statisticsPublicationArtifactDigest(contract.publicationArtifact, content) ===
      contract.publicationArtifact.contentDigestSha256.toLowerCase();
  if (digestMatches) return validation;
  if (validation.failedChecks.some((check) => check.id === "publication_artifact")) {
    return validation;
  }
  return {
    canPublish: false,
    failedChecks: [
      ...validation.failedChecks,
      {
        id: "publication_artifact",
        reason: "The article body or summary does not match the reviewed statistics artifact digest.",
      },
    ],
  };
}

export function statisticsPublicationAllowsSlug(
  slug: string,
  contract: StatisticsPublicationContract = FIVEM_SERVER_STATISTICS_CANDIDATE,
  now = new Date(),
  content?: StatisticsArticleContent,
): boolean {
  return (
    slug !== FIVEM_SERVER_STATISTICS_SLUG ||
    (validateStatisticsPublication(contract, now).canPublish &&
      content !== undefined &&
      validateStatisticsArticlePublication(contract, content, now).canPublish)
  );
}

/** Fast contract-only guard before any reserved-source lookup. */
export function statisticsPublicationContractAllowsSlug(
  slug: string,
  contract: StatisticsPublicationContract = FIVEM_SERVER_STATISTICS_CANDIDATE,
  now = new Date(),
): boolean {
  return (
    slug !== FIVEM_SERVER_STATISTICS_SLUG ||
    validateStatisticsPublication(contract, now).canPublish
  );
}

export function statisticsDisplayYear(
  contract: StatisticsPublicationContract,
  now = new Date(),
  content?: StatisticsArticleContent,
): number | null {
  return content !== undefined &&
    validateStatisticsArticlePublication(contract, content, now).canPublish
    ? contract.titleYear
    : null;
}
