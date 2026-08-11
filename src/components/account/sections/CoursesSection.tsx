"use client";

import { useEffect, useState, type ReactElement } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { BookOpen, GraduationCap, Lock } from "lucide-react";
import { localizedPath } from "@/lib/member-navigation";
import { LoadingState } from "@/components/ui/LoadingState";

interface CourseListItem {
  id: string;
  slug: string;
  title: string;
  coverImage: string | null;
  permissionLevel: number;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  locked: boolean;
}

interface PurchaseRow {
  createdAt: string;
  product?: {
    slug?: string;
    type?: string;
  } | null;
}

interface CourseAccessRow {
  id: string;
  slug: string;
  title: string;
  locked: boolean;
  /** Set only when a matching course purchase exists — never faked. */
  purchasedAt: string | null;
  completedLessons: number;
  totalLessons: number;
}

function formatShortDate(value: string): string {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Build the Course access rows from the two real data sources.
 * A course is marked "Purchased" only when a completed Purchase row's product
 * was a course with the same slug; otherwise it defaults to plan-Included with
 * the real lesson-progress sublabel. Purchase dates are never fabricated.
 */
function buildRows(
  courses: CourseListItem[],
  purchases: PurchaseRow[],
): CourseAccessRow[] {
  const purchasedAtBySlug = new Map<string, string>();
  for (const row of purchases) {
    const slug = row.product?.slug;
    if (!slug || row.product?.type !== "course") continue;
    // Keep the earliest purchase date for a given course slug.
    const existing = purchasedAtBySlug.get(slug);
    if (!existing || new Date(row.createdAt) < new Date(existing)) {
      purchasedAtBySlug.set(slug, row.createdAt);
    }
  }

  return courses.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    locked: c.locked,
    purchasedAt: c.locked ? null : purchasedAtBySlug.get(c.slug) ?? null,
    completedLessons: c.completedLessons,
    totalLessons: c.totalLessons,
  }));
}

function TileIcon({ locked }: { locked: boolean }): ReactElement {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--r-ctl)] border border-border bg-[var(--surface-3)] text-muted-foreground">
      {locked ? (
        <Lock className="h-4 w-4" aria-hidden="true" />
      ) : (
        <BookOpen className="h-4 w-4" aria-hidden="true" />
      )}
    </span>
  );
}

export function CoursesSection(): ReactElement {
  const locale = useLocale();
  const [rows, setRows] = useState<CourseAccessRow[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/api/courses").then((r) => (r.ok ? r.json() : Promise.reject())),
      fetch("/api/me/purchases").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([courseJson, purchaseJson]: [unknown, unknown]) => {
        if (cancelled) return;
        const courses = Array.isArray(courseJson)
          ? (courseJson as CourseListItem[])
          : [];
        const purchases =
          purchaseJson &&
          typeof purchaseJson === "object" &&
          Array.isArray((purchaseJson as { purchases?: unknown }).purchases)
            ? ((purchaseJson as { purchases: PurchaseRow[] }).purchases)
            : [];
        setRows(buildRows(courses, purchases));
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      id="courses"
      className="scroll-mt-24 rounded-[var(--r-card)] border border-border bg-card"
    >
      <div className="flex items-center gap-2.5 px-5 pt-5">
        <GraduationCap className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        <h2 className="font-display text-[15px] font-semibold text-foreground">
          Course access
        </h2>
      </div>
      <p className="max-w-[62ch] px-5 pt-1.5 text-[13px] text-muted-foreground text-pretty">
        Everything your plan and purchases unlock, in one place.
      </p>

      <div className="px-5 pb-2 pt-4">
        {error && (
          <div className="rounded-[var(--r-ctl)] border border-border bg-[var(--surface-2)] p-4 text-sm text-muted-foreground">
            We couldn&rsquo;t load your courses. Refresh and try again.
          </div>
        )}

        {!error && rows === null && <LoadingState label="Loading course access..." />}

        {!error && rows && rows.length === 0 && (
          <div className="flex flex-col items-center gap-2 rounded-[var(--r-ctl)] border border-dashed border-[var(--border-strong)] px-6 py-10 text-center text-muted-foreground">
            <BookOpen className="h-6 w-6" aria-hidden="true" />
            <p className="text-sm text-foreground">No courses available yet.</p>
            <Link
              href={localizedPath(locale, "/services")}
              className="rounded-[var(--r-ctl)] text-sm font-medium text-accent transition-colors hover:text-accent-hover hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              View Plans
            </Link>
          </div>
        )}

        {!error &&
          rows &&
          rows.length > 0 &&
          rows.map((row) => {
            const sublabel = row.locked
              ? "Included with a paid plan"
              : row.purchasedAt
                ? `Purchased ${formatShortDate(row.purchasedAt)}`
                : `${row.completedLessons} of ${row.totalLessons} lessons complete`;

            return (
              <div
                key={row.id}
                className="flex items-center gap-3 border-b border-border py-3.5 last:border-b-0"
              >
                <TileIcon locked={row.locked} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-foreground">
                    {row.title}
                  </span>
                  <span className="block text-xs tabular-nums text-muted-foreground">{sublabel}</span>
                </span>

                {row.locked ? (
                  <Link
                    href={localizedPath(locale, "/services")}
                    className="inline-flex h-[30px] shrink-0 items-center rounded-[var(--r-ctl)] border border-[var(--border-strong)] px-2.5 text-[13px] font-semibold text-foreground transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-[var(--surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Unlock
                  </Link>
                ) : row.purchasedAt ? (
                  <span className="inline-flex shrink-0 items-center rounded-[var(--r-ctl)] bg-[var(--accent-tint)] px-1.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-accent">
                    Purchased
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center rounded-[var(--r-ctl)] bg-[var(--success-tint)] px-1.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-success">
                    Included
                  </span>
                )}
              </div>
            );
          })}
      </div>
    </section>
  );
}

