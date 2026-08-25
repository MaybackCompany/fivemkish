import { FREE_LESSON_SLUGS } from "@/lib/curriculum";

const CATEGORY_MINIMUM_PUBLISHED_ARTICLES = 3;
const CATEGORY_MINIMUM_INTRO_WORDS = 10;
const CATEGORY_MINIMUM_INTRO_CHARACTERS = 60;

/**
 * Canonical English paths for School lessons that render their full published
 * content to anonymous visitors. Paid and thin previews are intentionally
 * absent and retain their page-level noindex policy.
 */
export const INDEXABLE_SCHOOL_LESSON_PATHS: readonly string[] = [
  ...FREE_LESSON_SLUGS,
].map((slug) => `/school/lessons/${slug}`);

export function isIndexableSchoolLessonPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, "");
  return INDEXABLE_SCHOOL_LESSON_PATHS.includes(normalized);
}

function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/**
 * An archive introduction must be substantive and authored for that archive.
 * Reject the two template fallbacks used by the legacy category page; those
 * strings do not make a thin archive unique merely by interpolating a title.
 */
export function hasUniqueCategoryIntroduction(
  title: string,
  introduction: string | null | undefined,
): boolean {
  const value = normalizeText(introduction ?? "");
  if (value.length < CATEGORY_MINIMUM_INTRO_CHARACTERS) return false;
  if (value.split(/\s+/).length < CATEGORY_MINIMUM_INTRO_WORDS) return false;

  const lower = value.toLowerCase();
  const normalizedTitle = normalizeText(title).toLowerCase();
  const genericIntroductions = new Set([
    `practical fivem guidance for builders working with ${normalizedTitle}.`,
    `${normalizedTitle} guides and articles from fivem coach.`,
    `${normalizedTitle} guides and articles from fivemcoach.`,
  ]);

  return !genericIntroductions.has(lower);
}

export interface BlogCategoryIndexabilityInput {
  title: string;
  introduction: string | null | undefined;
  publishedSlugs: readonly string[];
}

/**
 * Exact category-archive gate: at least three distinct published articles and
 * substantive unique introductory copy are both required.
 */
export function isIndexableBlogCategoryArchive({
  title,
  introduction,
  publishedSlugs,
}: BlogCategoryIndexabilityInput): boolean {
  const distinctPublishedArticles = new Set(
    publishedSlugs.map((slug) => slug.trim()).filter(Boolean),
  );

  return (
    distinctPublishedArticles.size >= CATEGORY_MINIMUM_PUBLISHED_ARTICLES &&
    hasUniqueCategoryIntroduction(title, introduction)
  );
}
