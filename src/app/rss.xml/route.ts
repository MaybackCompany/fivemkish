import { POSTS } from "@/content/blog/posts";
import { publishedArticleCards } from "@/lib/blog-public";
import { fetchOpinlyRssItems } from "@/lib/opinly";
import { SITE_URL } from "@/lib/seo-meta";
import { isLaunchApprovedContent, launchReadyStaticPosts } from "@/lib/content-launch-policy";
import {
  type CanonicalRouteContext,
  resolveRouteDisposition,
} from "@/lib/public-routes";

// Sitewide blog RSS feed at /rss.xml. Merges all three blog sources — the
// static registry, the DB Blog OS, and Opinly (/v1/content/rss) — newest
// first. The proxy's static-file matcher (\.xml$) lets this through without
// locale routing; the Opinly webhook revalidates it on publish.

export const revalidate = 3600;

const FEED_LIMIT = 30;
function isCanonicalBlogSlug(
  slug: string,
  indexEvidence?: CanonicalRouteContext["indexEvidence"],
): boolean {
  return resolveRouteDisposition(`/blog/${slug}`, { indexEvidence }).disposition === "index";
}

interface FeedItem {
  slug: string;
  title: string;
  description: string;
  date: Date;
  categories: string[];
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET(): Promise<Response> {
  const [dbCards, opinlyItems] = await Promise.all([
    publishedArticleCards().catch(() => []),
    fetchOpinlyRssItems(20),
  ]);

  const seen = new Set<string>();
  const items: FeedItem[] = [];
  const push = (item: FeedItem) => {
    if (seen.has(item.slug) || Number.isNaN(item.date.getTime())) return;
    seen.add(item.slug);
    items.push(item);
  };

  // Static-first collision rule: registry, then DB, then Opinly.
  for (const p of launchReadyStaticPosts(POSTS)) {
    if (!isCanonicalBlogSlug(p.slug)) continue;
    push({
      slug: p.slug,
      title: p.title,
      description: p.description,
      date: new Date(p.updatedAt ?? p.publishedAt),
      categories: [p.category],
    });
  }
  for (const a of dbCards) {
    if (!isCanonicalBlogSlug(a.slug, "approved-dynamic-blog")) {
      continue;
    }
    push({
      slug: a.slug,
      title: a.title,
      description: a.excerpt,
      date: a.publishedAt ?? a.updatedAt,
      categories: [a.category || a.cluster].filter(Boolean),
    });
  }
  for (const o of opinlyItems) {
    if (
      !isLaunchApprovedContent({
        source: "opinly",
        slug: o.slug,
        qualityAdapterApproved: false,
      }) ||
      !isCanonicalBlogSlug(o.slug, "approved-dynamic-blog")
    ) {
      continue;
    }
    push({
      slug: o.slug,
      title: o.title,
      description: o.description ?? "",
      date: new Date(o.date),
      categories: o.categories ?? [],
    });
  }

  items.sort((a, b) => b.date.getTime() - a.date.getTime());
  const top = items.slice(0, FEED_LIMIT);

  const xmlItems = top
    .map((item) => {
      const url = `${SITE_URL}/blog/${item.slug}`;
      const cats = item.categories
        .map((c) => `      <category>${escapeXml(c)}</category>`)
        .join("\n");
      return `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(url)}</link>
      <guid isPermaLink="true">${escapeXml(url)}</guid>
      <description>${escapeXml(item.description)}</description>
      <pubDate>${item.date.toUTCString()}</pubDate>
${cats ? `${cats}\n` : ""}    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>FiveMCoach Blog</title>
    <link>${SITE_URL}/blog</link>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
    <description>FiveM server guides, fixes, and growth playbooks from FiveMCoach.</description>
    <language>en-us</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${xmlItems}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
