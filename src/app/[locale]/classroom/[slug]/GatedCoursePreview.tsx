import Link from "next/link";
import Image from "next/image";
import { Navbar } from "@/components/Navbar";
import { localizedPath } from "@/lib/member-navigation";
import { unlockTarget } from "../unlock-target";

interface CourseOutline {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImage: string | null;
  permissionLevel: number;
  published: boolean;
  modules: {
    id: string;
    title: string;
    position: number;
    lessons: {
      id: string;
      title: string;
      position: number;
      contentType: string;
    }[];
  }[];
}

interface GatedCoursePreviewProps {
  locale: string;
  course: CourseOutline;
  isFree: boolean;
  isLoggedIn: boolean;
  totalLessons: number;
}

const contentTypeIcons: Record<string, string> = {
  video: "\u{1F3A5}",
  text: "\u{1F4DD}",
  embed: "\u{1F310}",
};

export function GatedCoursePreview({
  locale,
  course,
  isFree,
  isLoggedIn,
  totalLessons,
}: GatedCoursePreviewProps) {
  const totalModules = course.modules.length;

  return (
    <div className="min-h-dvh bg-background">
      <Navbar />

      {/* Hero Section, fully crawlable */}
      <div className="relative overflow-hidden">
        {/* Background: cover image with gradient overlay, or subtle warm gradient */}
        {course.coverImage ? (
          <>
            <div className="relative h-56 sm:h-72 lg:h-80 w-full">
              <Image
                src={course.coverImage}
                alt={course.title}
                fill
                className="object-cover"
                priority
              />
              {/* Gradient fade at bottom so title reads clearly */}
              <div className="absolute inset-0 bg-linear-to-t from-background via-background/60 to-transparent" />
            </div>
            {/* Title overlaid at bottom of banner */}
            <div className="relative mx-auto max-w-4xl px-4 -mt-24 sm:-mt-28 sm:px-6">
              <nav className="mb-4" aria-label="Breadcrumb">
                <ol className="flex items-center gap-2 text-sm text-muted-foreground">
                  <li>
                      <Link
                      href={localizedPath(locale, "/classroom")}
                      className="hover:text-foreground transition-colors"
                    >
                      Videos
                    </Link>
                  </li>
                  <li>
                    <span className="mx-1">&rsaquo;</span>
                  </li>
                  <li className="text-foreground font-medium truncate">
                    {course.title}
                  </li>
                </ol>
              </nav>

              <h1 className="text-3xl font-bold text-foreground sm:text-4xl lg:text-5xl tracking-tight">
                {course.title}
              </h1>
            </div>
          </>
        ) : (
          <>
            {/* No cover image, subtle warm gradient */}
            <div className="bg-linear-to-b from-accent/5 to-background pt-8 pb-2">
              <div className="mx-auto max-w-4xl px-4 sm:px-6">
                <nav className="mb-4" aria-label="Breadcrumb">
                  <ol className="flex items-center gap-2 text-sm text-muted-foreground">
                    <li>
                      <Link
                        href={localizedPath(locale, "/classroom")}
                        className="hover:text-foreground transition-colors"
                      >
                        Videos
                      </Link>
                    </li>
                    <li>
                      <span className="mx-1">&rsaquo;</span>
                    </li>
                    <li className="text-foreground font-medium truncate">
                      {course.title}
                    </li>
                  </ol>
                </nav>

                <h1 className="text-3xl font-bold text-foreground sm:text-4xl lg:text-5xl tracking-tight">
                  {course.title}
                </h1>
              </div>
            </div>
          </>
        )}

        {/* Description + stats + inline CTA */}
        <div className="mx-auto max-w-4xl px-4 sm:px-6 mt-6">
          {course.description && (
            <p className="max-w-2xl text-lg text-muted-foreground leading-relaxed">
              {course.description}
            </p>
          )}

          {/* Stats row */}
          <div className="mt-5 flex flex-wrap items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-2 text-muted-foreground">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              <span className="text-sm font-medium">
                {totalModules} {totalModules === 1 ? "module" : "modules"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              <span className="text-sm font-medium">
                {totalLessons} {totalLessons === 1 ? "lesson" : "lessons"}
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                isFree
                  ? "bg-green-100 text-green-700"
                  : "bg-accent/15 text-accent-foreground"
              }`}
            >
              {isFree ? (
                <>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  Free
                </>
              ) : (
                <>
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  Premium
                </>
              )}
            </span>
          </div>

          {/* Hero CTA */}
          <div className="mt-8">
            {!isLoggedIn ? (
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={localizedPath(locale, "/login")}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground shadow-sm hover:bg-accent/90 transition-colors"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                    <polyline points="10 17 15 12 10 7" />
                    <line x1="15" y1="12" x2="3" y2="12" />
                  </svg>
                  Sign in with Discord
                </Link>
                <span className="text-sm text-muted-foreground">
                  {isFree
                    ? "Create a free account to access this course"
                    : "Members with the right plan can access this course"}
                </span>
              </div>
            ) : (
              <div className="rounded-xl border border-accent/30 bg-accent/5 p-6">
                <div className="flex items-start gap-4">
                  <div className="rounded-lg bg-accent/15 p-2">
                    <svg
                      width="24"
                      height="24"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="text-accent-foreground"
                    >
                      <rect
                        x="3"
                        y="11"
                        width="18"
                        height="11"
                        rx="2"
                        ry="2"
                      />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground">
                      Upgrade to Access This Course
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      This course requires a higher membership tier. Upgrade
                      your plan to unlock all {totalLessons} lessons.
                    </p>
                      <Link
                      href={localizedPath(locale, unlockTarget(course.permissionLevel).href)}
                      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground hover:bg-accent/90 transition-colors"
                    >
                      Upgrade your access
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M5 12h14M12 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Course Curriculum, fully crawlable outline */}
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-bold text-foreground mb-8">
          Course Curriculum
        </h2>

        <div className="space-y-4">
          {course.modules.map((mod, modIdx) => (
            <div
              key={mod.id}
              className="rounded-xl border border-border bg-card overflow-hidden border-l-4 border-l-accent/40"
            >
              {/* Module header */}
              <div className="flex items-center gap-3 px-5 py-4 bg-muted/30">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/15 text-xs font-bold text-accent-foreground">
                  {modIdx + 1}
                </span>
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-foreground">
                    {mod.title}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {mod.lessons.length}{" "}
                    {mod.lessons.length === 1 ? "lesson" : "lessons"}
                  </p>
                </div>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="text-muted-foreground"
                >
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
              </div>

              {/* Lessons list */}
              <div className="divide-y divide-border">
                {mod.lessons.map((lesson, lessonIdx) => (
                  <div
                    key={lesson.id}
                    className="flex items-center gap-3 px-5 py-3 text-sm text-muted-foreground"
                  >
                    <span className="text-xs text-muted-foreground w-6 text-right font-mono">
                      {modIdx + 1}.{lessonIdx + 1}
                    </span>
                    <span className="text-base">
                      {contentTypeIcons[lesson.contentType] || "\u{1F4C4}"}
                    </span>
                    <span className="flex-1 text-foreground/70">
                      {lesson.title}
                    </span>
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="text-border shrink-0"
                      aria-hidden="true"
                    >
                      <rect
                        x="3"
                        y="11"
                        width="18"
                        height="11"
                        rx="2"
                        ry="2"
                      />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                    <span className="sr-only">Locked</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom CTA card */}
        <div className="mt-12 rounded-2xl border border-accent/30 bg-accent/5 p-8 text-center">
          <h3 className="text-xl font-bold text-foreground mb-2">
            Unlock this course
          </h3>
          <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
            {isFree
              ? "This course is completely free. Sign in to get started."
              : `Get access to all ${totalLessons} lessons and accelerate your growth.`}
          </p>
          {!isLoggedIn ? (
            <Link
              href={localizedPath(locale, "/login")}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-8 py-3 text-sm font-semibold text-accent-foreground shadow-sm hover:bg-accent/90 transition-colors"
            >
              Sign in with Discord
            </Link>
          ) : (
            <Link
              href={localizedPath(locale, "/#pricing")}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-8 py-3 text-sm font-semibold text-accent-foreground shadow-sm hover:bg-accent/90 transition-colors"
            >
              Upgrade your access
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

