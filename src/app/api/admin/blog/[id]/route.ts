import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/permissions";
import type { BlogArticleInput } from "@/lib/blog-qa";
import {
  articleInputFromBody,
  blogPublicationDecision,
  scheduledAtFromBody,
  BLOG_STATUSES,
} from "@/lib/blog-admin";
import { sanitizeHtml } from "@/lib/sanitize";

type Params = { params: Promise<{ id: string }> };
const MAX_BLOCKS_JSON_LENGTH = 1_000_000;

type SanitizedBlocksJson =
  | { ok: true; value: string }
  | { ok: false; error: string };

/**
 * Validate the stored block envelope and sanitize its only raw-HTML field.
 * Every other block value is rendered through React text/attribute escaping;
 * paragraph HTML is the deliberate rich-text exception and needs this write
 * boundary in addition to the public render boundary.
 */
function sanitizeBlocksJson(raw: string): SanitizedBlocksJson {
  if (raw.length > MAX_BLOCKS_JSON_LENGTH) {
    return { ok: false, error: "blocksJson exceeds the maximum size" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "blocksJson must be valid JSON" };
  }

  if (!Array.isArray(parsed)) {
    return { ok: false, error: "blocksJson must be an array" };
  }

  const sanitized: Record<string, unknown>[] = [];
  for (const candidate of parsed) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
      return { ok: false, error: "Each blog block must be an object" };
    }

    const block = candidate as Record<string, unknown>;
    if (typeof block.type !== "string") {
      return { ok: false, error: "Each blog block must have a type" };
    }
    if (block.type === "p" && typeof block.html !== "string") {
      return { ok: false, error: "Paragraph block html must be a string" };
    }

    sanitized.push(
      block.type === "p"
        ? { ...block, html: sanitizeHtml(block.html as string) }
        : block,
    );
  }

  return { ok: true, value: JSON.stringify(sanitized) };
}

// GET /api/admin/blog/[id] — article + live QA checks
export async function GET(_req: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  const article = await db.blogArticle.findUnique({ where: { id } });
  if (!article) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const decision = blogPublicationDecision(article as unknown as BlogArticleInput);
  return NextResponse.json({ article, ...decision });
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
  let sanitizedBlocksJson: string | undefined;
  if (hasBlocksJson) {
    const result = sanitizeBlocksJson(record.blocksJson as string);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    sanitizedBlocksJson = result.value;
  }

  const isFullForm = "slug" in record || "title" in record;
  if (hasBlocksJson && !isFullForm) {
    const decision = blogPublicationDecision({
      ...existing,
      blocksJson: sanitizedBlocksJson,
    } as unknown as BlogArticleInput);
    if (
      ["published", "scheduled"].includes(existing.status) &&
      decision.statisticsBlocked
    ) {
      return NextResponse.json(
        {
          error: "Statistics publication blocked: evidence contract failing",
          ...decision,
          failedChecks: decision.statisticsBlocked
            ? decision.statisticsFailedChecks
            : undefined,
        },
        { status: 422 },
      );
    }
    const updated = await db.blogArticle.update({
      where: { id },
      data: { blocksJson: sanitizedBlocksJson },
    });
    return NextResponse.json({ article: updated, ...decision });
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

  const decision = blogPublicationDecision({
    ...input,
    blocksJson: sanitizedBlocksJson ?? existing.blocksJson,
  } as BlogArticleInput);
  if (requestedStatus === "published" && !decision.canPublish) {
    return NextResponse.json(
      {
        error: decision.statisticsBlocked
          ? "Statistics publication blocked: evidence contract failing"
          : "Publishing blocked: hard QA rules failing",
        ...decision,
        failedChecks: decision.statisticsBlocked
          ? decision.statisticsFailedChecks
          : undefined,
      },
      { status: 422 },
    );
  }
  // Scheduling is publishing with a timer: same QA gate, plus a future date.
  if (requestedStatus === "scheduled") {
    if (!decision.canPublish) {
      return NextResponse.json(
        {
          error: decision.statisticsBlocked
            ? "Statistics publication blocked: evidence contract failing"
            : "Scheduling blocked: hard QA rules failing",
          ...decision,
          failedChecks: decision.statisticsBlocked
            ? decision.statisticsFailedChecks
            : undefined,
        },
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
      ...(sanitizedBlocksJson !== undefined ? { blocksJson: sanitizedBlocksJson } : {}),
      status: requestedStatus,
      // Publishing (or any non-scheduled status) clears the timer.
      scheduledAt: requestedStatus === "scheduled" ? scheduledAt : null,
      publishedAt:
        requestedStatus === "published"
          ? existing.publishedAt ?? new Date()
          : existing.publishedAt,
    },
  });
  return NextResponse.json({ article: updated, ...decision });
}

// DELETE /api/admin/blog/[id]
export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await requireAdmin();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { id } = await params;
  await db.blogArticle.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
