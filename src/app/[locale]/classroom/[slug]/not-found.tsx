"use client";

import Link from "next/link";
import { useLocale } from "next-intl";
import { localizedPath } from "@/lib/member-navigation";

export default function CourseNotFound() {
  const locale = useLocale();

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="text-6xl font-bold text-foreground/20 font-display">
        404
      </h1>
      <h2 className="mt-2 text-lg font-bold text-foreground font-display">
        Course not found
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        This course doesn&apos;t exist or you may not have access.
      </p>
      <Link
        href={localizedPath(locale, "/classroom")}
        className="mt-6 rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-card transition-opacity hover:opacity-90"
      >
        Back to courses
      </Link>
    </div>
  );
}

