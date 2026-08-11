import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/permissions";
import { PATHS } from "@/lib/curriculum";

// GET /api/search?q=term — unified member search index.
//
// Covers Course, Tool, Event, Resource, and the static FiveM School lessons
// (from the in-memory curriculum). Auth-gated; each group is capped so the
// query stays fast on the live DB.
//
// Response shape (backward + forward compatible):
//   {
//     posts:   [...],   // legacy array, always empty since the community removal
//     courses: [...],   // legacy array, consumed by SearchDropdown today
//     groups:  [        // unified shape for the Cmd+K palette (phase 2)
//       { type, label, results: SearchHit[] }
//     ],
//   }
// where SearchHit = { type, title, subtitle, href, icon }.

export type SearchHitType =
  | "course"
  | "tool"
  | "event"
  | "resource"
  | "lesson";

export interface SearchHit {
  type: SearchHitType;
  title: string;
  subtitle: string;
  /** Locale-relative path (leading slash, no locale) or absolute URL (tools). */
  href: string;
  /** Lucide icon name (string so server + client agree). */
  icon: string;
}

export interface SearchGroup {
  type: SearchHitType;
  label: string;
  results: SearchHit[];
}

// Per-group caps keep the unified query bounded.
const CAP = {
  course: 5,
  tool: 6,
  event: 5,
  resource: 6,
  lesson: 6,
} as const;

const GROUP_LABEL: Record<SearchHitType, string> = {
  course: "Courses",
  tool: "Tools",
  event: "Events",
  resource: "Resources",
  lesson: "Lessons",
};

// ── Static lesson index ──────────────────────────────────────────────────────
// Flatten the curriculum once at module load. Lessons live at
// /school/lessons/<slug>; persona is derived from the owning track
// (server -> server owner; scripts/gameworld -> developer).
interface LessonIndexEntry {
  slug: string;
  title: string;
  blurb: string;
  track: "server" | "scripts" | "gameworld";
  haystack: string;
}

const LESSON_INDEX: readonly LessonIndexEntry[] = PATHS.flatMap((path) =>
  path.modules.flatMap((mod) =>
    mod.lessons.map((lesson) => ({
      slug: lesson.slug,
      title: lesson.title,
      blurb: lesson.blurb,
      track: path.id,
      haystack: `${lesson.title} ${lesson.blurb} ${lesson.tag}`.toLowerCase(),
    })),
  ),
);

function searchLessons(q: string): SearchHit[] {
  const needle = q.toLowerCase();
  const hits: SearchHit[] = [];
  for (const entry of LESSON_INDEX) {
    if (entry.haystack.includes(needle)) {
      hits.push({
        type: "lesson",
        title: entry.title,
        subtitle: entry.blurb,
        href: `/school/lessons/${entry.slug}`,
        icon: "BookOpen",
      });
      if (hits.length >= CAP.lesson) break;
    }
  }
  return hits;
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length < 2) {
    return NextResponse.json({ posts: [], courses: [], groups: [] });
  }
  if (q.length > 100) q = q.slice(0, 100);
  const term = q;

  try {
    const now = new Date();

    const [courses, tools, events, resources] = await Promise.all([
      // Courses — published only.
      db.course.findMany({
        where: {
          published: true,
          OR: [
            { title: { contains: term } },
            { description: { contains: term } },
          ],
        },
        orderBy: { position: "asc" },
        take: CAP.course,
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          coverImage: true,
          permissionLevel: true,
          _count: { select: { modules: true } },
        },
      }),

      // Tools — published curated registry (the unified Tool model).
      db.tool.findMany({
        where: {
          published: true,
          OR: [
            { name: { contains: term } },
            { description: { contains: term } },
          ],
        },
        orderBy: [{ featured: "desc" }, { position: "asc" }],
        take: CAP.tool,
        select: {
          id: true,
          name: true,
          description: true,
          url: true,
          audience: true,
          iconKey: true,
        },
      }),

      // Events — published and not yet ended (upcoming/ongoing).
      db.event.findMany({
        where: {
          published: true,
          startTime: { gte: now },
          OR: [
            { title: { contains: term } },
            { description: { contains: term } },
          ],
        },
        orderBy: { startTime: "asc" },
        take: CAP.event,
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          startTime: true,
        },
      }),

      // Resources — published only.
      db.resource.findMany({
        where: {
          published: true,
          OR: [
            { title: { contains: term } },
            { description: { contains: term } },
          ],
        },
        orderBy: { position: "asc" },
        take: CAP.resource,
        select: {
          id: true,
          title: true,
          slug: true,
          description: true,
          kind: true,
          externalUrl: true,
        },
      }),
    ]);

    const lessons = searchLessons(term);

    // ── Map each source to the unified SearchHit shape ───────────────────────
    const courseHits: SearchHit[] = courses.map((c) => ({
      type: "course",
      title: c.title,
      subtitle:
        c._count.modules > 0
          ? `${c._count.modules} module${c._count.modules === 1 ? "" : "s"}`
          : "Course",
      href: `/classroom/${c.slug}`,
      icon: "PlayCircle",
    }));

    const toolHits: SearchHit[] = tools.map((t) => ({
      type: "tool",
      title: t.name,
      subtitle: t.description.slice(0, 120) || "Tool",
      // Tools link out to their canonical URL (kept as-is; absolute).
      href: t.url,
      icon: t.iconKey ?? "Wrench",
    }));

    const eventHits: SearchHit[] = events.map((e) => ({
      type: "event",
      title: e.title,
      subtitle: new Date(e.startTime).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
      // No per-event detail route yet; the calendar is the canonical surface.
      href: "/calendar",
      icon: "CalendarClock",
    }));

    const resourceHits: SearchHit[] = resources.map((r) => ({
      type: "resource",
      title: r.title,
      subtitle: r.description?.slice(0, 120) || r.kind,
      // Link resources are external; templates/files route through the
      // download endpoint by id (access-gated server-side).
      href: r.externalUrl ?? `/api/resources/${r.id}/access`,
      icon: "FileDown",
    }));

    const groups: SearchGroup[] = (
      [
        { type: "lesson", hits: lessons },
        { type: "course", hits: courseHits },
        { type: "tool", hits: toolHits },
        { type: "event", hits: eventHits },
        { type: "resource", hits: resourceHits },
      ] as const
    )
      .filter((g) => g.hits.length > 0)
      .map((g) => ({
        type: g.type,
        label: GROUP_LABEL[g.type],
        results: g.hits,
      }));

    // Keep `posts` + `courses` keys for the existing SearchDropdown consumer.
    return NextResponse.json({ posts: [], courses, groups });
  } catch (error) {
    console.error("Search error:", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}

