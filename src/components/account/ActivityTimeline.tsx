"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import {
  PlayCircle, MessageSquare, MessageCircle, Calendar, Flag,
} from "lucide-react";
import { localizedPath } from "@/lib/member-navigation";
import { LoadingState } from "@/components/ui/LoadingState";

type ActivityType = "lesson" | "post" | "comment" | "rsvp" | "milestone";

interface TimelineItem {
  type: ActivityType;
  title: string;
  context?: string;
  href: string;
  timestamp: string;
}

const ICONS: Record<ActivityType, React.ReactNode> = {
  lesson: <PlayCircle className="h-4 w-4" />,
  post: <MessageSquare className="h-4 w-4" />,
  comment: <MessageCircle className="h-4 w-4" />,
  rsvp: <Calendar className="h-4 w-4" />,
  milestone: <Flag className="h-4 w-4" />,
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  if (day < 30) return `${Math.floor(day / 7)}w ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function ActivityTimeline() {
  const locale = useLocale();
  const [items, setItems] = useState<TimelineItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/user/activity/timeline")
      .then((r) => r.json())
      .then((d) => setItems(d.items ?? []))
      .catch(() => setError("Could not load your activity"));
  }, []);

  return (
    <div className="rounded-[var(--r-card)] border border-border bg-[var(--surface)] p-5 mb-4">
      <h2 className="text-sm font-semibold font-display text-foreground mb-1">Your activity</h2>
      <p className="text-[13px] leading-relaxed text-muted-foreground mb-4">
        Lessons, posts, comments, and events you have engaged with.
      </p>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {items === null && !error && (
        <LoadingState label="Loading activity..." />
      )}

      {items !== null && items.length === 0 && (
        <div className="rounded-[var(--r-card)] border border-dashed border-border bg-[var(--surface-2)] p-5 text-center">
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            Nothing here yet. Complete a lesson, post a question, or RSVP to a class and it will show up.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 justify-center">
            <Link
              href={localizedPath(locale, "/classroom")}
              className="inline-flex items-center gap-2 rounded-[var(--r-ctl)] border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Browse classroom
            </Link>
            <Link
              href={localizedPath(locale, "/calendar")}
              className="inline-flex items-center gap-2 rounded-[var(--r-ctl)] border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Open calendar
            </Link>
          </div>
        </div>
      )}

      {items !== null && items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item, idx) => (
            <li key={`${item.type}-${idx}-${item.timestamp}`}>
              <Link
                href={localizedPath(locale, item.href)}
                className="group flex items-start gap-3 rounded-[var(--r-ctl)] border border-transparent hover:border-border hover:bg-muted/40 transition-colors px-3 py-2 -mx-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <span className="shrink-0 mt-0.5 inline-flex items-center justify-center h-7 w-7 rounded-full bg-accent/10 text-accent">
                  {ICONS[item.type]}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{item.title}</p>
                  {item.context && (
                    <p className="text-[13px] leading-relaxed text-muted-foreground truncate">{item.context}</p>
                  )}
                </div>
                <span className="shrink-0 text-xs font-mono text-muted-foreground tabular-nums">
                  {timeAgo(item.timestamp)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

