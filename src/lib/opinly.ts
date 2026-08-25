import { z } from "zod";
import { statisticsPublicationAllowsSlug } from "@/lib/statistics-contract";

// Opinly headless blog API client (read-only). Server-only: the bearer key
// must never reach the client bundle, so nothing here may be imported from a
// "use client" module.
//
// Env: OPINLY_API_KEY. When it is absent every fetcher resolves to null/[] so
// the blog renders exactly as before the integration — the Opinly source is
// dormant, never a 500. Base URL verified against the live OpenAPI spec
// (paths are /v1/... on the sdk.opinly.ai origin).

const API_ORIGIN = "https://sdk.opinly.ai";
const CDN_BASE = "https://cdn.opinly.ai/394KaKQnAb9yfSQ7yZZYl";

/** Default ISR window for Opinly data; the Svix webhook revalidates sooner. */
const REVALIDATE_SECONDS = 300;

// ---------------------------------------------------------------------------
// Schemas (boundary validation — the API is external input)
// ---------------------------------------------------------------------------

const imageSchema = z
  .object({
    fileKey: z.string().nullable(),
    alt: z.string().nullable().optional(),
    altText: z.string().nullable().optional(),
    title: z.string().nullable().optional(),
    caption: z.string().nullable().optional(),
  })
  .nullable();

const categorySchema = z
  .object({ slug: z.string(), name: z.string(), description: z.string() })
  .nullable();

const tagSchema = z.object({ slug: z.string(), name: z.string() });

const listPostSchema = z.object({
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  firstPublishedAt: z.string(),
  lastPublishedAt: z.string(),
  image: imageSchema,
  category: categorySchema,
  author: z
    .object({
      name: z.string(),
      slug: z.string(),
      fileKey: z.string().nullable(),
      bio: z.string().nullable(),
    })
    .nullable(),
  tags: z.array(tagSchema),
});

const postListSchema = z.object({
  data: z.array(listPostSchema),
  has_more: z.boolean(),
  next_cursor: z.string().nullable(),
});

export interface OpinlyContentMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface OpinlyContentNode {
  type?: string;
  attrs?: Record<string, unknown>;
  marks?: OpinlyContentMark[];
  text?: string;
  content?: OpinlyContentNode[];
}

const contentNodeSchema: z.ZodType<OpinlyContentNode> = z.lazy(() =>
  z.object({
    type: z.string().optional(),
    attrs: z.record(z.string(), z.unknown()).optional(),
    marks: z
      .array(
        z.object({
          type: z.string(),
          attrs: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .optional(),
    text: z.string().optional(),
    content: z.array(contentNodeSchema).optional(),
  }),
);

const fullPostSchema = z.object({
  content: contentNodeSchema,
  title: z.string(),
  slug: z.string(),
  description: z.string(),
  metaDescription: z.string().nullable(),
  metaTitle: z.string().nullable(),
  titleFile: imageSchema,
  firstPublishedAt: z.string(),
  modifiedAt: z.string(),
  author: z
    .object({
      name: z.string(),
      fileKey: z.string().nullable(),
      bio: z.string().nullable(),
      slug: z.string(),
    })
    .nullable(),
  faqs: z
    .array(z.object({ question: z.string(), answer: z.string() }))
    .nullable(),
  category: categorySchema,
  tags: z.array(tagSchema),
});

const routesSchema = z.array(
  z.object({
    type: z.enum(["home", "post", "category", "author", "tag"]),
    slug: z.string(),
    lastModified: z.string(),
  }),
);

const categoriesSchema = z.array(
  z.object({
    slug: z.string(),
    title: z.string(),
    description: z.string().nullable(),
    imageUrl: z.string().nullable(),
    posts: z.array(listPostSchema),
  }),
);

const authorsSchema = z.object({
  type: z.literal("authors"),
  data: z.array(
    z.object({
      name: z.string(),
      image: imageSchema,
      bio: z.string().nullable(),
      slug: z.string(),
      posts: z.array(listPostSchema),
    }),
  ),
});

const authorPageSchema = z.union([
  z.object({ type: z.literal("not-found") }),
  z.object({
    type: z.literal("author"),
    data: z.object({
      name: z.string(),
      slug: z.string(),
      image: imageSchema,
      bio: z.string().nullable(),
      posts: z.array(listPostSchema),
    }),
  }),
]);

const rssSchema = z.array(
  z.object({
    slug: z.string(),
    title: z.string(),
    description: z.string().optional(),
    date: z.string(),
    categories: z.array(z.string()).optional(),
  }),
);

export type OpinlyListPost = z.infer<typeof listPostSchema>;
export type OpinlyPostList = z.infer<typeof postListSchema>;
export type OpinlyFullPost = z.infer<typeof fullPostSchema>;
export type OpinlyRoute = z.infer<typeof routesSchema>[number];
export type OpinlyCategory = z.infer<typeof categoriesSchema>[number];
export type OpinlyAuthor = z.infer<typeof authorsSchema>["data"][number];
export type OpinlyRssItem = z.infer<typeof rssSchema>[number];

// ---------------------------------------------------------------------------
// Fetch layer
// ---------------------------------------------------------------------------

export function opinlyEnabled(): boolean {
  return Boolean(process.env.OPINLY_API_KEY);
}

/** CDN URL for an Opinly fileKey; passes through absolute URLs unchanged. */
export function opinlyImageUrl(fileKey: string | null | undefined): string | null {
  if (!fileKey) return null;
  if (fileKey.startsWith("http://") || fileKey.startsWith("https://")) return fileKey;
  return `${CDN_BASE}/${fileKey.replace(/^\//, "")}`;
}

async function opinlyFetch<T>(
  path: string,
  schema: z.ZodType<T>,
  options: { failOnError?: boolean; revalidate?: number } = {},
): Promise<T | null> {
  const key = process.env.OPINLY_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`${API_ORIGIN}${path}`, {
      headers: { Authorization: `Bearer ${key}` },
      next: { revalidate: options.revalidate ?? REVALIDATE_SECONDS },
    });
    if (res.status === 404) {
      if (options.failOnError) {
        throw new Error("Opinly discovery source failed: HTTP 404");
      }
      return null;
    }
    if (!res.ok) {
      if (options.failOnError) {
        throw new Error(`Opinly discovery source failed: HTTP ${res.status}`);
      }
      console.error(`[opinly] GET ${path} -> HTTP ${res.status}`);
      return null;
    }
    const parsed = schema.safeParse(await res.json());
    if (!parsed.success) {
      if (options.failOnError) {
        throw new Error("Opinly discovery source failed: invalid response");
      }
      console.error(
        `[opinly] GET ${path} response failed schema validation:`,
        parsed.error.issues.slice(0, 3),
      );
      return null;
    }
    return parsed.data;
  } catch (err) {
    if (options.failOnError) {
      throw err instanceof Error
        ? err
        : new Error(`Opinly discovery source failed: ${String(err)}`);
    }
    console.error(`[opinly] GET ${path} failed:`, err);
    return null;
  }
}

export interface OpinlyPostsQuery {
  limit?: number;
  cursor?: string;
  category?: string;
  author?: string;
  tag?: string;
  sort?: "newest" | "oldest";
}

export async function fetchOpinlyPosts(
  query: OpinlyPostsQuery = {},
): Promise<OpinlyPostList | null> {
  const params = new URLSearchParams();
  params.set("limit", String(query.limit ?? 12));
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.category) params.set("category", query.category);
  if (query.author) params.set("author", query.author);
  if (query.tag) params.set("tag", query.tag);
  if (query.sort) params.set("sort", query.sort);
  return opinlyFetch(`/v1/content/posts?${params.toString()}`, postListSchema);
}

export async function fetchOpinlyPost(slug: string): Promise<OpinlyFullPost | null> {
  if (!slug || slug.length > 200 || !statisticsPublicationAllowsSlug(slug)) return null;
  return opinlyFetch(
    `/v1/content/post?slug=${encodeURIComponent(slug)}`,
    fullPostSchema,
  );
}

export async function fetchOpinlyRoutes(
  options: { failOnError?: boolean } = {},
): Promise<OpinlyRoute[]> {
  return (await opinlyFetch("/v1/content/routes", routesSchema, options)) ?? [];
}

export async function fetchOpinlyCategories(
  options: { failOnError?: boolean } = {},
): Promise<OpinlyCategory[]> {
  return (await opinlyFetch("/v1/content/categories", categoriesSchema, options)) ?? [];
}

export async function fetchOpinlyAuthors(): Promise<OpinlyAuthor[]> {
  const res = await opinlyFetch("/v1/content/authors", authorsSchema);
  return res?.data ?? [];
}

export async function fetchOpinlyAuthor(slug: string): Promise<OpinlyAuthor | null> {
  if (!slug || slug.length > 200) return null;
  const res = await opinlyFetch(
    `/v1/content/authors/${encodeURIComponent(slug)}`,
    authorPageSchema,
  );
  return res && res.type === "author" ? res.data : null;
}

export async function fetchOpinlyRssItems(limit = 20): Promise<OpinlyRssItem[]> {
  return (await opinlyFetch(`/v1/content/rss?limit=${limit}`, rssSchema)) ?? [];
}

// ---------------------------------------------------------------------------
// Derived helpers
// ---------------------------------------------------------------------------

/** Words-per-minute estimate over the rich-content tree; null when unknown. */
export function opinlyReadingTime(node: OpinlyContentNode): number | null {
  let words = 0;
  const walk = (n: OpinlyContentNode) => {
    if (n.text) words += n.text.split(/\s+/).filter(Boolean).length;
    n.content?.forEach(walk);
  };
  walk(node);
  if (words === 0) return null;
  return Math.max(1, Math.round(words / 220));
}
