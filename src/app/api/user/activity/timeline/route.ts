import { NextResponse } from "next/server";
import { getSession } from "@/lib/permissions";
import { db } from "@/lib/db";

// GET /api/user/activity/timeline
// Returns the user's last ~15 actions across lessons, RSVPs, and milestones.
// Sorted desc by timestamp. Each item has: type, title, href, timestamp.

type TimelineItem = {
  type: "lesson" | "rsvp" | "milestone";
  title: string;
  context?: string;
  href: string;
  timestamp: string;
};

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const userId = session.user.id;
  const LIMIT_PER_TYPE = 8;

  const [lessons, rsvps, milestones] = await Promise.all([
    db.lessonProgress.findMany({
      where: { userId, completed: true },
      orderBy: { completedAt: "desc" },
      take: LIMIT_PER_TYPE,
      include: {
        lesson: {
          select: {
            title: true,
            module: {
              select: {
                title: true,
                course: { select: { slug: true, title: true } },
              },
            },
          },
        },
      },
    }),
    db.eventRsvp.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: LIMIT_PER_TYPE,
      select: {
        createdAt: true,
        event: { select: { id: true, title: true, startTime: true } },
      },
    }),
    db.userMilestoneProgress.findMany({
      where: { userId, completed: true },
      orderBy: { completedAt: "desc" },
      take: LIMIT_PER_TYPE,
      include: { milestone: { select: { title: true, actionUrl: true } } },
    }),
  ]);

  const items: TimelineItem[] = [];

  for (const l of lessons) {
    if (!l.completedAt) continue;
    items.push({
      type: "lesson",
      title: `Completed: ${l.lesson.title}`,
      context: l.lesson.module?.course?.title ?? l.lesson.module?.title ?? undefined,
      href: l.lesson.module?.course?.slug
        ? `/classroom/${l.lesson.module.course.slug}`
        : "/classroom",
      timestamp: l.completedAt.toISOString(),
    });
  }
  for (const r of rsvps) {
    items.push({
      type: "rsvp",
      title: `RSVPed: ${r.event.title}`,
      context: new Date(r.event.startTime).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      href: `/calendar`,
      timestamp: r.createdAt.toISOString(),
    });
  }
  for (const m of milestones) {
    if (!m.completedAt) continue;
    items.push({
      type: "milestone",
      title: `Milestone: ${m.milestone.title}`,
      href: m.milestone.actionUrl ?? "/dashboard",
      timestamp: m.completedAt.toISOString(),
    });
  }

  items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  return NextResponse.json({ items: items.slice(0, 15) });
}

