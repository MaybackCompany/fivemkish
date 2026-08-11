import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import { runQaChecks, canPublish, type BlogArticleInput } from "@/lib/blog-qa";
import { articleInputFromBody, scheduledAtFromBody, BLOG_STATUSES } from "@/lib/blog-admin";

type Params = { params: Promise<{ id: string }> };

// GET /api/admin/blog/[id] — article + live QA checks
export async function GET(_req: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const article = await db.blogArticle.findUnique({ where: { id } });
  if (!article) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const checks = runQaChecks(article as unknown as BlogArticleInput);
  return NextResponse.json({ article, checks, canPublish: canPublish(checks) });
}

// PUT /api/admin/blog/[id] — update; publishing is gated on hard QA rules
export async function PUT(req: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const existing = await db.blogArticle.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  const record = body as Record<string, unknown>;

  // Block-editor save: a merge-safe { blocksJson } patch that must NOT run
  // through articleInputFromBody (which would coerce every other column to ""
  // and wipe the article). Detected by the presence of blocksJson with none of
  // the full-form identity fields. The markdown columns are left intact.
  const hasBlocksJson = typeof record.blocksJson === "string";
  const isFullForm = "slug" in record || "title" in record;
  if (hasBlocksJson && !isFullForm) {
    const updated = await db.blogArticle.update({
      where: { id },
      data: { blocksJson: String(record.blocksJson).slice(0, 1_000_000) },
    });
    const checks = runQaChecks(updated as unknown as BlogArticleInput);
    return NextResponse.json({ article: updated, checks, canPublish: canPublish(checks) });
  }

  const input = articleInputFromBody(record);
  const requestedStatus = (BLOG_STATUSES as readonly string[]).includes(String(record.status))
    ? String(record.status)
    : existing.status;
  const scheduledAt = scheduledAtFromBody(record) ?? existing.scheduledAt;

  // Slug collision (other article)
  const slugClash = await db.blogArticle.findFirst({
    where: { slug: input.slug, NOT: { id } },
    select: { slug: true },
  });
  if (slugClash) {
    return NextResponse.json({ error: "Another article already uses this slug" }, { status: 409 });
  }

  const checks = runQaChecks(input);
  if (requestedStatus === "published" && !canPublish(checks)) {
    return NextResponse.json(
      { error: "Publishing blocked: hard QA rules failing", checks },
      { status: 422 },
    );
  }
  // Scheduling is publishing with a timer: same QA gate, plus a future date.
  if (requestedStatus === "scheduled") {
    if (!canPublish(checks)) {
      return NextResponse.json(
        { error: "Scheduling blocked: hard QA rules failing", checks },
        { status: 422 },
      );
    }
    if (!scheduledAt || scheduledAt.getTime() <= Date.now()) {
      return NextResponse.json(
        { error: "Scheduling requires a future date and time" },
        { status: 422 },
      );
    }
  }

  const updated = await db.blogArticle.update({
    where: { id },
    data: {
      ...input,
      // Persist blocks alongside the full form when the client sends them
      // (e.g. a converted article saved from the block editor's full payload).
      ...(hasBlocksJson ? { blocksJson: String(record.blocksJson).slice(0, 1_000_000) } : {}),
      status: requestedStatus,
      // Publishing (or any non-scheduled status) clears the timer.
      scheduledAt: requestedStatus === "scheduled" ? scheduledAt : null,
      publishedAt:
        requestedStatus === "published"
          ? existing.publishedAt ?? new Date()
          : existing.publishedAt,
    },
  });
  return NextResponse.json({ article: updated, checks, canPublish: canPublish(checks) });
}

// DELETE /api/admin/blog/[id]
export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  await db.blogArticle.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}

