/**
 * SEO utilities — auto-generation and helpers
 */

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://fivemcoach.com";

export interface SeoFields {
  metaTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  canonicalUrl: string | null;
  ogImage: string | null;
  indexable: boolean;
  hidden: boolean;
}

export const defaultSeo: SeoFields = {
  metaTitle: null,
  metaDescription: null,
  metaKeywords: null,
  canonicalUrl: null,
  ogImage: null,
  indexable: true,
  hidden: false,
};

/**
 * Extract keywords from text content — strips HTML, finds frequent meaningful words
 */
export function extractKeywords(text: string, max = 8): string {
  const stripped = text
    .replace(/<[^>]*>/g, " ")
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .toLowerCase();

  const stopWords = new Set([
    "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for",
    "of", "with", "by", "from", "is", "it", "this", "that", "are", "was",
    "be", "have", "has", "had", "do", "does", "did", "will", "would",
    "could", "should", "may", "might", "can", "not", "no", "so", "if",
    "than", "too", "very", "just", "about", "up", "out", "how", "what",
    "when", "where", "who", "which", "why", "all", "each", "every",
    "both", "few", "more", "most", "other", "some", "such", "only",
    "own", "same", "then", "also", "into", "over", "after", "before",
    "your", "you", "we", "our", "they", "them", "their", "its", "my",
    "me", "he", "she", "him", "her", "his", "us",
  ]);

  const words = stripped.split(/\s+/).filter((w) => w.length > 2 && !stopWords.has(w));
  const freq = new Map<string, number>();
  for (const w of words) {
    freq.set(w, (freq.get(w) || 0) + 1);
  }

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([w]) => w)
    .join(", ");
}

/**
 * Generate a meta description from content — first ~155 chars of meaningful text
 */
export function generateMetaDescription(text: string, maxLen = 155): string {
  const stripped = text
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (stripped.length <= maxLen) return stripped;
  const cut = stripped.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 100 ? cut.slice(0, lastSpace) : cut) + "...";
}

/**
 * Build a canonical URL for a given path.
 *
 * localePrefix "as-needed" (2026-08-10): the default locale is UNPREFIXED.
 * /en/classroom/x now 308s to /classroom/x, and a canonical must never point
 * at a redirecting URL — the exact inversion of the pre-migration rule.
 */
export function buildCanonicalUrl(path: string): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Auto-generate SEO fields for a course
 */
export function autoGenerateCourseSeo(course: {
  title: string;
  slug: string;
  description: string;
  coverImage?: string | null;
}): SeoFields {
  return {
    metaTitle: `${course.title} | FiveM Coach`,
    metaDescription: generateMetaDescription(
      course.description || `Learn ${course.title} at FiveM Coach, coaching and done-for-you FiveM builds from the Quasar Store team.`
    ),
    metaKeywords: extractKeywords(
      `${course.title} ${course.description} game server tebex roblox development`
    ),
    canonicalUrl: buildCanonicalUrl(`/classroom/${course.slug}`),
    ogImage: course.coverImage || null,
    indexable: true,
    hidden: false,
  };
}

