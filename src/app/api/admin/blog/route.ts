import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import type { BlogArticleInput } from "@/lib/blog-qa";
import {
  articleInputFromBody,
  blogPublicationDecision,
  BLOG_SLUG_RE,
} from "@/lib/blog-admin";

// GET /api/admin/blog — list all articles with QA status
export async function GET() {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const articles = await db.blogArticle.findMany({
    orderBy: { updatedAt: "desc" },
  });
  // Same row shape the admin list page computes server-side — the client
  // refresh() swaps this in directly after saves.
  const rows = articles.map((a) => {
    const decision = blogPublicationDecision(a as unknown as BlogArticleInput);
    const { checks } = decision;
    const passed = checks.filter((c) => c.pass).length;
    return {
      id: a.id,
      slug: a.slug,
      title: a.title,
      status: a.status,
      cluster: a.cluster,
      authorName: a.authorName,
      targetQueryTheme: a.targetQueryTheme,
      readingTime: a.readingTime,
      score: checks.length ? Math.round((passed / checks.length) * 100) : 0,
      qaPass: decision.canPublish,
      publicationBlockReasons: decision.publicationBlockReasons,
      viewCount: a.viewCount,
      updatedAt: a.updatedAt.toISOString(),
      publishedAt: a.publishedAt ? a.publishedAt.toISOString() : null,
      scheduledAt: a.scheduledAt ? a.scheduledAt.toISOString() : null,
    };
  });
  return NextResponse.json(rows);
}

// POST /api/admin/blog — create draft
export async function POST(req: NextRequest) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const input = articleInputFromBody(body as Record<string, unknown>);
  if (!BLOG_SLUG_RE.test(input.slug)) {
    return NextResponse.json({ error: "Slug must be lowercase-hyphenated" }, { status: 400 });
  }
  if (!input.title.trim()) {
    return NextResponse.json({ error: "Title required" }, { status: 400 });
  }

  // Duplicate-intent guard (topic registry, spec I): same slug or same target
  // query theme on an existing article -> reject with pointer to update it.
  // The editor's Duplicate action sets duplicate:true — it intentionally
  // copies the intent into a draft, so only the slug stays guarded.
  const isDuplicateCopy = (body as Record<string, unknown>).duplicate === true;
  const dupe = await db.blogArticle.findFirst({
    where: {
      OR: [
        { slug: input.slug },
        ...(!isDuplicateCopy && input.targetQueryTheme.trim()
          ? [{ targetQueryTheme: input.targetQueryTheme.trim() }]
          : []),
      ],
    },
    select: { id: true, slug: true },
  });
  if (dupe) {
    return NextResponse.json(
      { error: `Similar intent already exists (${dupe.slug}). Update that article instead.`, existingId: dupe.id },
      { status: 409 },
    );
  }

  // New drafts inherit the Blog OS default author when the byline is empty,
  // so Settings -> defaultAuthor actually steers creation.
  if (!input.authorName.trim()) {
    const settings = await db.blogSettings.findUnique({ where: { id: "default" } }).catch(() => null);
    if (settings?.defaultAuthor) input.authorName = settings.defaultAuthor;
  }

  const created = await db.blogArticle.create({
    data: { ...input, status: "draft" },
  });
  return NextResponse.json(created, { status: 201 });
}
