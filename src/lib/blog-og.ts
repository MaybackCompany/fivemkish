import { SITE_URL } from "@/lib/seo-meta";

/**
 * Build the URL for the branded /og cover card for a blog post. Used as the
 * cover when a post has no real heroImage (every DB post today), as the
 * per-post social image (og:image / twitter) so shares stop falling back to one
 * shared default, and as the BlogPosting schema image.
 *
 * Size defaults to the 16:10 listing ratio (1200x750) the blog cards crop to;
 * pass the social ratio (1200x630) for og:image so the declared dimensions
 * match the rendered card.
 */
export interface OgCoverInput {
  title: string;
  category: string;
  author: string;
  readingTime: number | string;
}

export function ogCover(
  card: OgCoverInput,
  size: { w: number; h: number } = { w: 1200, h: 750 },
): string {
  const p = new URLSearchParams({
    title: card.title,
    category: card.category,
    author: card.author,
    readingTime: String(card.readingTime),
    w: String(size.w),
    h: String(size.h),
  });
  return `${SITE_URL}/og?${p.toString()}`;
}

/** Social/OG ratio (1200x630) variant, matching the og:image declared dims. */
export function ogCoverSocial(card: OgCoverInput): string {
  return ogCover(card, { w: 1200, h: 630 });
}

/**
 * Keep generated covers on the active request origin when they are rendered in
 * the page. Metadata deliberately continues to use the absolute production
 * URL, but visible article images should use the same-origin `/og` route in
 * local production previews, staging and production alike.
 */
export function ogCoverForPage(src: string): string {
  if (!src.startsWith(SITE_URL)) {
    return src;
  }

  const url = new URL(src);
  return `${url.pathname}${url.search}`;
}
