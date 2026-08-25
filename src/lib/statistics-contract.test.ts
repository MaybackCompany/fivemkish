import { describe, expect, it } from "vitest";
import {
  FIVEM_SERVER_STATISTICS_CANDIDATE,
  FIVEM_SERVER_STATISTICS_PATH,
  FIVEM_SERVER_STATISTICS_SLUG,
  statisticsPublicationArtifactDigest,
  statisticsPublicationAllowsSlug,
  statisticsDisplayYear,
  validateStatisticsArticlePublication,
  validateStatisticsPublication,
  type StatisticsArticleContent,
  type StatisticsPublicationContract,
} from "@/lib/statistics-contract";

const NOW = new Date("2026-08-19T00:00:00.000Z");
const APPROVED_CONTENT: StatisticsArticleContent = {
  slug: FIVEM_SERVER_STATISTICS_SLUG,
  title: "FiveM server statistics",
  metaTitle: "FiveM server statistics from a reviewed sample",
  metaDescription: "Reviewed FiveM server statistics with scope, methodology, limitations, and source provenance.",
  excerpt: "The reviewed aggregate reports a one percent framework share.",
  canonicalUrl: "https://fivemcoach.com/blog/fivem-server-statistics",
  noindex: false,
  authorName: "Kishi",
  authorRole: "FiveMCoach founder",
  reviewerName: "FiveMCoach research reviewer",
  reviewerRole: "Methodology reviewer",
  category: "FiveM research",
  cluster: "server-operations",
  pillarPath: "/for/server-owners",
  funnelStage: "tofu",
  targetQueryTheme: "FiveM server statistics",
  primaryCta: "server-plan",
  secondaryCta: "membership",
  stickyCtaMode: "plans",
  stickyCtaLabel: "",
  stickyCtaHref: "",
  heroImage: "/images/fivem-server-statistics.webp",
  ogImage: "/images/fivem-server-statistics-og.webp",
  videoUrl: "",
  readingTime: 8,
  quickAnswer: "The authorized aggregate reports a 1% framework share for the reviewed sample.",
  bodyMd: "## Reviewed result\n\nThe authorized aggregate reports a 1% framework share.",
  checklistMd: "- Verify the observation period\n- Read the limitations\n- Check the source version",
  tableMd: "| Metric | Result |\n| --- | --- |\n| Framework share | 1% |",
  commonMistakesMd: "Do not generalize this reviewed sample to every FiveM server.",
  quasarOpinionMd: "This result is useful only inside its documented sample and observation window.",
  faqJson: '[{"q":"What share was observed?","a":"1% in the reviewed sample."}]',
  sourcesJson: '[{"label":"Official FiveM documentation","url":"https://docs.fivem.net/docs/"}]',
  relatedSlugsJson: '["how-to-make-a-fivem-server","fivem-server-cost"]',
  pricingJson: '[{"name":"Membership","price":"€49"}]',
  leadMagnetJson: '{"title":"Server-owner checklist","button":"Get the checklist"}',
  stepsMd: "1. Review the sample — Read the methodology",
  blocksJson: "[]",
};

function publishableContract(): StatisticsPublicationContract {
  const contract: StatisticsPublicationContract = {
    path: FIVEM_SERVER_STATISTICS_PATH,
    publicationState: "published",
    datasetAuthorization: {
      owner: "FiveMCoach analytics owner",
      scope: "Aggregated, consented server-owner research events",
      authorizedAt: "2026-08-10T00:00:00.000Z",
    },
    sources: [
      {
        kind: "private-export",
        id: "server-owner-events",
        exportId: "server-owner-events-2026-08-01",
        sha256: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
        version: "dataset-v2026-08-01",
      },
    ],
    observation: {
      startsAt: "2026-01-01T00:00:00.000Z",
      endsAt: "2026-08-01T23:59:59.999Z",
      timezone: "UTC",
    },
    population: {
      definition: "Consented FiveM server-owner research records in the observation period",
      samplingFrame: "Deduplicated eligible server-owner records",
      sampleSize: 120,
    },
    metrics: [
      {
        kind: "observed",
        id: "framework-count",
        name: "Framework count",
        definition: "Deduplicated eligible servers declaring the selected primary framework",
        unit: "servers",
        sourceIds: ["server-owner-events"],
      },
      {
        kind: "observed",
        id: "eligible-framework-count",
        name: "Eligible framework count",
        definition: "Deduplicated eligible servers with a non-missing primary framework",
        unit: "servers",
        sourceIds: ["server-owner-events"],
      },
      {
        kind: "derived",
        id: "framework-share",
        name: "Framework share",
        definition: "Deduplicated eligible servers using each declared primary framework divided by all eligible servers",
        unit: "percent",
        sourceIds: ["server-owner-events"],
      },
    ],
    missingValuePolicy: "Exclude missing framework values from the framework denominator and disclose the excluded count.",
    deduplication: {
      identity: "One normalized server identifier per observation period",
      rules: "Keep the latest valid record for duplicate server identifiers; exclude records without a stable identifier.",
    },
    derivedFormulas: [
      {
        id: "framework-share-formula",
        outputMetricId: "framework-share",
        operation: "ratio-percent",
        numeratorMetricId: "framework-count",
        denominatorMetricId: "eligible-framework-count",
        precision: 2,
        definition: "Share of eligible servers declaring a framework",
        expression: "framework_count / eligible_framework_count * 100",
        sourceMetricIds: ["framework-count", "eligible-framework-count"],
      },
    ],
    publicationArtifact: {
      revision: "statistics-artifact-2026-08-12-v1",
      metricResults: [
        { metricId: "framework-count", value: "1", version: "result-2026-08-12-v1" },
        { metricId: "eligible-framework-count", value: "100", version: "result-2026-08-12-v1" },
        { metricId: "framework-share", value: "1", version: "result-2026-08-12-v1" },
      ],
      contentDigestSha256: "",
    },
    reproducibility: {
      instructions: "Run the versioned aggregate query against the authorized export and compare the output hash.",
      codeRevision: "e83c5163316f89bfbde7d9ab23ca2e25604af290",
    },
    privacy: {
      aggregationLevel: "Framework-level aggregate only",
      smallCellMinimum: 10,
      smallCellRule: "Suppress any segment with fewer than 10 eligible servers.",
    },
    review: {
      reviewer: "FiveMCoach research reviewer",
      reviewedAt: "2026-08-12T00:00:00.000Z",
    },
    limitations: ["The sample represents consenting FiveMCoach research participants, not every FiveM server."],
    freshness: {
      updatedAt: "2026-08-10T00:00:00.000Z",
      maxAgeDays: 90,
    },
    destinations: {
      primary: "/for/server-owners",
      secondary: "/plans/membership",
    },
    titleYear: 2026,
    h1Year: 2026,
  };
  contract.publicationArtifact.contentDigestSha256 =
    statisticsPublicationArtifactDigest(contract.publicationArtifact, APPROVED_CONTENT);
  return contract;
}

describe("FiveM server statistics publication contract", () => {
  it("uses a real SHA-256 digest for the canonical publication artifact", () => {
    expect(
      statisticsPublicationArtifactDigest(
        {
          revision: "artifact-2026-v1",
          metricResults: [
            { metricId: "share", value: "1", version: "result-2026-v1" },
          ],
          contentDigestSha256: "",
        },
        {
          title: "Statistics",
          excerpt: "1%",
          quickAnswer: "1%",
          bodyMd: "1%",
          checklistMd: "",
          tableMd: "1%",
          commonMistakesMd: "",
          quasarOpinionMd: "",
          blocksJson: "[]",
        },
      ),
    ).toBe("9094d71e0c4f285fac3237f30d9224d66103556160f054ef9222c02d208763cd");
  });

  it("fails closed with explicit evidence gaps for the current empty candidate", () => {
    const result = validateStatisticsPublication(
      FIVEM_SERVER_STATISTICS_CANDIDATE,
      NOW,
    );

    expect(result.canPublish).toBe(false);
    expect(result.failedChecks.map((check) => check.id)).toEqual([
      "publication_state",
      "dataset_authorization",
      "sources",
      "observation_period",
      "population_sample",
      "metric_definitions",
      "missing_values",
      "deduplication",
      "source_integrity",
      "publication_artifact",
      "reproducibility",
      "privacy",
      "review",
      "limitations",
      "freshness",
    ]);
    expect(statisticsDisplayYear(FIVEM_SERVER_STATISTICS_CANDIDATE, NOW)).toBeNull();
  });

  it("accepts a current, authorized, reproducible, privacy-safe contract", () => {
    const candidate = publishableContract();
    const result = validateStatisticsPublication(candidate, NOW);

    expect(result).toEqual({ canPublish: true, failedChecks: [] });
    expect(statisticsDisplayYear(candidate, NOW, APPROVED_CONTENT)).toBe(2026);
    expect(
      statisticsPublicationAllowsSlug(
        FIVEM_SERVER_STATISTICS_SLUG,
        candidate,
        NOW,
        APPROVED_CONTENT,
      ),
    ).toBe(true);
    expect(
      statisticsPublicationAllowsSlug(
        FIVEM_SERVER_STATISTICS_SLUG,
        FIVEM_SERVER_STATISTICS_CANDIDATE,
        NOW,
      ),
    ).toBe(false);
  });

  it("binds publication to the exact reviewed artifact instead of the slug alone", () => {
    const contract = publishableContract();
    const tampered = {
      ...APPROVED_CONTENT,
      quickAnswer: APPROVED_CONTENT.quickAnswer.replace("1%", "99%"),
      bodyMd: APPROVED_CONTENT.bodyMd.replace("1%", "99%"),
      tableMd: APPROVED_CONTENT.tableMd.replace("1%", "99%"),
    };

    expect(validateStatisticsArticlePublication(contract, APPROVED_CONTENT, NOW))
      .toEqual({ canPublish: true, failedChecks: [] });
    expect(validateStatisticsArticlePublication(contract, tampered, NOW).failedChecks)
      .toContainEqual(expect.objectContaining({ id: "publication_artifact" }));
    expect(statisticsDisplayYear(contract, NOW, tampered)).toBeNull();
    expect(
      statisticsPublicationAllowsSlug(
        FIVEM_SERVER_STATISTICS_SLUG,
        contract,
        NOW,
        tampered,
      ),
    ).toBe(false);
  });

  it.each([
    [
      "meta title",
      { metaTitle: "FiveM server statistics: 99% reviewed result" },
    ],
    [
      "meta description",
      { metaDescription: "The reviewed sample reports a 99% framework share." },
    ],
    [
      "FAQ statistic",
      {
        faqJson: APPROVED_CONTENT.faqJson?.replace("1%", "99%"),
      },
    ],
    [
      "source destination",
      {
        sourcesJson: APPROVED_CONTENT.sourcesJson?.replace(
          "https://docs.fivem.net/docs/",
          "https://evil.invalid/",
        ),
      },
    ],
    [
      "steps content",
      { stepsMd: "1. Claim a 99% result — Ignore the reviewed artifact" },
    ],
    [
      "pricing content",
      { pricingJson: '[{"name":"Membership","price":"€99"}]' },
    ],
    [
      "lead content",
      { leadMagnetJson: '{"title":"Claim 99%","button":"Get it"}' },
    ],
    [
      "lead CTA",
      { stickyCtaHref: "https://evil.invalid/claim-99-percent" },
    ],
  ])("rejects a post-review change to the %s", (_label, change) => {
    const contract = publishableContract();
    const tampered = { ...APPROVED_CONTENT, ...change };

    expect(validateStatisticsArticlePublication(contract, tampered, NOW).failedChecks)
      .toContainEqual(expect.objectContaining({ id: "publication_artifact" }));
  });

  it("rejects an incomplete or weakly versioned metric-result artifact", () => {
    const contract = publishableContract();
    contract.publicationArtifact.metricResults = [
      contract.publicationArtifact.metricResults[0],
      { ...contract.publicationArtifact.metricResults[0] },
    ];
    contract.publicationArtifact.revision = "latest-artifact-2026";

    expect(validateStatisticsPublication(contract, NOW).failedChecks)
      .toContainEqual(expect.objectContaining({ id: "publication_artifact" }));
  });

  it("rejects a dated URL and stale or misleading display years", () => {
    const candidate = publishableContract();
    candidate.path = "/blog/fivem-server-statistics-2026";
    candidate.freshness.updatedAt = "2025-01-01T00:00:00.000Z";
    candidate.titleYear = 2025;
    candidate.h1Year = 2026;

    const result = validateStatisticsPublication(candidate, NOW);

    expect(result.canPublish).toBe(false);
    expect(result.failedChecks.map((check) => check.id)).toEqual(
      expect.arrayContaining(["evergreen_path", "freshness", "display_year"]),
    );
    expect(statisticsDisplayYear(candidate, NOW)).toBeNull();
  });

  it("rejects weak provenance, metric references, and privacy thresholds", () => {
    const candidate = publishableContract();
    candidate.sources[0] = {
      kind: "private-export",
      id: "server-owner-events",
      exportId: "",
      sha256: "not-a-sha256",
      version: "1",
    };
    candidate.metrics[0] = { ...candidate.metrics[0], sourceIds: ["missing-source"] };
    candidate.derivedFormulas[0] = {
      ...candidate.derivedFormulas[0],
      sourceMetricIds: ["missing-metric"],
    };
    candidate.privacy.smallCellMinimum = 1;

    const result = validateStatisticsPublication(candidate, NOW);

    expect(result.canPublish).toBe(false);
    expect(result.failedChecks.map((check) => check.id)).toEqual(
      expect.arrayContaining(["sources", "source_integrity", "privacy"]),
    );
  });

  it("accepts private exports and authoritative public sources independently", () => {
    const privateExport = publishableContract();
    expect(validateStatisticsPublication(privateExport, NOW).canPublish).toBe(true);
    expect(privateExport.sources[0]).not.toHaveProperty("sourceUrl");

    const publicSource = publishableContract();
    publicSource.sources = [
      {
        kind: "public-source",
        id: "server-owner-events",
        url: "https://docs.fivem.net/docs/server-manual/server-commands/",
        publisher: "Cfx.re documentation team",
        authorityBasis: "Official first-party FiveM server documentation published by Cfx.re.",
        version: "retrieved-snapshot-2026-08-01",
        retrievedAt: "2026-08-02T00:00:00.000Z",
        snapshotSha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      },
    ];

    expect(validateStatisticsPublication(publicSource, NOW).canPublish).toBe(true);
    expect(publicSource.sources[0]).not.toHaveProperty("exportId");
  });

  it("rejects HTTPS placeholders and public snapshots retrieved after the declared update", () => {
    const candidate = publishableContract();
    candidate.sources = [
      {
        kind: "public-source",
        id: "server-owner-events",
        url: "https://example.com/data",
        publisher: "placeholder1",
        authorityBasis: "placeholder1",
        version: "placeholder1",
        retrievedAt: "2026-08-11T00:00:00.000Z",
        snapshotSha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      },
    ];

    const result = validateStatisticsPublication(candidate, NOW);
    expect(result.canPublish).toBe(false);
    expect(result.failedChecks.map((check) => check.id)).toContain("sources");
  });

  it("allows an observed-only dataset without invented derived formulas", () => {
    const candidate = publishableContract();
    candidate.metrics = candidate.metrics.filter((metric) => metric.kind === "observed");
    candidate.derivedFormulas = [];
    candidate.publicationArtifact.metricResults =
      candidate.publicationArtifact.metricResults.filter(
        (result) => result.metricId !== "framework-share",
      );
    candidate.publicationArtifact.contentDigestSha256 =
      statisticsPublicationArtifactDigest(
        candidate.publicationArtifact,
        APPROVED_CONTENT,
      );

    expect(validateStatisticsPublication(candidate, NOW)).toEqual({
      canPublish: true,
      failedChecks: [],
    });
  });

  it.each([
    ["an arbitrary HTTPS publisher", "https://arbitrary-vendor.com/data"],
    ["credentials on an approved host", "https://user:pass@docs.fivem.net/data"],
    ["a reserved invalid host", "https://source.invalid/data"],
    ["localhost", "https://localhost/data"],
  ])("rejects %s", (_label, url) => {
    const candidate = publishableContract();
    candidate.sources = [
      {
        kind: "public-source",
        id: "server-owner-events",
        url,
        publisher: "Cfx.re documentation team",
        authorityBasis: "Official first-party FiveM server documentation published by Cfx.re.",
        version: "retrieved-snapshot-2026-08-01",
        retrievedAt: "2026-08-02T00:00:00.000Z",
        snapshotSha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      },
    ];

    expect(validateStatisticsPublication(candidate, NOW).failedChecks)
      .toContainEqual(expect.objectContaining({ id: "sources" }));
  });

  it.each([
    ["publisher", "Dummy publisher"],
    ["authorityBasis", "Current test authority basis for this placeholder source."],
    ["version", "latest-version-2026"],
  ] as const)("rejects placeholder language in public-source %s", (field, value) => {
    const candidate = publishableContract();
    const source = {
      kind: "public-source" as const,
      id: "server-owner-events",
      url: "https://docs.fivem.net/data",
      publisher: "Cfx.re documentation team",
      authorityBasis: "Official first-party FiveM server documentation published by Cfx.re.",
      version: "retrieved-snapshot-2026-08-01",
      retrievedAt: "2026-08-02T00:00:00.000Z",
      snapshotSha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    };
    source[field] = value;
    candidate.sources = [source];

    expect(validateStatisticsPublication(candidate, NOW).failedChecks)
      .toContainEqual(expect.objectContaining({ id: "sources" }));
  });

  it.each([
    ["private SHA all zero", "private", "0".repeat(64)],
    ["private SHA repeated", "private", "01234567".repeat(8)],
    ["public snapshot all one", "public", "1".repeat(64)],
    ["public snapshot repeated", "public", "89abcdef".repeat(8)],
  ] as const)("rejects %s", (_label, sourceKind, hash) => {
    const candidate = publishableContract();
    if (sourceKind === "private") {
      const source = candidate.sources[0];
      if (source.kind !== "private-export") throw new Error("Expected private fixture");
      candidate.sources[0] = {
        ...source,
        sha256: hash,
      };
    } else {
      candidate.sources = [
        {
          kind: "public-source",
          id: "server-owner-events",
          url: "https://docs.fivem.net/data",
          publisher: "Cfx.re documentation team",
          authorityBasis: "Official first-party FiveM server documentation published by Cfx.re.",
          version: "retrieved-snapshot-2026-08-01",
          retrievedAt: "2026-08-02T00:00:00.000Z",
          snapshotSha256: hash,
        },
      ];
    }

    expect(validateStatisticsPublication(candidate, NOW).failedChecks)
      .toContainEqual(expect.objectContaining({ id: "sources" }));
  });

  it.each(["0".repeat(40), "1".repeat(40), "01234567".repeat(5)])(
    "rejects a trivial code revision %s",
    (codeRevision) => {
      const candidate = publishableContract();
      candidate.reproducibility.codeRevision = codeRevision;

      expect(validateStatisticsPublication(candidate, NOW).failedChecks)
        .toContainEqual(expect.objectContaining({ id: "reproducibility" }));
    },
  );

  it.each([
    ["constant expression", "42"],
    ["missing a declared input", "framework_count / 100"],
    ["wrong ratio operation", "framework_count + eligible_framework_count"],
  ])("rejects a formula with %s", (_label, expression) => {
    const candidate = publishableContract();
    candidate.derivedFormulas[0] = {
      ...candidate.derivedFormulas[0],
      expression,
    };

    const result = validateStatisticsPublication(candidate, NOW);
    expect(result.failedChecks.map((check) => check.id)).toEqual(
      expect.arrayContaining(["derived_formulas", "source_integrity"]),
    );
  });

  it.each([
    ["a result inconsistent with 1 / 100", "99"],
    ["a nonnumeric derived result", "not-a-number"],
  ])("rejects %s even when its content digest is recomputed", (_label, value) => {
    const candidate = publishableContract();
    const derivedResult = candidate.publicationArtifact.metricResults.find(
      (result) => result.metricId === "framework-share",
    );
    if (!derivedResult) throw new Error("Expected derived result fixture");
    derivedResult.value = value;
    candidate.publicationArtifact.contentDigestSha256 =
      statisticsPublicationArtifactDigest(
        candidate.publicationArtifact,
        APPROVED_CONTENT,
      );

    expect(validateStatisticsPublication(candidate, NOW).failedChecks)
      .toContainEqual(expect.objectContaining({ id: "publication_artifact" }));
  });

  it("rejects self-cycles and derived-metric inputs", () => {
    const candidate = publishableContract();
    candidate.derivedFormulas[0] = {
      ...candidate.derivedFormulas[0],
      sourceMetricIds: ["framework-share"],
    };

    const result = validateStatisticsPublication(candidate, NOW);
    expect(result.canPublish).toBe(false);
    expect(result.failedChecks.map((check) => check.id)).toEqual(
      expect.arrayContaining(["derived_formulas", "source_integrity"]),
    );
  });

  it("rejects duplicate IDs, incomplete formula mappings, and weak revisions", () => {
    const candidate = publishableContract();
    candidate.sources.push({ ...candidate.sources[0] });
    candidate.metrics.push({ ...candidate.metrics[0] });
    candidate.derivedFormulas.push({ ...candidate.derivedFormulas[0] });
    candidate.reproducibility.codeRevision = "x";

    const result = validateStatisticsPublication(candidate, NOW);
    expect(result.canPublish).toBe(false);
    expect(result.failedChecks.map((check) => check.id)).toEqual(
      expect.arrayContaining(["sources", "metric_definitions", "derived_formulas", "reproducibility"]),
    );
  });

  it("rejects invalid timezones and stale current-year presentation loopholes", () => {
    const candidate = publishableContract();
    candidate.observation.timezone = "Mars/Olympus";
    candidate.observation.endsAt = "2024-01-01T00:00:00.000Z";
    candidate.freshness.updatedAt = "2026-08-10T00:00:00.000Z";
    candidate.freshness.maxAgeDays = 2_000;
    candidate.reproducibility.codeRevision = "x";

    const result = validateStatisticsPublication(candidate, NOW);
    expect(result.canPublish).toBe(false);
    expect(result.failedChecks.map((check) => check.id)).toEqual(
      expect.arrayContaining([
        "observation_period",
        "reproducibility",
        "freshness",
        "display_year",
      ]),
    );
  });
});
