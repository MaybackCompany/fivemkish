import {
  canPublish as canPublishQa,
  canonicalUrlOk,
  runQaChecks,
  type BlogArticleInput,
  type QaCheck,
} from "@/lib/blog-qa";
import {
  FIVEM_SERVER_STATISTICS_SLUG,
  FIVEM_SERVER_STATISTICS_CANDIDATE,
  validateStatisticsArticlePublication,
  type FailedStatisticsPublicationCheck,
  type StatisticsPublicationContract,
} from "@/lib/statistics-contract";

export const BLOG_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const BLOG_STATUSES = ["draft", "review", "scheduled", "published", "archived"] as const;

export interface BlogPublicationDecision {
  checks: QaCheck[];
  canPublish: boolean;
  statisticsBlocked: boolean;
  statisticsFailedChecks: FailedStatisticsPublicationCheck[];
  publicationBlockReasons: string[];
}

/** One decision shared by admin reads, controls, and the write boundary. */
export function blogPublicationDecision(
  article: BlogArticleInput,
  now = new Date(),
  statisticsContract: StatisticsPublicationContract = FIVEM_SERVER_STATISTICS_CANDIDATE,
): BlogPublicationDecision {
  const checks = runQaChecks(article);
  const qaReasons = checks
    .filter((check) => check.level === "hard" && !check.pass)
    .map((check) => `QA: ${check.label}`);
  const statisticsValidation =
    article.slug === FIVEM_SERVER_STATISTICS_SLUG
      ? validateStatisticsArticlePublication(
          statisticsContract,
          article,
          now,
        )
      : null;
  const statisticsBlocked = statisticsValidation?.canPublish === false;
  const statisticsReasons = statisticsBlocked
    ? statisticsValidation.failedChecks.map(
        (check) => `Statistics: ${check.reason}`,
      )
    : [];
  const publicationBlockReasons = [...statisticsReasons, ...qaReasons];

  return {
    checks,
    canPublish: canPublishQa(checks) && !statisticsBlocked,
    statisticsBlocked,
    statisticsFailedChecks: statisticsValidation?.failedChecks ?? [],
    publicationBlockReasons,
  };
}

/** Parse an optional ISO scheduledAt from an untrusted payload. */
export function scheduledAtFromBody(body: Record<string, unknown>): Date | null {
  const raw = body.scheduledAt;
  if (typeof raw !== "string" || !raw.trim()) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Coerce an untrusted admin payload into a bounded, typed article input. */
export function articleInputFromBody(
  body: Record<string, unknown>,
): BlogArticleInput & {
  canonicalUrl: string;
  noindex: boolean;
  authorRole: string;
  reviewerRole: string;
  secondaryCta: string;
  stickyCtaMode: string;
  stickyCtaLabel: string;
  stickyCtaHref: string;
  heroImage: string;
  ogImage: string;
  videoUrl: string;
  faqJson: string;
  sourcesJson: string;
  pricingJson: string;
  leadMagnetJson: string;
  stepsMd: string;
} {
  const s = (k: string, max = 5000) => String(body[k] ?? "").slice(0, max);
  // Off-host canonicals are cleared here so they can never reach the DB.
  const canonicalUrl = s("canonicalUrl", 300).trim();
  return {
    slug: s("slug", 120).toLowerCase().trim(),
    title: s("title", 200),
    metaTitle: s("metaTitle", 120),
    metaDescription: s("metaDescription", 400),
    excerpt: s("excerpt", 1000),
    canonicalUrl: canonicalUrlOk(canonicalUrl) ? canonicalUrl : "",
    noindex: Boolean(body.noindex),
    authorName: s("authorName", 100),
    authorRole: s("authorRole", 100),
    reviewerName: s("reviewerName", 100),
    reviewerRole: s("reviewerRole", 100),
    category: s("category", 60),
    cluster: s("cluster", 60),
    pillarPath: s("pillarPath", 200),
    funnelStage: ["tofu", "mofu", "bofu"].includes(String(body.funnelStage))
      ? String(body.funnelStage)
      : "tofu",
    targetQueryTheme: s("targetQueryTheme", 400),
    primaryCta: s("primaryCta", 60),
    secondaryCta: s("secondaryCta", 60),
    stickyCtaMode: ["plans", "custom", "off"].includes(s("stickyCtaMode", 12)) ? s("stickyCtaMode", 12) : "plans",
    stickyCtaLabel: s("stickyCtaLabel", 60),
    stickyCtaHref: s("stickyCtaHref", 300),
    heroImage: s("heroImage", 400),
    ogImage: s("ogImage", 400),
    videoUrl: s("videoUrl", 400),
    readingTime: Math.min(60, Math.max(1, Number(body.readingTime) || 5)),
    quickAnswer: s("quickAnswer", 4000),
    bodyMd: s("bodyMd", 120000),
    checklistMd: s("checklistMd", 12000),
    tableMd: s("tableMd", 20000),
    commonMistakesMd: s("commonMistakesMd", 20000),
    quasarOpinionMd: s("quasarOpinionMd", 12000),
    faqJson: s("faqJson", 20000) || "[]",
    sourcesJson: s("sourcesJson", 8000) || "[]",
    relatedSlugsJson: s("relatedSlugsJson", 4000) || "[]",
    pricingJson: s("pricingJson", 8000) || "[]",
    leadMagnetJson: s("leadMagnetJson", 4000) || "{}",
    stepsMd: s("stepsMd", 8000),
  };
}
